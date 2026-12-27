/**
 * 拼写小闯关 (js/practice_engine.js)
 * ------------------------------------------------------------------------
 * [missing]  听音补字母，如 O _ E，长词挖 2~3 空
 * [scramble] 打乱字母拼出全词，如 E · O · N -> O N E
 * 点对一个字母就念这个字母，整词拼对后接着念整词和中文。
 */

const DISTRACTOR_GROUPS = [
  ['a', 'e', 'i', 'o', 'u'],
  ['b', 'd', 'p', 'q'],
  ['m', 'n', 'h', 'r'],
  ['s', 'c', 'z', 'x'],
  ['f', 'v', 'w', 't'],
  ['g', 'j', 'k', 'l', 'y'],
];

function pickDistractors(neededChars, count = 3) {
  const exclude = new Set(neededChars);
  const pool = [];
  for (const ch of neededChars) {
    const grp = DISTRACTOR_GROUPS.find((g) => g.includes(ch));
    if (grp) {
      for (const cand of grp) {
        if (!exclude.has(cand) && !pool.includes(cand)) pool.push(cand);
      }
    }
  }
  const alphabet = 'eariotnslcudpmhgbfywkvxzjq';
  for (const ch of alphabet) {
    if (pool.length >= count + 4) break;
    if (!exclude.has(ch) && !pool.includes(ch)) pool.push(ch);
  }
  // 确定性洗牌后截取
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

function shuffleWithDiff(arr) {
  const copy = arr.slice();
  for (let attempt = 0; attempt < 6; attempt++) {
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    if (copy.some((item, idx) => item.char !== arr[idx].char) || arr.length <= 1) {
      break;
    }
  }
  return copy;
}

export class PracticeEngine {
  /**
   * @param {import('./audio_engine.js').PreloadedAudioEngine} audioEngine
   * @param {object} manifest
   * @param {(wordId: string, result: {subMode: string, firstTry: boolean}) => void} onSolved - 完成本题时回调
   */
  constructor(audioEngine, manifest, onSolved) {
    this.audio = audioEngine;
    this.manifest = manifest;
    this.onSolved = onSolved;
    this.subMode = 'missing'; // 'missing' | 'scramble'
    this.words = [];
    this.currentIndex = 0;
    this.question = null;
    this.streak = 0;
  }

  loadUnit(unit, startWordId = null) {
    this.streak = 0;
    this.words = (unit?.words || []).filter((w) => w.letters.length >= 2);
    if (startWordId) {
      const found = this.words.findIndex((w) => w.id === startWordId);
      this.currentIndex = found >= 0 ? found : 0;
    } else {
      this.currentIndex = 0;
    }
    this.buildCurrentQuestion();
  }

  setSubMode(mode) {
    if (mode === 'missing' || mode === 'scramble') {
      if (mode !== this.subMode) this.streak = 0;
      this.subMode = mode;
      this.buildCurrentQuestion();
    }
  }

  selectWordByIndex(idx) {
    if (idx >= 0 && idx < this.words.length) {
      this.currentIndex = idx;
      this.buildCurrentQuestion();
    }
  }

  nextQuestion() {
    if (this.words.length === 0) return null;
    this.currentIndex = (this.currentIndex + 1) % this.words.length;
    return this.buildCurrentQuestion();
  }

  buildCurrentQuestion() {
    if (this.words.length === 0) {
      this.question = null;
      return null;
    }
    const wordObj = this.words[this.currentIndex];
    const letters = wordObj.letters; // lowercase ['o','n','e']
    const len = letters.length;

    let blankPositions = [];
    if (this.subMode === 'scramble') {
      blankPositions = letters.map((_, idx) => idx);
    } else {
      // 挖空补字母：3 字母词优先挖正中间 (如 one -> O _ E)，4-5 字母挖 1-2 空，>=6 长词挖 2-3 空
      if (len <= 3) {
        blankPositions = [Math.floor(len / 2)];
      } else if (len <= 5) {
        blankPositions = [1, len - 2];
        if (blankPositions[0] === blankPositions[1]) blankPositions = [1];
      } else {
        blankPositions = [1, Math.floor(len / 2), len - 2];
      }
    }

    const blankSet = new Set(blankPositions);
    const slots = letters.map((ch, idx) => ({
      slotIndex: idx,
      expected: ch,
      isBlank: blankSet.has(idx),
      filled: blankSet.has(idx) ? null : ch,
      filledByPoolId: null,
    }));

    const targetChars = blankPositions.map((idx) => letters[idx]);
    let optionTiles = targetChars.map((ch, i) => ({
      poolId: `opt_t_${i}_${ch}`,
      char: ch,
      used: false,
    }));

    if (this.subMode === 'missing') {
      const distractors = pickDistractors(targetChars, Math.min(4, Math.max(3, 5 - targetChars.length)));
      distractors.forEach((ch, i) => {
        optionTiles.push({
          poolId: `opt_d_${i}_${ch}`,
          char: ch,
          used: false,
        });
      });
    }

    optionTiles = shuffleWithDiff(optionTiles);

    // 重练还没做完的同一道题时，不能抹掉刚才的试错。
    const previous = this.question;
    const sameAttempt = previous && !previous.completed &&
      previous.wordObj.id === wordObj.id && previous.subMode === this.subMode;
    this.question = {
      wordObj,
      subMode: this.subMode,
      slots,
      optionTiles,
      completed: false,
      firstTry: sameAttempt ? previous.firstTry : true,
      wrongPoolId: null,
      lastSolvedBeat: null,
    };
    return this.question;
  }

  getNextEmptySlot() {
    if (!this.question) return null;
    return this.question.slots.find((s) => s.isBlank && !s.filled) || null;
  }

  async playPromptAudio() {
    if (!this.question) return;
    const w = this.question.wordObj;
    const token = this.audio.acquirePreemptiveToken('practice-prompt');
    await this.audio.playBeat({
      token,
      path: w.wordAudio?.path,
      fallbackText: w.word,
      fallbackLang: 'en-US',
    });
  }

  /**
   * 尝试点击候选字母积木填入当前待补空位
   * @param {string} poolId
   * @param {Function} onRender - 状态变更即时刷新 UI
   */
  async pickOptionTile(poolId, onRender) {
    const q = this.question;
    if (!q || q.completed) return { status: 'ignored' };

    const tile = q.optionTiles.find((t) => t.poolId === poolId);
    const targetSlot = this.getNextEmptySlot();
    if (!tile || tile.used || !targetSlot) return { status: 'ignored' };

    q.wrongPoolId = null;

    if (tile.char === targetSlot.expected) {
      // 答对当前槽位：立即填入并零延迟播报该字母真音
      tile.used = true;
      targetSlot.filled = tile.char;
      targetSlot.filledByPoolId = tile.poolId;
      q.lastSolvedBeat = targetSlot.slotIndex;

      const remaining = this.getNextEmptySlot();
      const token = this.audio.acquirePreemptiveToken(`practice-hit:${tile.char}`);
      const letterMeta = this.manifest.audio.letters[tile.char];

      if (!remaining) {
        q.completed = true;
        if (q.firstTry) this.streak += 1;
        this.onSolved(q.wordObj.id, { subMode: q.subMode, firstTry: q.firstTry });
      }

      if (typeof onRender === 'function') onRender(q);

      const letterRes = await this.audio.playBeat({
        token,
        path: letterMeta?.path,
        fallbackText: tile.char.toUpperCase(),
        fallbackLang: 'en-US',
      });

      // 若整词全部拼对，自动衔接“整词发音 + 中文释义”闭环庆祝！
      if (!remaining && !letterRes.cancelled && this.audio.isTokenValid(token)) {
        if (await this.audio.waitBreathGap(token, 75)) {
          const w = q.wordObj;
          const wRes = await this.audio.playBeat({
            token,
            path: w.wordAudio?.path,
            fallbackText: w.word,
            fallbackLang: 'en-US',
          });
          if (!wRes.cancelled && (await this.audio.waitBreathGap(token, 65))) {
            await this.audio.playBeat({
              token,
              path: w.meaningAudio?.path,
              fallbackText: w.meaningSpeak,
              fallbackLang: 'zh-CN',
            });
          }
        }
      }
      return { status: q.completed ? 'completed' : 'correct-step' };
    }

    // 点错干扰项：播报所点字母让孩子听辨差异，并触发积木柔和摇晃提示
    this.streak = 0;
    q.firstTry = false;
    q.wrongPoolId = tile.poolId;
    if (typeof onRender === 'function') onRender(q);

    const token = this.audio.acquirePreemptiveToken(`practice-miss:${tile.char}`);
    const letterMeta = this.manifest.audio.letters[tile.char];
    await this.audio.playBeat({
      token,
      path: letterMeta?.path,
      fallbackText: tile.char.toUpperCase(),
      fallbackLang: 'en-US',
    });
    return { status: 'wrong' };
  }
}
