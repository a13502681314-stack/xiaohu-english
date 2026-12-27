/**
 * 音频引擎 (js/audio_engine.js)
 * ---------------------------------------------------------------------------
 * 1. 提前下载并解码音频，点下去立即出声；
 * 2. 同一时刻只有一个声音：新的点击会马上掐断旧的（用递增的 runToken 判断谁还有效）；
 * 3. 上一段真正播完（onended）才进入下一段；整词拼读是一整段录音，按录音里的时间点回调 onMark；
 * 4. 音频文件缺失时才用浏览器自带的朗读兜底。
 */

// 字母亮起比声音略早一点，抵消弹起动画的启动时间
const MARK_LEAD_MS = 30;

export class PreloadedAudioEngine {
  constructor(manifest) {
    this.manifest = manifest;
    this.ctx = null;
    /** @type {Map<string, string>} 音频路径 -> 内容指纹 */
    this.versionByPath = new Map(
      Object.values(manifest?.audio || {}).flatMap((group) => Object.values(group)).map((m) => [m.path, m.v])
    );
    /** @type {Map<string, AudioBuffer>} */
    this.bufferPool = new Map();
    /** @type {Map<string, Promise<AudioBuffer|null>>} */
    this.inflight = new Map();
    /** @type {Map<string, ArrayBuffer>} */
    this.rawBytesPool = new Map();

    // 抢占式互斥锁单调递增令牌
    this.runToken = 0;
    /** @type {Set<AudioBufferSourceNode>} */
    this.activeSources = new Set();
    this.currentHandle = null;

    // 压测与时序验证遥测指标
    this.telemetry = {
      totalPlayCalls: 0,
      preemptCount: 0,
      maxConcurrentSources: 0,
      firstBeatLatenciesMs: [],
      syncDeltasMs: [],
      uncaughtErrors: [],
      fallbackUsedCount: 0,
    };
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx({ latencyHint: 'interactive' });
        // iPhone / iPad：声明为“播放”类，静音拨片打开时也能出声（系统不支持时没有这个对象）
        if (navigator.audioSession) navigator.audioSession.type = 'playback';
      }
    }
    return this.ctx;
  }

  async unlock() {
    const ctx = this.ensureContext();
    if (ctx && ctx.state !== 'running') { // iOS 锁屏或来电后是 interrupted，不只是 suspended
      try {
        await ctx.resume();
      } catch (_) {
        // 非用户手势帧可能暂未解锁，后续 pointerdown 会立即解锁
      }
    }
  }

  /**
   * 预加载并解码单个音频路径进常驻内存池
   */
  async preloadPath(relPath) {
    if (!relPath) return null;
    if (this.bufferPool.has(relPath)) {
      return this.bufferPool.get(relPath);
    }
    if (this.inflight.has(relPath)) {
      return this.inflight.get(relPath);
    }

    const promise = (async () => {
      try {
        let rawBuf = this.rawBytesPool.get(relPath);
        if (!rawBuf) {
          // 优先支持手机单文件离线版内联 Base64 音频池（断网零请求直解）
          const inlineB64 = typeof window !== 'undefined' && window.SPELL_OFFLINE_AUDIO
            ? window.SPELL_OFFLINE_AUDIO[relPath]
            : null;
          if (inlineB64) {
            const bin = atob(inlineB64);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            rawBuf = bytes.buffer;
          } else {
            const v = this.versionByPath.get(relPath);
            const resp = await fetch(v ? `${relPath}?v=${v}` : relPath);
            if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${relPath}`);
            rawBuf = await resp.arrayBuffer();
          }
        }
        const ctx = this.ensureContext();
        if (!ctx) {
          this.rawBytesPool.set(relPath, rawBuf);
          return null;
        }
        // decodeAudioData 会转移 detach ArrayBuffer，克隆一份防止极端解码重试
        const decoded = await ctx.decodeAudioData(rawBuf.slice(0));
        this.bufferPool.set(relPath, decoded);
        this.rawBytesPool.delete(relPath);
        return decoded;
      } catch (err) {
        console.warn('[AudioEngine] Preload failed, fallback reserved:', relPath, err);
        return null;
      } finally {
        this.inflight.delete(relPath);
      }
    })();

    this.inflight.set(relPath, promise);
    return promise;
  }

  /** 26 个单字母：单独点字母、拼写闯关时用 */
  async preloadAlphabetPool() {
    const letters = Object.values(this.manifest?.audio?.letters || {});
    await Promise.all(letters.map((m) => this.preloadPath(m.path)));
  }

  /** 一个单元里所有单词的拼读、整词、中文 */
  async preloadUnitPool(unit) {
    if (!unit || !Array.isArray(unit.words)) return;
    const uniquePaths = new Set();
    for (const w of unit.words) {
      for (const clip of [w.spellAudio, w.wordAudio, w.meaningAudio]) {
        if (clip?.path) uniquePaths.add(clip.path);
      }
    }
    await Promise.all(Array.from(uniquePaths).map((p) => this.preloadPath(p)));
  }

  /**
   * 申请新的互斥运行令牌，并瞬时抢占切断一切正在播放的旧音源与微间隙计时器
   */
  acquirePreemptiveToken(reason = 'user-preempt') {
    const hadActive = Boolean(this.currentHandle) || this.activeSources.size > 0;
    this.runToken += 1;
    if (hadActive) {
      this.telemetry.preemptCount += 1;
    }
    this._abortActiveNow(reason);
    return this.runToken;
  }

  stopAll(reason = 'explicit-stop') {
    this.runToken += 1;
    this._abortActiveNow(reason);
  }

  _abortActiveNow(reason) {
    const handle = this.currentHandle;
    this.currentHandle = null;

    if (handle) {
      if (handle.gapTimer) {
        clearTimeout(handle.gapTimer);
        handle.gapTimer = null;
      }
      if (handle.source) {
        try {
          handle.source.onended = null;
          if (handle.gain && this.ctx) {
            const now = this.ctx.currentTime;
            handle.gain.gain.cancelScheduledValues(now);
            handle.gain.gain.setValueAtTime(0.0001, now);
          }
          handle.source.stop(0);
        } catch (_) {
          // ignore already-stopped node
        }
        try {
          handle.source.disconnect();
          if (handle.gain) handle.gain.disconnect();
        } catch (_) {}
        this.activeSources.delete(handle.source);
      }
      if (handle.resolve) {
        const res = handle.resolve;
        handle.resolve = null;
        res({ cancelled: true, reason, endedMs: performance.now() });
      }
    }

    // 额外保险：确保 activeSources 集合彻底清空，防止任何悬空音源
    if (this.activeSources.size > 0) {
      for (const src of Array.from(this.activeSources)) {
        try {
          src.onended = null;
          src.stop(0);
          src.disconnect();
        } catch (_) {}
        this.activeSources.delete(src);
      }
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
      } catch (_) {}
    }
  }

  isTokenValid(token) {
    return token === this.runToken;
  }

  /**
   * 播放单拍音频并同步触发视觉回调 onVisualSync（保证画面亮起与 source.start 处于同一微帧）
   * @param {object} opts
   * @param {number} opts.token - 抢占式互斥令牌
   * @param {string} opts.path - 预生成音频相对路径
   * @param {string} opts.fallbackText - 仅在音频缺失时的 TTS 兜底文本
   * @param {'en-US'|'zh-CN'} opts.fallbackLang - 兜底语言
   * @param {number} [opts.clickOriginMs] - 用户点击起始时间戳（用于测算首拍响应延迟）
   * @param {Function} [opts.onVisualSync] - 与发声严格同帧执行的 DOM 更新钩子
   * @param {number[]} [opts.marksMs] - 录音里每个字母的起始毫秒（整词拼读用）
   * @param {Function} [opts.onMark] - 播到第 i 个字母时回调 onMark(i, 此刻实际听到第几毫秒)；第 0 个与起播同帧
   */
  async playBeat({
    token, path, fallbackText, fallbackLang = 'en-US', clickOriginMs = null, onVisualSync = null, marksMs = null, onMark = null,
  }) {
    if (!this.isTokenValid(token)) {
      return { cancelled: true, reason: 'stale-token-before-load' };
    }

    const ctx = this.ensureContext();
    this.unlock(); // 不等它完成：必须在点击的同一时刻发起，声音会在恢复后立即播出

    let buffer = this.bufferPool.get(path) || null;
    if (!buffer && path) {
      buffer = await this.preloadPath(path);
    }
    if (!this.isTokenValid(token)) {
      return { cancelled: true, reason: 'stale-token-after-load' };
    }

    // 主路径：Web Audio API 预解码内存 AudioBuffer 零延迟硬驱
    if (buffer && ctx) {
      // 安全检查：确保没有残留音源
      if (this.currentHandle || this.activeSources.size > 0) {
        this._abortActiveNow('internal-mutex-guard');
      }

      return new Promise((resolve) => {
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        gain.gain.setValueAtTime(1.0, ctx.currentTime);
        source.connect(gain);
        gain.connect(ctx.destination);

        const handle = { token, source, gain, resolve, gapTimer: null };
        this.currentHandle = handle;
        this.activeSources.add(source);
        this.telemetry.totalPlayCalls += 1;
        if (this.activeSources.size > this.telemetry.maxConcurrentSources) {
          this.telemetry.maxConcurrentSources = this.activeSources.size;
        }

        // 在同一同步执行栈内同时点亮 DOM 并启动硬件音源，误差 < 1ms！
        let domUpdateMs = performance.now();
        if (typeof onVisualSync === 'function') {
          onVisualSync(domUpdateMs);
          domUpdateMs = performance.now();
        }
        if (onMark) onMark(0, 0);

        const startAt = ctx.currentTime;
        source.start(0);
        if (onMark) this._followMarks(handle, startAt, marksMs || [], onMark);
        const audioStartMs = performance.now();
        const syncDeltaMs = Math.abs(audioStartMs - domUpdateMs);
        this.telemetry.syncDeltasMs.push(Number(syncDeltaMs.toFixed(3)));

        let firstBeatLatencyMs = null;
        if (typeof clickOriginMs === 'number' && clickOriginMs > 0) {
          firstBeatLatencyMs = Number((audioStartMs - clickOriginMs).toFixed(2));
          this.telemetry.firstBeatLatenciesMs.push(firstBeatLatencyMs);
        }

        const bufferDurationMs = Number((buffer.duration * 1000).toFixed(2));

        source.onended = () => {
          const endedMs = performance.now();
          this.activeSources.delete(source);
          try {
            source.disconnect();
            gain.disconnect();
          } catch (_) {}

          if (this.currentHandle === handle) {
            this.currentHandle = null;
          }
          if (handle.resolve) {
            const done = handle.resolve;
            handle.resolve = null;
            done({
              cancelled: false,
              engine: 'webaudio-buffer',
              domUpdateMs: Number(domUpdateMs.toFixed(2)),
              audioStartMs: Number(audioStartMs.toFixed(2)),
              syncDeltaMs: Number(syncDeltaMs.toFixed(2)),
              firstBeatLatencyMs,
              bufferDurationMs,
              endedMs: Number(endedMs.toFixed(2)),
              actualElapsedMs: Number((endedMs - audioStartMs).toFixed(2)),
            });
          }
        };
      });
    }

    // 兜底路径：仅当离线音频文件缺失时使用 speechSynthesis
    return this._playFallbackTTS({ token, fallbackText, fallbackLang, clickOriginMs, onVisualSync, onMark });
  }

  /**
   * 跟着声卡时钟走，录音播到哪个字母就回调哪个。
   * 不用 setTimeout 预排：手机首次点击时声卡要先唤醒，预排的时间会和声音错开。
   */
  _followMarks(handle, startAt, marksMs, onMark) {
    let next = 1;
    const tick = () => {
      if (this.currentHandle !== handle) return; // 已播完或被打断
      const heardMs = (this.ctx.currentTime - startAt - (this.ctx.outputLatency || 0)) * 1000;
      while (next < marksMs.length && heardMs >= marksMs[next] - MARK_LEAD_MS) {
        this.telemetry.syncDeltasMs.push(Number(Math.abs(heardMs - marksMs[next]).toFixed(1)));
        onMark(next, heardMs);
        next += 1;
      }
      if (next < marksMs.length) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  _playFallbackTTS({ token, fallbackText, fallbackLang, clickOriginMs, onVisualSync, onMark }) {
    this.telemetry.fallbackUsedCount += 1;
    return new Promise((resolve) => {
      if (!this.isTokenValid(token)) {
        resolve({ cancelled: true, reason: 'stale-token-fallback' });
        return;
      }
      const domUpdateMs = performance.now();
      if (typeof onVisualSync === 'function') {
        onVisualSync(domUpdateMs);
      }
      if (onMark) onMark(0, 0);

      if (!('speechSynthesis' in window) || !fallbackText) {
        resolve({
          cancelled: false,
          engine: 'silent-fallback',
          domUpdateMs,
          audioStartMs: domUpdateMs,
          syncDeltaMs: 0,
          firstBeatLatencyMs: clickOriginMs ? Number((domUpdateMs - clickOriginMs).toFixed(2)) : null,
          bufferDurationMs: 180,
          endedMs: performance.now(),
          actualElapsedMs: 0,
        });
        return;
      }

      const utter = new SpeechSynthesisUtterance(fallbackText);
      utter.lang = fallbackLang;
      const handle = { token, source: null, gain: null, resolve, gapTimer: null };
      this.currentHandle = handle;

      let audioStartMs = performance.now();
      utter.onstart = () => {
        audioStartMs = performance.now();
      };
      const finish = () => {
        if (this.currentHandle === handle) this.currentHandle = null;
        if (handle.resolve) {
          const done = handle.resolve;
          handle.resolve = null;
          const endedMs = performance.now();
          done({
            cancelled: !this.isTokenValid(token),
            engine: 'speechSynthesis-fallback',
            domUpdateMs: Number(domUpdateMs.toFixed(2)),
            audioStartMs: Number(audioStartMs.toFixed(2)),
            syncDeltaMs: Number(Math.abs(audioStartMs - domUpdateMs).toFixed(2)),
            firstBeatLatencyMs: clickOriginMs ? Number((audioStartMs - clickOriginMs).toFixed(2)) : null,
            bufferDurationMs: Number((endedMs - audioStartMs).toFixed(2)),
            endedMs: Number(endedMs.toFixed(2)),
            actualElapsedMs: Number((endedMs - audioStartMs).toFixed(2)),
          });
        }
      };
      utter.onend = finish;
      utter.onerror = finish;
      window.speechSynthesis.speak(utter);
    });
  }

  /**
   * 受抢占式互斥锁保护的拍间呼吸微间隙（仅在上一拍音频 onended 真实播完后执行）
   */
  waitBreathGap(token, gapMs) {
    if (!this.isTokenValid(token) || gapMs <= 0) {
      return Promise.resolve(this.isTokenValid(token));
    }
    return new Promise((resolve) => {
      const handle = {
        token,
        source: null,
        gain: null,
        gapTimer: null,
        resolve: () => resolve(false),
      };
      this.currentHandle = handle;
      handle.gapTimer = setTimeout(() => {
        if (this.currentHandle === handle) {
          this.currentHandle = null;
        }
        handle.resolve = null;
        resolve(this.isTokenValid(token));
      }, gapMs);
    });
  }

  getTelemetrySnapshot() {
    return {
      ...this.telemetry,
      activeSourceCount: this.activeSources.size,
      cachedBufferCount: this.bufferPool.size,
      contextState: this.ctx ? this.ctx.state : 'uninitialized',
      currentRunToken: this.runToken,
    };
  }
}
