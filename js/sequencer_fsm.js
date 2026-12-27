/**
 * 单词点读流程 (js/sequencer_fsm.js)
 * -----------------------------------------------------------------------------------------
 *   IDLE (待机)
 *    ├─[点整卡/喇叭]─> LETTER_BY_LETTER (拼读: O N E 是一整段录音，按时间点逐个点亮字母)
 *    │                    └─> WHOLE_WORD_MERGE (整词: one)
 *    │                         └─> MEANING_REVEAL (揭晓中文: 一)
 *    │                              └─> COMPLETE
 *    └─[单独点某个字母]─> SCRUB_LETTER ─> IDLE (已揭晓的中文保持不变)
 */

export const FSM_STATES = Object.freeze({
  IDLE: 'IDLE',
  LETTER_BY_LETTER: 'LETTER_BY_LETTER',
  WHOLE_WORD_MERGE: 'WHOLE_WORD_MERGE',
  MEANING_REVEAL: 'MEANING_REVEAL',
  COMPLETE: 'COMPLETE',
  SCRUB_LETTER: 'SCRUB_LETTER',
});

/**
 * 每个字母属于第几个音节，用于长词的音节分组高亮
 */
export function mapLetterSyllableIndices(wordObj) {
  const syllables = Array.isArray(wordObj.syllables) && wordObj.syllables.length > 0
    ? wordObj.syllables
    : [wordObj.word];
  const indices = [];
  syllables.forEach((syl, sIdx) => {
    for (const ch of syl) {
      if (/[a-zA-Z]/.test(ch)) {
        indices.push(sIdx);
      }
    }
  });
  // 若音节标注字母数与实际字母数偶有偏差，做安全对齐
  while (indices.length < wordObj.letters.length) {
    indices.push(Math.max(0, syllables.length - 1));
  }
  return indices.slice(0, wordObj.letters.length);
}

export class FiveBeatSequencer {
  /**
   * @param {import('./audio_engine.js').PreloadedAudioEngine} audioEngine
   * @param {object} manifest
   * @param {Function} onStateChange - (snapshot) => void 同步驱动 DOM 更新
   */
  constructor(audioEngine, manifest, onStateChange) {
    this.audio = audioEngine;
    this.manifest = manifest;
    this.onStateChange = onStateChange;

    this.activeCardId = null;
    this.currentState = FSM_STATES.IDLE;
    this.unitPlayLoopToken = null;
    this.sequenceLogs = [];
    this.lastCompletedLog = null;
  }

  /**
   * 立即中断正在进行的点读或连播，并把上一张卡复位
   * @param {string|null} keepCardId - 上一张就是这张卡时不复位（点单个字母时，避免把已揭晓的中文又遮住）
   */
  preemptAndReset(reason = 'reset', keepCardId = null) {
    this.unitPlayLoopToken = null;
    const prevCardId = this.activeCardId;
    const token = this.audio.acquirePreemptiveToken(reason);
    this.activeCardId = null;
    this.currentState = FSM_STATES.IDLE;
    if (prevCardId && prevCardId !== keepCardId) {
      this._emit({
        cardId: prevCardId,
        fsmState: FSM_STATES.IDLE,
        activeLetterIndex: -1,
        completedLetterCount: 0,
        activeSyllableIndex: -1,
        meaningRevealed: false,
        reason,
      });
    }
    return token;
  }

