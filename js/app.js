/**
 * 页面主程序 (js/app.js)
 * -------------------------------------------------------------------------
 * 把词库、音频引擎、点读流程和拼写闯关接到页面上。
 * 自动化测试通过 window.__SPELL_APP__ 读取内部状态；网址加 ?debug 会显示底部的播放时序面板。
 */

import { PreloadedAudioEngine } from './audio_engine.js';
import { FiveBeatSequencer, FSM_STATES, mapLetterSyllableIndices } from './sequencer_fsm.js';
import { PracticeEngine } from './practice_engine.js';

// 点读和闯关记录存在这台设备的浏览器里。微信等环境可能禁用存储，读写失败时只是不保存
const PROGRESS_KEY = 'pep3a-progress-v1';
// 旧版 solved 只说明做完过题目，不能据此推断题型或一次答对。
const PROGRESS_FIELDS = ['read', 'solved', 'missingFirstTry', 'scrambleFirstTry'];

function loadProgress() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(PROGRESS_KEY));
  } catch (_) {}
  return Object.fromEntries(PROGRESS_FIELDS.map((key) => [
    key, new Set(Array.isArray(saved?.[key]) ? saved[key] : []),
  ]));
}

function saveProgress(progress) {
  try {
    const saved = Object.fromEntries(PROGRESS_FIELDS.map((key) => [key, [...progress[key]]]));
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(saved));
  } catch (_) {}
}

/** 同一个按钮在宽屏显示完整文字，在手机上显示短文字（由 CSS 切换） */
function dualLabel(full, short) {
  return `<span class="label-full">${full}</span><span class="label-short">${short}</span>`;
}

/** 横向滚动条里，把选中的那一项滚到中间 */
function centerInStrip(strip, item) {
  if (strip && item) strip.scrollLeft = item.offsetLeft - strip.offsetLeft - (strip.clientWidth - item.offsetWidth) / 2;
}

class SpellPointReadApp {
  constructor(manifest) {
    this.manifest = manifest;
    this.units = manifest.units || [];
    this.currentUnit = this.units[0] || null;
    this.viewMode = 'study'; // 'study' | 'practice'
    // 默认开启“先音形、后释义”点读揭晓防偷懒遮罩
    this.disclosureMode = 'delayed'; // 'delayed' | 'always'
    this.telemetryOpen = false;
    this.studyScrollY = 0; // 去闯关前，词卡列表滑到了哪里

    /** @type {Record<string, Set<string>>} 已点读、已完成以及各题型曾一次答对的词卡 */
    this.progress = loadProgress();
    /** @type {Map<string, HTMLElement>} */
    this.cardElements = new Map();

    this.audio = new PreloadedAudioEngine(manifest);
    this.sequencer = new FiveBeatSequencer(
      this.audio,
      manifest,
      (snapshot) => this.applyCardVisualState(snapshot)
    );
    this.practice = new PracticeEngine(this.audio, manifest, (wordId, result) => {
      this.progress.solved.add(wordId);
      if (result.firstTry) this.progress[result.subMode + 'FirstTry'].add(wordId);
      saveProgress(this.progress);
    });

    this.dom = {};
  }