  /**
   * 完整点读：O N E -> one -> 一。每一段真正播完才进入下一段
   */
  async playWordSequence(wordObj, clickOriginMs = performance.now(), externalToken = null) {
    const token = externalToken ?? this.preemptAndReset(`play-word:${wordObj.word}`);
    if (!this.audio.isTokenValid(token)) return { cancelled: true };

    this.activeCardId = wordObj.id;
    const letters = wordObj.letters; // e.g. ['o', 'n', 'e']
    const syllableMap = mapLetterSyllableIndices(wordObj);

    const runLog = {
      runToken: token,
      cardId: wordObj.id,
      word: wordObj.word,
      meaning: wordObj.meaningSpeak,
      clickOriginMs: Number(clickOriginMs.toFixed(2)),
      startedAtISO: new Date().toISOString(),
      beats: [],
      completed: false,
    };
    this.sequenceLogs.push(runLog);
    if (this.sequenceLogs.length > 40) this.sequenceLogs.shift();

    // ---------------------------------------------------------
    // 阶段 A：LETTER_BY_LETTER 拼读
    // ---------------------------------------------------------
    const lit = []; // 每个字母亮起的时刻，以及那一刻录音实际播到了第几毫秒
    const spellRes = await this.audio.playBeat({
      token,
      path: wordObj.spellAudio?.path,
      marksMs: wordObj.spellAudio?.marksMs,
      fallbackText: letters.join(' ').toUpperCase(),
      fallbackLang: 'en-US',
      clickOriginMs,
      onMark: (i, heardMs) => {
        this.currentState = FSM_STATES.LETTER_BY_LETTER;
        lit.push({ atMs: performance.now(), heardMs });
        this._emit({
          cardId: wordObj.id,
          fsmState: FSM_STATES.LETTER_BY_LETTER,
          activeLetterIndex: i,
          completedLetterCount: i,
          activeSyllableIndex: syllableMap[i] ?? 0,
          meaningRevealed: false,
          beatLabel: letters[i].toUpperCase(),
        });
      },
    });

    if (spellRes.cancelled || !this.audio.isTokenValid(token)) {
      return { cancelled: true, runLog };
    }

    const marks = wordObj.spellAudio?.marksMs || [0];
    letters.forEach((ch, i) => {
      if (!lit[i]) return; // 页面在后台时画面不刷新，没亮过的字母不记
      const startMs = marks[i] ?? 0;
      const durationMs = (marks[i + 1] ?? spellRes.bufferDurationMs) - startMs;
      const audioStartMs = lit[i].atMs + startMs - lit[i].heardMs;
      runLog.beats.push({
        ...spellRes,
        beatNo: i + 1,
        fsmState: FSM_STATES.LETTER_BY_LETTER,
        target: `[${ch.toUpperCase()}]`,
        domUpdateMs: Number(lit[i].atMs.toFixed(2)),
        audioStartMs: Number(audioStartMs.toFixed(2)),
        syncDeltaMs: Number(Math.abs(lit[i].heardMs - startMs).toFixed(1)),
        firstBeatLatencyMs: i === 0 ? spellRes.firstBeatLatencyMs : null,
        bufferDurationMs: Number(durationMs.toFixed(2)),
        endedMs: Number((audioStartMs + durationMs).toFixed(2)),
      });
    });

    // 整词聚拢前蓄力微顿 62ms
    if (!(await this.audio.waitBreathGap(token, 62))) {
      return { cancelled: true, runLog };
    }

    // ---------------------------------------------------------
    // 阶段 B：WHOLE_WORD_MERGE 整词聚拢闪光发音 (Beat K+1)
    // ---------------------------------------------------------
    const wordBeatRes = await this.audio.playBeat({
      token,
      path: wordObj.wordAudio?.path,
      fallbackText: wordObj.word,
      fallbackLang: 'en-US',
      onVisualSync: (ts) => {
        this.currentState = FSM_STATES.WHOLE_WORD_MERGE;
        this._emit({
          cardId: wordObj.id,
          fsmState: FSM_STATES.WHOLE_WORD_MERGE,
          activeLetterIndex: -1,
          completedLetterCount: letters.length,
          activeSyllableIndex: -1,
          meaningRevealed: false,
          beatLabel: wordObj.word,
          timestampMs: ts,
        });
      },
    });

    if (wordBeatRes.cancelled || !this.audio.isTokenValid(token)) {
      return { cancelled: true, runLog };
    }

    const wordBeatRecord = {
      beatNo: letters.length + 1,
      fsmState: FSM_STATES.WHOLE_WORD_MERGE,
      target: wordObj.word,
      domState: `all-${letters.length}-tiles merge-sweep (meaning masked)`,
      ...wordBeatRes,
    };
    runLog.beats.push(wordBeatRecord);

    // 中文语义翻转揭晓前微顿 70ms
    if (!(await this.audio.waitBreathGap(token, 70))) {
      return { cancelled: true, runLog };
    }

    // ---------------------------------------------------------
    // 阶段 C：MEANING_REVEAL 中文语义翻转揭晓 (Beat K+2)
    // ---------------------------------------------------------
    const meaningBeatRes = await this.audio.playBeat({
      token,
      path: wordObj.meaningAudio?.path,
      fallbackText: wordObj.meaningSpeak,
      fallbackLang: 'zh-CN',
      onVisualSync: (ts) => {
        this.currentState = FSM_STATES.MEANING_REVEAL;
        this._emit({
          cardId: wordObj.id,
          fsmState: FSM_STATES.MEANING_REVEAL,
          activeLetterIndex: -1,
          completedLetterCount: letters.length,
          activeSyllableIndex: -1,
          meaningRevealed: true,
          beatLabel: wordObj.meaningSpeak,
          timestampMs: ts,
        });
      },
    });

    if (meaningBeatRes.cancelled || !this.audio.isTokenValid(token)) {
      return { cancelled: true, runLog };
    }

    const meaningBeatRecord = {
      beatNo: letters.length + 2,
      fsmState: FSM_STATES.MEANING_REVEAL,
      target: wordObj.meaningSpeak,
      domState: `meaning-unmasked flip-reveal ("${wordObj.meaningSpeak}")`,
      ...meaningBeatRes,
    };
    runLog.beats.push(meaningBeatRecord);

    // ---------------------------------------------------------
    // 阶段 D：COMPLETE 完读稳态
    // ---------------------------------------------------------
    if (!this.audio.isTokenValid(token)) return { cancelled: true, runLog };

    this.currentState = FSM_STATES.COMPLETE;
    runLog.completed = true;
    runLog.completedAtMs = Number(performance.now().toFixed(2));
    this.lastCompletedLog = runLog;

    this._emit({
      cardId: wordObj.id,
      fsmState: FSM_STATES.COMPLETE,
      activeLetterIndex: -1,
      completedLetterCount: letters.length,
      activeSyllableIndex: -1,
      meaningRevealed: true,
      beatLabel: 'COMPLETE',
      timestampMs: runLog.completedAtMs,
      runLog,
    });

    return { cancelled: false, runLog };
  }