  async init() {
    this.cacheDom();
    this.bindGlobalEvents();
    this.renderUnitTabs();
    this.selectUnit(this.currentUnit?.unitId, { silent: true });

    // 启动即并发预加载 26 个常驻内存单字母音 + 首屏单元整词与中文释义
    const t0 = performance.now();
    await Promise.all([
      this.audio.preloadAlphabetPool(),
      this.audio.preloadUnitPool(this.currentUnit),
    ]);
    this.initialPreloadMs = Number((performance.now() - t0).toFixed(1));
    this.dom.poolStatus.hidden = true;

    // 空闲时静默预热其余单元，做到切单元也零等待
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 250));
    idle(() => {
      for (const u of this.units) {
        if (u.unitId !== this.currentUnit?.unitId) {
          this.audio.preloadUnitPool(u);
        }
      }
    });
  }

  cacheDom() {
    this.dom = {
      unitTabs: document.getElementById('unit-tabs'),
      phoneUnit: document.getElementById('phone-unit'),
      unitHeaderBadge: document.getElementById('unit-badge'),
      unitTitle: document.getElementById('unit-title'),
      unitSubtitle: document.getElementById('unit-subtitle'),
      unitProgress: document.getElementById('unit-progress'),
      btnClearProgress: document.getElementById('btn-clear-progress'),
      poolStatus: document.getElementById('pool-status'),
      btnModeStudy: document.getElementById('btn-mode-study'),
      btnModePractice: document.getElementById('btn-mode-practice'),
      btnDisclosure: document.getElementById('btn-disclosure'),
      btnUnitAutoplay: document.getElementById('btn-unit-autoplay'),
      btnStopAll: document.getElementById('btn-stop-all'),
      studySection: document.getElementById('study-section'),
      cardsGrid: document.getElementById('cards-grid'),
      practiceSection: document.getElementById('practice-section'),
      practiceStage: document.getElementById('practice-stage'),
      telemetryBar: document.getElementById('telemetry-bar'),
      telemetrySummary: document.getElementById('telemetry-summary'),
      telemetryDrawer: document.getElementById('telemetry-drawer'),
      telemetryTableBody: document.getElementById('telemetry-tbody'),
      btnToggleTelemetry: document.getElementById('btn-toggle-telemetry'),
    };
  }

  bindGlobalEvents() {
    // 任意首次指针按下立即唤醒交互低延迟 AudioContext
    window.addEventListener('pointerdown', () => {
      this.audio.unlock();
    }, { passive: true });

    window.addEventListener('error', (e) => {
      this.audio.telemetry.uncaughtErrors.push(String(e.message || e));
    });
    window.addEventListener('unhandledrejection', (e) => {
      this.audio.telemetry.uncaughtErrors.push(String(e.reason || e));
    });

    this.dom.btnModeStudy.addEventListener('click', () => this.switchViewMode('study'));
    this.dom.btnModePractice.addEventListener('click', () => this.switchViewMode('practice'));
    this.dom.phoneUnit.addEventListener('change', e => this.selectUnit(e.target.value));

    this.dom.btnDisclosure.addEventListener('click', () => {
      this.disclosureMode = this.disclosureMode === 'delayed' ? 'always' : 'delayed';
      this.updateDisclosureUI();
    });

    this.dom.btnClearProgress.addEventListener('click', () => this.clearUnitProgress());
    this.dom.btnUnitAutoplay.addEventListener('click', () => this.toggleUnitAutoplay());
    this.dom.btnStopAll.addEventListener('click', () => {
      this.sequencer.preemptAndReset('manual-stop');
      this.updateAutoplayButton();
      this.refreshTelemetryStrip();
    });

    const debug = new URLSearchParams(location.search).has('debug');
    this.dom.telemetryBar.hidden = !debug;
    document.body.classList.toggle('is-debug', debug);
    this.dom.btnToggleTelemetry.addEventListener('click', () => {
      this.telemetryOpen = !this.telemetryOpen;
      this.dom.telemetryDrawer.hidden = !this.telemetryOpen;
      this.dom.btnToggleTelemetry.setAttribute('aria-expanded', String(this.telemetryOpen));
      this.renderTelemetryTable();
    });
  }

  renderUnitTabs() {
    const frag = document.createDocumentFragment();
    this.dom.phoneUnit.replaceChildren();
    for (const unit of this.units) {
      const title = unit.title.split('·')[1]?.trim() || unit.title;
      const number = unit.badge.match(/^Unit (\d+)$/)?.[1];
      this.dom.phoneUnit.add(new Option(number ? `${number} · ${title}` : unit.badge, unit.unitId));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'unit-tab';
      btn.dataset.unitId = unit.unitId;
      btn.style.setProperty('--unit-accent', unit.theme || '#2563EB');
      btn.innerHTML = `
        <span class="unit-tab__badge">${this.escapeHtml(unit.badge)}</span>
        <span class="unit-tab__name">${this.escapeHtml(unit.title.split('·')[1]?.trim() || unit.title)}</span>
        <span class="unit-tab__count">${unit.wordCount}</span>
      `;
      btn.addEventListener('click', () => this.selectUnit(unit.unitId));
      frag.appendChild(btn);
    }
    this.dom.unitTabs.innerHTML = '';
    this.dom.unitTabs.appendChild(frag);
  }

  selectUnit(unitId, { silent = false } = {}) {
    const found = this.units.find((u) => u.unitId === unitId) || this.units[0];
    if (!found) return;

    if (!silent) {
      this.sequencer.preemptAndReset('switch-unit');
      this.updateAutoplayButton();
      this.studyScrollY = 0;
      window.scrollTo(0, 0);
    }

    this.currentUnit = found;
    this.dom.phoneUnit.value = found.unitId;
    document.documentElement.style.setProperty('--active-theme', found.theme || '#2563EB');

    for (const tab of this.dom.unitTabs.querySelectorAll('.unit-tab')) {
      const isActive = tab.dataset.unitId === found.unitId;
      tab.classList.toggle('is-active', isActive);
      if (isActive) centerInStrip(this.dom.unitTabs, tab);
    }

    this.dom.unitHeaderBadge.textContent = found.badge;
    this.dom.unitTitle.textContent = found.title;
    this.dom.unitSubtitle.textContent = found.subtitle;

    this.renderStudyCards();
    this.practice.loadUnit(found);
    if (this.viewMode === 'practice') {
      this.renderPracticeStage();
    }
    this.updateProgressBadge();

    this.audio.preloadUnitPool(found);
  }

  switchViewMode(mode, focusWordId = null) {
    this.sequencer.preemptAndReset(`switch-mode:${mode}`);
    this.updateAutoplayButton();
    if (this.viewMode === 'study') this.studyScrollY = window.scrollY;
    this.viewMode = mode;
    document.body.dataset.viewMode = mode;

    const isStudy = mode === 'study';
    this.dom.btnModeStudy.classList.toggle('is-active', isStudy);
    this.dom.btnModePractice.classList.toggle('is-active', !isStudy);
    this.dom.studySection.hidden = !isStudy;
    this.dom.practiceSection.hidden = isStudy;
    this.dom.btnUnitAutoplay.hidden = !isStudy;
    this.dom.btnDisclosure.hidden = !isStudy;
    window.dispatchEvent(new CustomEvent('spell:modechange', { detail: { mode } }));
    if (isStudy) window.scrollTo(0, this.studyScrollY); // 回到刚才那张卡

    if (!isStudy) {
      this.practice.loadUnit(this.currentUnit, focusWordId);
      this.renderPracticeStage();
      window.scrollTo(0, 0);
      // 自动轻播当前待拼单词发音提示
      this.practice.playPromptAudio();
    }
  }

  updateDisclosureUI() {
    const isDelayed = this.disclosureMode === 'delayed';
    this.dom.btnDisclosure.dataset.mode = this.disclosureMode;
    this.dom.btnDisclosure.innerHTML = isDelayed
      ? `<span class="dot-indicator is-guarded"></span>${dualLabel('先听音，再看中文', '先听音')}`
      : `<span class="dot-indicator is-open"></span>${dualLabel('中文一直显示', '看中文')}`;

    document.body.dataset.disclosureMode = this.disclosureMode;
    for (const [, cardEl] of this.cardElements) {
      const cardId = cardEl.dataset.cardId;
      if (this.disclosureMode === 'always') {
        cardEl.dataset.meaningVisible = 'true';
      } else {
        // 切回点读揭晓时：除非该卡片刚处于 MEANING_REVEAL / COMPLETE，否则恢复柔和防偷懒遮罩
        const st = cardEl.dataset.fsmState;
        const keepOpen = st === FSM_STATES.MEANING_REVEAL || st === FSM_STATES.COMPLETE;
        cardEl.dataset.meaningVisible = keepOpen ? 'true' : 'false';
      }
    }
  }

  renderStudyCards() {
    this.cardElements.clear();
    const frag = document.createDocumentFragment();
    const words = this.currentUnit?.words || [];

    for (const wordObj of words) {
      const card = this.createWordCardElement(wordObj);
      this.cardElements.set(wordObj.id, card);
      frag.appendChild(card);
    }

    this.dom.cardsGrid.innerHTML = '';
    this.dom.cardsGrid.appendChild(frag);
    this.updateDisclosureUI();
  }

  /**
   * 构建单张点读词卡 DOM：
   * - >=6 字母的多音节词按音节分组显示
   * - 点单个字母只念这个字母；点卡片其他位置跑完整流程 (O N E -> one -> 一)
   */
  createWordCardElement(wordObj) {
    const isRead = this.progress.read.has(wordObj.id);
    const isChunked = wordObj.isLongWord && wordObj.syllables.length > 1;
    const article = document.createElement('article');
    article.className = `word-card ${wordObj.isLongWord ? 'word-card--long' : 'word-card--short'}${isRead ? ' is-read' : ''}`;
    article.id = `card-${wordObj.id}`;
    article.dataset.cardId = wordObj.id;
    article.dataset.word = wordObj.wordKey;
    article.dataset.fsmState = FSM_STATES.IDLE;
    article.dataset.meaningVisible = this.disclosureMode === 'always' ? 'true' : 'false';

    // 构建字母积木列（支持多音节托盘与空格/撇号分隔符）
    const tilesHtml = this.buildTilesMarkup(wordObj);

    article.innerHTML = `
      <header class="word-card__top">
        <div class="word-card__meta">
          <span class="fsm-pill" data-role="fsm-pill">${isRead ? '✓ 已听过' : '点一下跟读'}</span>
          ${isChunked ? `<span class="meta-chip meta-chip--chunk">${wordObj.syllables.join(' · ')}</span>` : ''}
        </div>
        <div class="word-card__actions">
          <button type="button" class="icon-btn icon-btn--quiz" data-action="quiz" title="拼写小闯关" aria-label="练习 ${this.escapeHtml(wordObj.word)} 拼写">
            ✏️ 练拼写
          </button>
          <button type="button" class="speaker-btn" data-action="play-five-beat" title="点读" aria-label="播放 ${this.escapeHtml(wordObj.word)}">
            <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
              <path class="wave-1" d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
              <path class="wave-2" d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
            </svg>
          </button>
        </div>
      </header>

      <div class="tiles-stage" data-role="tiles-stage">
        <div class="merge-shimmer" aria-hidden="true"></div>
        ${tilesHtml}
      </div>

      <div class="whole-word-bar" data-role="whole-word-bar">
        <span class="whole-word__text">${this.escapeHtml(wordObj.word)}</span>
        <span class="whole-word__ipa">${this.escapeHtml(wordObj.ipa)}</span>
      </div>

      <div class="meaning-box" data-role="meaning-box">
        <div class="meaning-mask" data-role="meaning-mask" aria-hidden="true">
          <span class="meaning-mask__hint">🔊 听完发音揭晓中文</span>
        </div>
        <div class="meaning-content" data-role="meaning-content">
          <div class="meaning-main">
            <span class="meaning-speak">${this.escapeHtml(wordObj.meaningSpeak)}</span>
            ${wordObj.meaningFull && wordObj.meaningFull !== wordObj.meaningSpeak
              ? `<span class="meaning-full">${this.escapeHtml(wordObj.meaningFull)}</span>`
              : ''}
          </div>
          ${wordObj.example ? `
            <p class="meaning-example">
              <span class="meaning-example__en">${this.escapeHtml(wordObj.example)}</span>
              <span class="meaning-example__cn">${this.escapeHtml(wordObj.exampleCn)}</span>
            </p>
          ` : ''}
        </div>
      </div>
    `;

    // 单块字母积木独立搓读热区（pointerdown 零延迟触发，阻止冒泡至整卡）
    article.querySelectorAll('.letter-tile').forEach((tileBtn) => {
      tileBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const originMs = performance.now();
        const lIdx = Number(tileBtn.dataset.letterIndex);
        this.updateAutoplayButton(false);
        this.sequencer.scrubSingleLetter(wordObj, lIdx, originMs).then(() => {
          this.refreshTelemetryStrip();
        });
      });
    });

    // 快捷进入该词拼写小闯关
    const quizBtn = article.querySelector('[data-action="quiz"]');
    quizBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.switchViewMode('practice', wordObj.id);
    });

    // 点击整张卡片任意非独立按钮区域或主喇叭 -> 触发完整 O -> N -> E -> one -> 一 五拍点读
    const triggerFullSequence = (ev) => {
      if (ev.target.closest('.letter-tile') || ev.target.closest('[data-action="quiz"]')) {
        return;
      }
      const originMs = performance.now();
      this.updateAutoplayButton(false);
      this.sequencer.playWordSequence(wordObj, originMs).then(() => {
        this.refreshTelemetryStrip();
      });
    };

    article.addEventListener('click', triggerFullSequence);
    return article;
  }

  buildTilesMarkup(wordObj) {
    const syllableIndices = mapLetterSyllableIndices(wordObj);

    if (wordObj.isLongWord && wordObj.syllables.length > 1) {
      // 长词按音节托盘分组渲染
      let letterCursor = 0;
      const groupsHtml = wordObj.syllables.map((syl, sIdx) => {
        const charsHtml = Array.from(syl).map((rawCh) => {
          if (/[a-zA-Z]/.test(rawCh)) {
            const idx = letterCursor++;
            return `
              <button type="button" class="letter-tile" data-letter-index="${idx}" data-syllable-index="${sIdx}" aria-label="单字母点读 ${rawCh.toUpperCase()}">
                <span class="letter-tile__char">${rawCh.toUpperCase()}</span>
                <span class="letter-tile__dot"></span>
              </button>
            `;
          }
          return `<span class="tile-sep" aria-hidden="true">${this.escapeHtml(rawCh)}</span>`;
        }).join('');

        return `
          <div class="syllable-tray" data-syllable-tray="${sIdx}">
            <div class="syllable-tray__tiles">${charsHtml}</div>
            <span class="syllable-tray__bar"></span>
          </div>
        `;
      }).join('');

      return `<div class="tiles-row tiles-row--chunked">${groupsHtml}</div>`;
    }

    // <=5 短词紧凑逐拍积木列（同时兼容空格或撇号如 o'clock）
    let letterCursor = 0;
    const flatHtml = Array.from(wordObj.word).map((rawCh) => {
      if (/[a-zA-Z]/.test(rawCh)) {
        const idx = letterCursor++;
        const sIdx = syllableIndices[idx] ?? 0;
        return `
          <button type="button" class="letter-tile" data-letter-index="${idx}" data-syllable-index="${sIdx}" aria-label="单字母点读 ${rawCh.toUpperCase()}">
            <span class="letter-tile__char">${rawCh.toUpperCase()}</span>
            <span class="letter-tile__dot"></span>
          </button>
        `;
      }
      return `<span class="tile-sep" aria-hidden="true">${this.escapeHtml(rawCh)}</span>`;
    }).join('');

    return `<div class="tiles-row">${flatHtml}</div>`;
  }

  /**
   * 由 FiveBeatSequencer 在音频硬件启动的同一同步微帧直接回调，驱动零误差 DOM 状态切换
   */
  applyCardVisualState(snapshot) {
    if (snapshot.unitLoopFinished) {
      this.updateAutoplayButton(false);
      this.refreshTelemetryStrip();
      return;
    }

    const card = this.cardElements.get(snapshot.cardId);
    if (!card) return;

    const {
      fsmState,
      activeLetterIndex = -1,
      completedLetterCount = 0,
      activeSyllableIndex = -1,
      meaningRevealed = false,
      scrubOnly = false,
    } = snapshot;

    card.dataset.fsmState = fsmState;
    card.dataset.activeLetterIndex = String(activeLetterIndex);

    // 防视线偷懒遮罩控制：重读第 1 拍起在 delayed 模式下重新遮罩，直到 MEANING_REVEAL 第 5 拍才揭晓
    if (this.disclosureMode === 'always') {
      card.dataset.meaningVisible = 'true';
    } else if (!scrubOnly) {
      card.dataset.meaningVisible = meaningRevealed ? 'true' : 'false';
    }

    // 状态胶囊文案
    const pill = card.querySelector('[data-role="fsm-pill"]');
    if (pill) {
      const labelMap = {
        [FSM_STATES.IDLE]: this.progress.read.has(snapshot.cardId) ? '✓ 已听过' : '点一下跟读',
        [FSM_STATES.LETTER_BY_LETTER]: `拼读 ${snapshot.beatLabel || ''}`,
        [FSM_STATES.WHOLE_WORD_MERGE]: `整词 ${snapshot.beatLabel || ''}`,
        [FSM_STATES.MEANING_REVEAL]: `释义 · ${snapshot.beatLabel || ''}`,
        [FSM_STATES.COMPLETE]: '✓ 已听过',
        [FSM_STATES.SCRUB_LETTER]: `单字母 ${snapshot.beatLabel || ''}`,
      };
      pill.textContent = labelMap[fsmState] || fsmState;
    }

    // 更新字母积木块弹性跳起与已读轨迹染色（仅切换 class，动画 100% 走 CSS transform & opacity）
    const tiles = card.querySelectorAll('.letter-tile');
    tiles.forEach((tile) => {
      const idx = Number(tile.dataset.letterIndex);
      const isActive = idx === activeLetterIndex && (
        fsmState === FSM_STATES.LETTER_BY_LETTER || fsmState === FSM_STATES.SCRUB_LETTER
      );
      const isVisited = !scrubOnly && (
        idx < completedLetterCount ||
        fsmState === FSM_STATES.WHOLE_WORD_MERGE ||
        fsmState === FSM_STATES.MEANING_REVEAL
      );
      tile.classList.toggle('is-active', isActive);
      tile.classList.toggle('is-visited', isVisited);
    });

    // 更新长词音节托盘高亮
    card.querySelectorAll('.syllable-tray').forEach((tray) => {
      const tIdx = Number(tray.dataset.syllableTray);
      const trayActive = tIdx === activeSyllableIndex && (
        fsmState === FSM_STATES.LETTER_BY_LETTER || fsmState === FSM_STATES.SCRUB_LETTER
      );
      tray.classList.toggle('is-active', trayActive);
    });

    if (fsmState === FSM_STATES.COMPLETE) {
      this.progress.read.add(snapshot.cardId);
      saveProgress(this.progress);
      card.classList.add('is-read');
      this.updateProgressBadge();
      this.refreshTelemetryStrip();
      if (this.telemetryOpen) this.renderTelemetryTable();
    } else if (fsmState === FSM_STATES.LETTER_BY_LETTER || fsmState === FSM_STATES.WHOLE_WORD_MERGE) {
      this.refreshTelemetryStrip();
      if (this.telemetryOpen) this.renderTelemetryTable();
    }
  }

  async toggleUnitAutoplay() {
    if (this.sequencer.isUnitAutoPlaying()) {
      this.sequencer.preemptAndReset('stop-unit-autoplay');
      this.updateAutoplayButton(false);
      return;
    }
    const words = this.currentUnit?.words || [];
    if (words.length === 0) return;

    this.updateAutoplayButton(true);
    await this.sequencer.playEntireUnit(words, (wordObj) => {
      const el = this.cardElements.get(wordObj.id);
      if (el) {
        const top = document.querySelector('.top-console').getBoundingClientRect().bottom;
        window.scrollTo({top: window.scrollY + el.getBoundingClientRect().top - top - 12, behavior:'smooth'});
      }
    });
    this.updateAutoplayButton(false);
  }

  updateAutoplayButton(forceState = null) {
    const playing = forceState !== null ? forceState : this.sequencer.isUnitAutoPlaying();
    this.dom.btnUnitAutoplay.classList.toggle('is-playing', playing);
    this.dom.btnUnitAutoplay.innerHTML = playing
      ? dualLabel('⏹ 停止连播', '⏹ 停止')
      : dualLabel('▶ 本单元连播', '▶ 连播');
  }

  // =========================================================================
  // 听完即练：拼写小闯关视图渲染
  // =========================================================================
  renderPracticeStage() {
    const q = this.practice.question;
    if (!q) {
      this.dom.practiceStage.innerHTML = `<p class="empty-tip">当前单元暂无可练习词条。</p>`;
      return;
    }
    const w = q.wordObj;
    const nextBlank = this.practice.getNextEmptySlot();

    const slotsHtml = q.slots.map((slot) => {
      const isCursor = nextBlank && nextBlank.slotIndex === slot.slotIndex;
      const cls = [
        'quiz-slot',
        slot.isBlank ? 'quiz-slot--blank' : 'quiz-slot--fixed',
        slot.filled && slot.isBlank ? 'is-filled' : '',
        isCursor ? 'is-cursor' : '',
      ].filter(Boolean).join(' ');

      return `
        <div class="${cls}" data-slot-index="${slot.slotIndex}">
          <span>${slot.filled ? slot.filled.toUpperCase() : '_'}</span>
        </div>
      `;
    }).join('');

    const optionsHtml = q.optionTiles.map((opt) => {
      const cls = [
        'quiz-option-tile',
        opt.used ? 'is-used' : '',
        q.wrongPoolId === opt.poolId ? 'is-wrong' : '',
      ].filter(Boolean).join(' ');
      return `
        <button type="button" class="${cls}" data-pool-id="${opt.poolId}" ${opt.used ? 'disabled' : ''}>
          ${opt.char.toUpperCase()}
        </button>
      `;
    }).join('');

    const { solved } = this.progress;
    const solvedCount = this.practice.words.filter((item) => solved.has(item.id)).length;
    const firstTry = this.progress[q.subMode + 'FirstTry'];
    const firstTryCount = this.practice.words.filter((item) => firstTry.has(item.id)).length;
    const verb = q.subMode === 'missing' ? '补' : '拼';
    const feedback = q.firstTry ? `一次就${verb}对啦！` : `这回${verb}对啦！`;
    const wordPillsHtml = this.practice.words.map((item, idx) => `
      <button type="button" class="quiz-word-chip ${idx === this.practice.currentIndex ? 'is-current' : ''} ${solved.has(item.id) ? 'is-solved' : ''}" data-quiz-idx="${idx}">
        ${solved.has(item.id) ? '✓' : `${idx + 1}.`} ${this.escapeHtml(item.meaningSpeak)}
      </button>
    `).join('');

    this.dom.practiceStage.innerHTML = `
      <div class="quiz-card" data-quiz-word="${this.escapeHtml(w.wordKey)}" data-quiz-completed="${q.completed}">
        <div class="quiz-toolbar">
          <div class="quiz-submodes" role="tablist" aria-label="拼写题型">
            <button type="button" class="submode-btn ${q.subMode === 'missing' ? 'is-active' : ''}" data-submode="missing">
              ${dualLabel('听音补字母 (O _ E)', '补字母')}
            </button>
            <button type="button" class="submode-btn ${q.subMode === 'scramble' ? 'is-active' : ''}" data-submode="scramble">
              ${dualLabel('打乱字母，拼出全词', '拼全词')}
            </button>
          </div>
          <div class="quiz-score">
            <span>共完成 <strong>${solvedCount}/${this.practice.words.length}</strong></span>
            <span>一次${verb}对 <strong>${firstTryCount}</strong></span>
            <span>连对 <strong>${this.practice.streak}</strong></span>
          </div>
        </div>

        <label class="phone-picker">
          <span>选单词</span>
          <select id="phone-word" aria-label="选单词"></select>
        </label>
        <div class="quiz-word-strip">${wordPillsHtml}</div>

        <div class="quiz-prompt-area">
          <button type="button" class="quiz-replay-btn" id="btn-quiz-replay">
            🔊 ${dualLabel('听发音提示', '听发音')}
          </button>
          <div class="quiz-meaning-cue">
            <span class="quiz-meaning-cue__label">目标词义</span>
            <strong class="quiz-meaning-cue__text">${this.escapeHtml(w.meaningSpeak)}</strong>
            <span class="quiz-meaning-cue__ipa">${q.completed ? this.escapeHtml(w.ipa) : `${w.letterCount} 个字母`}</span>
          </div>
        </div>

        <div class="quiz-slots-row" id="quiz-slots-row" style="--slots:${q.slots.length}">
          ${slotsHtml}
        </div>

        <div class="quiz-options-tray ${q.optionTiles.length > 5 ? 'is-dense' : ''}" id="quiz-options-tray">
          ${optionsHtml}
        </div>

        <footer class="quiz-footer">
          <div class="quiz-feedback">
            ${q.completed
              ? `<span class="feedback-win">🎉 ${feedback}${this.escapeHtml(w.word)} → ${this.escapeHtml(w.meaningSpeak)}</span>`
              : `<span class="feedback-guide">${q.subMode === 'missing' ? '选对字母，补上空格' : '按顺序点字母，拼出这个词'}</span>`
            }
          </div>
          <div class="quiz-nav-btns">
            <button type="button" class="secondary-btn" id="btn-quiz-retry">重练本词</button>
            <button type="button" class="primary-btn" id="btn-quiz-next">下一词 →</button>
          </div>
        </footer>
      </div>
    `;

    const strip = this.dom.practiceStage.querySelector('.quiz-word-strip');
    centerInStrip(strip, strip.querySelector('.is-current'));

    this.dom.practiceStage.querySelectorAll('[data-submode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.practice.setSubMode(btn.dataset.submode);
        this.renderPracticeStage();
        this.practice.playPromptAudio();
      });
    });

    const selectWord = idx => {
      this.practice.selectWordByIndex(idx);
      this.renderPracticeStage();
      this.practice.playPromptAudio();
    };
    const wordPicker = this.dom.practiceStage.querySelector('#phone-word');
    this.practice.words.forEach((item, idx) => {
      const text = `${idx + 1}. ${item.meaningSpeak}${solved.has(item.id) ? '　✓' : ''}`;
      wordPicker.add(new Option(text, String(idx), false, idx === this.practice.currentIndex));
    });
    wordPicker.addEventListener('change', () => selectWord(wordPicker.selectedIndex));
    this.dom.practiceStage.querySelectorAll('[data-quiz-idx]').forEach((chip) => {
      chip.addEventListener('click', () => selectWord(Number(chip.dataset.quizIdx)));
    });

    document.getElementById('btn-quiz-replay')?.addEventListener('click', () => {
      this.practice.playPromptAudio();
    });

    document.getElementById('btn-quiz-retry')?.addEventListener('click', () => {
      this.practice.buildCurrentQuestion();
      this.renderPracticeStage();
      this.practice.playPromptAudio();
    });

    document.getElementById('btn-quiz-next')?.addEventListener('click', () => {
      this.practice.nextQuestion();
      this.renderPracticeStage();
      this.practice.playPromptAudio();
    });

    this.dom.practiceStage.querySelectorAll('.quiz-option-tile').forEach((tileBtn) => {
      tileBtn.addEventListener('click', () => {
        this.practice.pickOptionTile(tileBtn.dataset.poolId, () => {
          this.renderPracticeStage();
        });
      });
    });
  }

  // =========================================================================
  // 遥测与状态栏更新
  // =========================================================================
  updateProgressBadge() {
    const words = this.currentUnit?.words || [];
    const doneCount = words.filter((w) => this.progress.read.has(w.id)).length;
    this.dom.unitProgress.textContent = `已点读 ${doneCount} / ${words.length}`;
  }

  clearUnitProgress() {
    if (!window.confirm('清空这个单元的点读和闯关记录？')) return;
    for (const w of this.currentUnit?.words || []) {
      for (const key of PROGRESS_FIELDS) this.progress[key].delete(w.id);
    }
    this.practice.question = null;
    saveProgress(this.progress);
    this.selectUnit(this.currentUnit.unitId);
  }

  refreshTelemetryStrip() {
    const snap = this.audio.getTelemetrySnapshot();
    const lastLat = snap.firstBeatLatenciesMs.length > 0
      ? `${snap.firstBeatLatenciesMs[snap.firstBeatLatenciesMs.length - 1]} ms`
      : '--';
    const lastDelta = snap.syncDeltasMs.length > 0
      ? `${snap.syncDeltasMs[snap.syncDeltasMs.length - 1]} ms`
      : '--';
    this.dom.telemetrySummary.innerHTML = `
      <span>首拍响应: <strong>${lastLat}</strong></span>
      <span>声画误差 Δ: <strong>${lastDelta}</strong></span>
      <span>活跃音源: <strong>${snap.activeSourceCount}</strong> (峰值 ${snap.maxConcurrentSources})</span>
      <span>抢占打断: <strong>${snap.preemptCount}</strong> 次</span>
    `;
  }

  renderTelemetryTable() {
    const log = this.sequencer.sequenceLogs[this.sequencer.sequenceLogs.length - 1];
    if (!log || !log.beats.length) {
      this.dom.telemetryTableBody.innerHTML = `<tr><td colspan="6">点击任意单词卡片即可捕获实时五拍声画同步毫秒时间戳</td></tr>`;
      return;
    }
    this.dom.telemetryTableBody.innerHTML = log.beats.map((b) => `
      <tr>
        <td>#${b.beatNo}</td>
        <td><code>${b.fsmState}</code></td>
        <td><strong>${this.escapeHtml(b.target)}</strong></td>
        <td>${b.domUpdateMs} ms</td>
        <td>${b.audioStartMs} ms (Δ ${b.syncDeltaMs} ms)</td>
        <td>${b.endedMs} ms (音频 ${b.bufferDurationMs} ms)</td>
      </tr>
    `).join('');
  }

  escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

window.addEventListener('DOMContentLoaded', async () => {
  const manifest = window.SPELL_DECK_MANIFEST;
  if (!manifest) {
    console.error('Missing window.SPELL_DECK_MANIFEST');
    return;
  }
  const app = new SpellPointReadApp(manifest);
  window.__SPELL_APP__ = app;
  await app.init();
});