  /**
   * 单独点某个字母：只念这一个字母
   */
  async scrubSingleLetter(wordObj, letterIndex, clickOriginMs = performance.now()) {
    const token = this.preemptAndReset(`scrub-letter:${wordObj.word}[${letterIndex}]`, wordObj.id);
    const ch = wordObj.letters[letterIndex];
    if (!ch) return { cancelled: true };

    this.activeCardId = wordObj.id;
    const letterMeta = this.manifest.audio.letters[ch];
    const syllableMap = mapLetterSyllableIndices(wordObj);

    const res = await this.audio.playBeat({
      token,
      path: letterMeta?.path,
      fallbackText: ch.toUpperCase(),
      fallbackLang: 'en-US',
      clickOriginMs,
      onVisualSync: (ts) => {
        this.currentState = FSM_STATES.SCRUB_LETTER;
        this._emit({
          cardId: wordObj.id,
          fsmState: FSM_STATES.SCRUB_LETTER,
          activeLetterIndex: letterIndex,
          completedLetterCount: 0,
          activeSyllableIndex: syllableMap[letterIndex] ?? 0,
          meaningRevealed: false,
          scrubOnly: true,
          beatLabel: ch.toUpperCase(),
          timestampMs: ts,
        });
      },
    });

    if (!res.cancelled && this.audio.isTokenValid(token)) {
      this.currentState = FSM_STATES.IDLE; // activeCardId 留着：点下一张卡时由它复位这张
      this._emit({
        cardId: wordObj.id,
        fsmState: FSM_STATES.IDLE,
        activeLetterIndex: -1,
        completedLetterCount: 0,
        activeSyllableIndex: -1,
        meaningRevealed: false,
        scrubOnly: true,
        timestampMs: performance.now(),
      });
    }
    return res;
  }

  /**
   * 本单元连播领读（顺序跑完本单元每张卡的五拍序列，途中任何点击瞬间抢占退出连播）
   */
  async playEntireUnit(words, onCardFocus = null) {
    const loopToken = this.preemptAndReset('unit-autoplay-start');
    this.unitPlayLoopToken = loopToken;

    for (let idx = 0; idx < words.length; idx++) {
      if (!this.audio.isTokenValid(loopToken) || this.unitPlayLoopToken !== loopToken) {
        return { cancelled: true, stoppedAt: idx };
      }
      const w = words[idx];
      if (typeof onCardFocus === 'function') {
        onCardFocus(w, idx, words.length);
      }
      const res = await this.playWordSequence(w, performance.now(), loopToken);
      if (res.cancelled || !this.audio.isTokenValid(loopToken)) {
        this.unitPlayLoopToken = null;
        return { cancelled: true, stoppedAt: idx };
      }
      if (idx < words.length - 1) {
        const ok = await this.audio.waitBreathGap(loopToken, 420);
        if (!ok) {
          this.unitPlayLoopToken = null;
          return { cancelled: true, stoppedAt: idx };
        }
      }
    }

    this.unitPlayLoopToken = null;
    this._emit({
      cardId: null,
      fsmState: FSM_STATES.IDLE,
      unitLoopFinished: true,
    });
    return { cancelled: false, totalPlayed: words.length };
  }

  isUnitAutoPlaying() {
    return this.unitPlayLoopToken !== null && this.audio.isTokenValid(this.unitPlayLoopToken);
  }

  _emit(payload) {
    if (typeof this.onStateChange === 'function') {
      this.onStateChange(payload);
    }
  }
}
