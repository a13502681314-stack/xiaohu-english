// 小狐英语陪练：仅在本机保存练习记录，零压力听音、选图、跟读体验
window.addEventListener('DOMContentLoaded', () => {
  const root = document.querySelector('#coach');
  const tabbar = document.querySelector('#app-tabbar');
  const key = 'fox-english-1';
  const groups = [
    { name: '草地上的朋友', tint: '#ECFDF5', accent: '#16A34A' },
    { name: '池塘边的客人', tint: '#EFF6FF', accent: '#0284C7' },
    { name: '野餐篮里有什么', tint: '#FFF7ED', accent: '#EA580C' },
    { name: '跟我动一动', tint: '#FEF3C7', accent: '#D97706' },
    { name: '森林探险', tint: '#F0FDF4', accent: '#15803D' },
    { name: '花园里的阳光', tint: '#FEF9C3', accent: '#CA8A04' },
    { name: '长脖子和长鼻子', tint: '#FFF1F2', accent: '#E11D48' },
    { name: '小溪边的散步', tint: '#F5F3FF', accent: '#7C3AED' },
  ];
  const keys = 'cat dog rabbit bird fish panda apple banana cake eye ear hand tiger lion monkey tree flower sun elephant fox giraffe duck bear butterfly'.split(' ');
  const icons = Array.from('🐱🐶🐰🐦🐟🐼🍎🍌🍰👁👂✋🐯🦁🐵🌳🌷☀🐘🦊🦒🦆🐻🦋');
  const zh = '小猫 小狗 兔子 小鸟 小鱼 熊猫 苹果 香蕉 蛋糕 眼睛 耳朵 手 老虎 狮子 猴子 树 花 太阳 大象 狐狸 长颈鹿 鸭子 熊 蝴蝶'.split(' ');
  const words = window.SPELL_DECK_MANIFEST.units.flatMap((u) => u.words);
  const deck = keys.map((w, i) => {
    const body = i >= 9 && i < 12;
    const unit = '只只只只条只个根块   只只只棵朵个头只只只只只'[i];
    return {
      w,
      icon: icons[i],
      cn: zh[i],
      audio: words.find((v) => v.word === w).wordAudio.path,
      en: body ? 'Touch your ' + w + '.' : 'I see ' + (['apple', 'elephant'].includes(w) ? 'an ' : 'a ') + w + '.',
      line: body ? '摸摸你的' + zh[i] + '。' : i === 17 ? '我看见太阳了。' : '我看见一' + unit + zh[i] + '。',
    };
  });

  // 精致统一矢量小狐狸头像（不同情绪态：smile / listen / cheer）
  function foxSvg(mood = 'smile', size = 56) {
    const eyes = mood === 'cheer'
      ? `<path d="M22 36 Q26 31 30 36" fill="none" stroke="#292524" stroke-width="3.2" stroke-linecap="round"/>
         <path d="M42 36 Q46 31 50 36" fill="none" stroke="#292524" stroke-width="3.2" stroke-linecap="round"/>`
      : `<circle cx="26" cy="36" r="3.4" fill="#292524"/><circle cx="46" cy="36" r="3.4" fill="#292524"/>
         <circle cx="27.2" cy="34.7" r="1.2" fill="#FFF"/><circle cx="47.2" cy="34.7" r="1.2" fill="#FFF"/>`;
    const mouth = mood === 'cheer'
      ? `<path d="M31 46 Q36 52 41 46" fill="none" stroke="#292524" stroke-width="2.6" stroke-linecap="round"/>`
      : `<path d="M32 46 Q36 49.5 40 46" fill="none" stroke="#292524" stroke-width="2.4" stroke-linecap="round"/>`;
    return `<svg class="fox-mascot" width="${size}" height="${size}" viewBox="0 0 72 72" aria-hidden="true">
      <rect width="72" height="72" rx="22" fill="#FFF1E0"/>
      <polygon points="15,32 21,11 33,24" fill="#EA580C"/>
      <polygon points="57,32 51,11 39,24" fill="#EA580C"/>
      <polygon points="19,29 23,16 30,24" fill="#FED7AA"/>
      <polygon points="53,29 49,16 42,24" fill="#FED7AA"/>
      <path d="M13 34 C13 22 24 18 36 18 C48 18 59 22 59 34 C59 48 48 58 36 60 C24 58 13 48 13 34 Z" fill="#F97316"/>
      <path d="M14 37 C17 48 25 57 36 59 C47 57 55 48 58 37 C51 34 43 38 36 42 C29 38 21 34 14 37 Z" fill="#FFFFFF"/>
      <ellipse cx="20" cy="43" rx="4" ry="2.2" fill="#FDBA74" opacity="0.7"/>
      <ellipse cx="52" cy="43" rx="4" ry="2.2" fill="#FDBA74" opacity="0.7"/>
      ${eyes}
      <polygon points="33,42 39,42 36,45.5" fill="#292524"/>
      ${mouth}
    </svg>`;
  }

  const audio = () => window.__SPELL_APP__.audio;
  const day = () => {
    const d = new Date();
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  };
  let data = { history: [], lessons: [] };
  let volatile = false;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved?.history) && Array.isArray(saved.lessons)) data = saved;
  } catch {
    volatile = true;
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      volatile = true;
    }
  }
  const stats = (i) => data.history.filter((r) => r.i === i);
  function due() {
    return deck
      .map((_, i) => {
        const list = stats(i);
        const last = list.at(-1);
        if (!last || last.day >= day()) return null;
        const streak = new Set();
        for (const r of list.slice().reverse()) {
          if (r.help) break;
          streak.add(r.day);
        }
        const wait = last.help ? 1 : [1, 1, 3, 7][Math.min(3, streak.size)];
        return { i, late: day() - last.day - wait, help: last.help };
      })
      .filter((r) => r && r.late >= 0)
      .sort((a, b) => Number(b.help) - Number(a.help) || b.late - a.late)
      .map((r) => r.i);
  }

  const button = (id, label, cls = '') => `<button type="button" class="${cls}" data-do="${id}">${label}</button>`;
  const playBtn = (label = '再听一遍') =>
    `<button type="button" class="fox-listen-btn" data-do="play"><span class="fox-listen-btn__icon">🔊</span><span>${label}</span></button>`;
  const picture = (i) => `<span class="pic" role="img" aria-label="${zh[i]}">${icons[i]}</span>`;
  const clip = (k) => 'assets/audio/coach/' + k + '.mp3';

  let group = 0;
  let steps = [];
  let n = 0;
  let helped = false;
  let misses = [];
  let options = [];
  let ready = false;
  let screen = 'home';
  let roundStart = 0;

  const isLocalLan = /^localhost$|^127\.|^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[01])\./.test(location.hostname);
  const qrBtn = document.querySelector('#btn-mobile-qr');
  if (qrBtn && (!isLocalLan || window.SPELL_OFFLINE_AUDIO)) qrBtn.hidden = true;

  let deferredInstallPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (screen === 'home') home();
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (screen === 'home') home();
  });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.SPELL_OFFLINE_AUDIO) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  function setTabbarState(activeNav, visible = true) {
    if (!tabbar) return;
    tabbar.hidden = !visible;
    document.body.classList.toggle('has-tabbar', visible);
    tabbar.querySelectorAll('.app-tab').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.nav === activeNav);
    });
  }

  async function play(list) {
    const a = audio();
    const token = a.acquirePreemptiveToken('coach');
    const notice = root.querySelector('.sound-note');
    try {
      for (const path of list) {
        if (!a.isTokenValid(token)) return;
        const res = await a.playBeat({ path, token });
        if (res.cancelled) return;
      }
    } catch {
      if (notice) notice.textContent = '声音没能播放，请点「再听一遍」或检查手机音量。';
    }
  }

  function frame(title, html, { tag = '小狐英语', progress = null, showTabbar = false, mood = 'smile', activeNav = 'coach' } = {}) {
    setTabbarState(activeNav, showTabbar);
    const barHtml = progress !== null
      ? `<div class="fox-progress" aria-label="本课进度"><div class="fox-progress__bar" style="width:${Math.round(progress * 100)}%"></div></div>`
      : '';
    const navRight = screen === 'home'
        ? `<span class="fox-star-pill">⚑ 已完成 ${trail.flags()} 轮</span>`
      : screen === 'parent'
      ? ''
      : button('home', '← 退出', 'fox-exit-btn');

    root.innerHTML = `
      <div class="fox-wrap ${showTabbar ? 'fox-wrap--tabbed' : ''}">
        <header class="fox-header">
          <div class="fox-brand">
            ${foxSvg(mood, 38)}
            <span class="fox-brand__name">${tag}</span>
          </div>
          ${navRight}
        </header>
        ${barHtml}
        <div class="fox-body">
          ${title ? `<h1 class="fox-page-title" tabindex="-1">${title}</h1>` : ''}
          ${html}
          <small class="sound-note" role="status"></small>
        </div>
        ${volatile ? '<p class="fox-volatile">当前浏览器未开启本地存储，本次练习不受影响。</p>' : ''}
      </div>`;
    const h1 = root.querySelector('h1');
    if (h1) h1.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  const trail = window.createFoxTrail({
    root, day, frame, button, clip, audio, sentences: deck, setScreen: value => { screen = value; }
  });
  function home() {
    const install = deferredInstallPrompt ? button('install', '📲 添加到手机桌面', 'fox-install-btn') : '';
    trail.home(install);
  }

  function freeHome() {
    screen = 'free';
    const last = data.lessons.at(-1);
    group = last ? (last.group + 1) % groups.length : 0;
    const doneToday = data.lessons.filter((l) => l.day === day()).length;
    const count = due().length;
    const gInfo = groups[group];
    const doneGroups = new Set(data.lessons.map((l) => l.group));

    const previewCards = [0, 1, 2]
      .map((j) => {
        const idx = group * 3 + j;
        return `<div class="fox-preview-chip">
          <div class="fox-preview-chip__art">${picture(idx)}</div>
          <span class="fox-preview-chip__word" lang="en">${deck[idx].w}</span>
        </div>`;
      })
      .join('');

    const topicGrid = groups
      .map((g, gi) => {
        const isCurrent = gi === group;
        const isDone = doneGroups.has(gi);
        return `<button type="button" class="fox-topic-card ${isCurrent ? 'is-recommended' : ''}" data-do="group${gi}" style="--topic-tint:${g.tint};--topic-accent:${g.accent}">
          <div class="fox-topic-card__icons">${[0, 1, 2].map((j) => `<span>${icons[gi * 3 + j]}</span>`).join('')}</div>
          <div class="fox-topic-card__meta">
            <strong>${g.name}</strong>
            <span>${isDone ? '✓ 玩过啦' : isCurrent ? '今日推荐' : '3 个新朋友'}</span>
          </div>
        </button>`;
      })
      .join('');

    frame(
      '',
      `
      <section class="fox-hero-card">
        <div class="fox-hero-card__top">
          ${foxSvg(doneToday ? 'cheer' : 'smile', 60)}
          <div class="fox-hero-card__speech">
            <h1 tabindex="-1">${doneToday ? '今天真棒，已经完成一轮啦！' : '嗨，我是小狐！'}</h1>
            <p>${doneToday ? '可以收工休息，也可以再选一课玩一玩。' : count ? '先复习老朋友，再认识 3 个新单词。' : '陪我认识 3 个好朋友，只听也可以。'}</p>
          </div>
        </div>

        <div class="fox-stage-box" style="--stage-tint:${gInfo.tint}">
          <div class="fox-stage-box__badge">${gInfo.name} · 听一听 · 找一找 · 说一句</div>
          <div class="fox-preview-row">${previewCards}</div>
        </div>

        ${button('start', doneToday ? '再玩一小轮　→' : '和小狐一起玩　→', 'fox-primary-btn')}

        ${deferredInstallPrompt ? `<div class="fox-install-bar">${button('install', '📲 添加到手机桌面，像 App 一样打开', 'fox-install-btn')}</div>` : ''}
      </section>

      <section class="fox-topics-section">
        <div class="fox-section-head">
          <h2>自己选一课</h2>
          <span>共 8 个趣味主题</span>
        </div>
        <div class="fox-topic-grid">${topicGrid}</div>
      </section>
      `,
      { tag: '小狐英语', showTabbar: true, mood: doneToday ? 'cheer' : 'smile', activeNav: 'coach' }
    );
  }

  function start(g) {
    group = g;
    roundStart = data.history.length;
    const ids = [0, 1, 2].map((j) => g * 3 + j);
    const review = due()
      .filter((i) => !ids.includes(i))
      .slice(0, 2);
    steps = review.map((i) => ({ i, type: 'review' }));
    for (const i of ids) steps.push({ i, type: 'meet' });
    const order = ids.slice();
    for (let j = 2; j > 0; j--) {
      const k = Math.floor(Math.random() * (j + 1));
      [order[j], order[k]] = [order[k], order[j]];
    }
    for (const i of order) steps.push({ i, type: 'find' });
    const times = data.lessons.filter(l => l.group === g).length;
    steps.push({ i: ids[times % ids.length], type: 'say' });
    n = 0;
    show();
  }

  function show() {
    screen = 'lesson';
    helped = false;
    misses = [];
    ready = false;
    if (n >= steps.length) return finish();
    const { i, type } = steps[n];
    const item = deck[i];
    const tag = `${groups[group].name} · ${n + 1}/${steps.length}`;
    const progress = (n + 0.5) / steps.length;

    if (type === 'meet') {
      frame(
        '',
        `<div class="fox-card-stage">
          <span class="fox-step-pill">第一步 · 听一听</span>
          <h1 class="fox-card-heading" tabindex="-1">听听这个词</h1>
          <div class="fox-big-art">${picture(i)}</div>
          <strong class="fox-word-en" lang="en">${item.w}</strong>
          <p class="fox-word-cn">${item.cn} · 想说就跟我读一遍</p>
          ${playBtn('再听一遍')}
          ${button('next', steps[n + 1].type === 'find' ? '去找一找　→' : '下一个　→', 'fox-primary-btn')}
        </div>`,
        { tag, progress, showTabbar: false, mood: 'smile' }
      );
      play([...(steps[n - 1]?.type !== 'meet' ? [clip('intro')] : []), item.audio]);
    } else if (type === 'say') {
      frame(
        '',
        `<div class="fox-card-stage">
          <span class="fox-step-pill fox-step-pill--green">最后一步 · 说一句</span>
          <h1 class="fox-card-heading" tabindex="-1">试着跟我说一句吧</h1>
          <div class="fox-big-art">${picture(i)}</div>
          <strong class="fox-sentence-en" lang="en">${item.en}</strong>
          <p class="fox-word-cn">${item.line}</p>
          ${playBtn('听老师示范')}
          ${button('next', '今天玩到这儿　★', 'fox-primary-btn fox-primary-btn--green')}
        </div>`,
        { tag, progress, showTabbar: false, mood: 'cheer' }
      );
      play([clip('say'), clip(item.w)]);
    } else {
      const other = i - (i % 3) + ((i % 3) + 1 + Math.floor(Math.random() * 2)) % 3;
      options = Math.random() < 0.5 ? [other, i] : [i, other];
      frame(
        '',
        `<div class="fox-card-stage">
          <span class="fox-step-pill">${type === 'review' ? '温故知新' : '第二步 · 找一找'}</span>
          <h1 class="fox-card-heading" tabindex="-1">${type === 'review' ? '还记得它吗？' : '你听到的是哪一个？'}</h1>
          ${playBtn('听发音')}
          <div class="fox-choices">${options.map((j) => button('choose' + j, `<div class="fox-choice__art">${picture(j)}</div>`, 'fox-choice')).join('')}</div>
          <p id="clue" class="fox-clue" role="status">听完，点一下对应的图片</p>
          <div id="action" class="fox-action-slot">${button('help', '✨ 小狐，帮帮我', 'fox-help-btn')}</div>
        </div>`,
        { tag, progress, showTabbar: false, mood: 'listen' }
      );
      const prompt = steps[n - 1]?.type !== type;
      const panel = root.querySelector('.fox-choices');
      const ask = async () => {
        ready = false;
        panel.inert = true;
        const a = audio();
        const token = a.acquirePreemptiveToken('question');
        try {
          if (prompt) await a.playBeat({ token, path: clip('find') });
          if (!a.isTokenValid(token)) return;
          await a.playBeat({
            token,
            path: item.audio,
            onVisualSync: () => {
              ready = true;
              panel.inert = false;
            },
          });
        } catch {}
        if (!ready && a.isTokenValid(token)) {
          root.querySelector('#clue').textContent = '点一下「听发音」再试一次哦';
          ready = true;
          panel.inert = false;
        }
      };
      ask();
    }
  }

  function choose(j) {
    const { i, type } = steps[n];
    if (j !== null && !ready) return;
    const x = deck[i];
    const target = root.querySelector('[data-do="choose' + i + '"]');
    if (!target || target.disabled) return;
    if (j !== i) {
      helped = true;
      if (j !== null) misses.push(j);
      target.classList.add('hint');
      root.querySelector('#clue').textContent = (j === null ? '' : '那是' + zh[j] + '哦，') + '跟着小星星找' + x.cn + '吧！';
      ready = true;
      root.querySelector('.fox-choices').inert = false;
      play([x.audio, clip('help'), x.audio]);
      return;
    }
    data.history.push({ i, day: day(), time: Date.now(), type, help: helped, misses });
    save();
    root.querySelectorAll('.fox-choice').forEach((el) => (el.disabled = true));
    target.classList.add('found');
    const clue = root.querySelector('#clue');
    clue.classList.add('is-win');
    clue.textContent = '太棒了！就是 ' + x.w + ' · ' + x.cn;
    root.querySelector('#action').innerHTML = button('next', '继续　→', 'fox-primary-btn fox-primary-btn--green');
    play([x.audio, clip('try')]);
  }

  function finish() {
    screen = 'finish';
    data.lessons.push({ group, day: day() });
    save();
    const ids = [...new Set(data.history.slice(roundStart).map((r) => r.i))];
    frame(
      '',
      `<div class="fox-card-stage fox-card-stage--win">
        <div class="fox-win-mascot">${foxSvg('cheer', 82)}</div>
        <h1 class="fox-card-heading" tabindex="-1">太棒了，全找到啦！</h1>
        <p class="fox-word-cn">点一点今天认识的朋友，还能再听一遍</p>
        <div class="fox-collection">${ids
          .map((i) => button('hear' + i, `${picture(i)}<span lang="en">${deck[i].w}</span>`, 'fox-collect-item'))
          .join('')}</div>
        ${button('home', '回到首页　★', 'fox-primary-btn')}
      </div>`,
      { tag: '本课完成', progress: 1, showTabbar: false, mood: 'cheer' }
    );
    play([clip('done')]);
  }

  function parent() {
    screen = 'parent';
    const today = data.history.filter((r) => r.day === day());
    const todayRounds = data.lessons.filter((l) => l.day === day()).length;
    const firstTry = today.filter((r) => !r.help).length;
    const withHelp = today.filter((r) => r.help).length;
    const needs = deck.filter((_, i) => stats(i).at(-1)?.help);
    const list = due();
    const recentHtml = data.history
      .slice(-15)
      .reverse()
      .map(
        (r) => `<div class="fox-log-row">
          <div class="fox-log-row__left">
            <span class="fox-log-emoji">${icons[r.i]}</span>
            <div>
              <strong lang="en">${keys[r.i]}</strong>
              <small>${new Date(r.time).toLocaleDateString()} · ${r.type === 'review' ? '复习' : '新练'}</small>
            </div>
          </div>
          <span class="fox-log-badge ${r.help ? 'is-help' : 'is-ok'}">${r.help ? '提示后找到' : '独立选对'}</span>
        </div>`
      )
      .join('');

    frame(
      '',
      `<section class="fox-report-wrap">
        ${trail.report()}
        <h2 class="trail-subhead">自由玩 · 今日</h2>
        <div class="fox-kpi-grid">
          <div class="fox-kpi-card"><strong>${todayRounds}</strong><span>今日轮次</span></div>
          <div class="fox-kpi-card is-green"><strong>${firstTry}</strong><span>独立选对</span></div>
          <div class="fox-kpi-card is-amber"><strong>${withHelp}</strong><span>提示找到</span></div>
        </div>

        <div class="fox-info-card">
          <h2>下次怎么陪孩子</h2>
          <p>${
            needs.length
              ? '最近需要提示的词：<strong>' + needs.map((v) => v.w).join('、') + '</strong>。先一起听一遍，隔天再找。'
              : '可以让孩子挑一张喜欢的图，你说英文他来指，再互换角色。'
          }</p>
          <p>${
            list.length
              ? '自由玩到期词（每轮最多复习两个）　<strong>' + list.map((i) => keys[i]).join('、') + '</strong>。'
              : '今天没有到期的复习词。孩子想停时随时可以停，保持轻松最重要。'
          }</p>
        </div>

        <div class="fox-info-card">
          <h2>最近练习记录</h2>
          <div class="fox-log-list">${recentHtml || '<p class="fox-empty">还没有练习记录，去和小狐玩一轮吧！</p>'}</div>
          <p class="fox-footnote">记录仅保存在当前手机浏览器中，不上传云端。重听不算提示，跟读不录音、不打分。</p>
        </div>
      </section>`,
      { tag: '家长报告', showTabbar: true, mood: 'smile', activeNav: 'parent' }
    );
  }

  function showCoachView(target = 'home') {
    document.body.classList.add('with-coach');
    root.hidden = false;
    document.querySelector('#btn-stop-all')?.click();
    if (target === 'parent') parent();
    else home();
  }

  function showDeckView(mode = 'study') {
    const returningFromCoach = !root.hidden;
    document.body.classList.remove('with-coach');
    root.hidden = true;
    window.__SPELL_APP__?.audio.stopAll();
    window.__SPELL_APP__?.switchViewMode(mode);
    setTabbarState(mode, true);
    if (returningFromCoach) window.scrollTo(0, 0);
  }

  function switchView() {
    const h = location.hash;
    if (h === '#cards' || h === '#study') {
      showDeckView('study');
    } else if (h === '#practice') {
      showDeckView('practice');
    } else if (h === '#parent') {
      showCoachView('parent');
    } else {
      showCoachView('home');
    }
  }

  // 底部统一导航栏事件：立即切换视图并同步高亮，避免 hashchange 异步慢半拍
  tabbar?.addEventListener('click', (e) => {
    const btn = e.target.closest('.app-tab');
    if (!btn) return;
    const nav = btn.dataset.nav;
    window.__SPELL_APP__?.audio.stopAll();
    const targetHash = nav === 'coach' ? '#coach' : `#${nav}`;
    if (location.hash !== targetHash) {
      history.replaceState(null, '', targetHash);
    }
    if (nav === 'coach') showCoachView('home');
    else if (nav === 'study') showDeckView('study');
    else if (nav === 'practice') showDeckView('practice');
    else if (nav === 'parent') showCoachView('parent');
  });

  // 同步外部切换点读/闯关时的 TabBar 高亮
  window.addEventListener('spell:modechange', (ev) => {
    if (!document.body.classList.contains('with-coach')) {
      setTabbarState(ev.detail?.mode || 'study', true);
    }
  });

  root.onclick = (e) => {
    const id = e.target.closest('button')?.dataset.do;
    if (!id) return;
    if (id.startsWith('trail-')) return trail.handle(id);
    if (id === 'free') return freeHome();
    if (id === 'play') {
      const panel = root.querySelector('.fox-choices');
      if (panel && !ready) {
        panel.inert = false;
        ready = true;
      }
      play([steps[n].type === 'say' ? clip(keys[steps[n].i]) : deck[steps[n].i].audio]);
      return;
    }
    if (id === 'help') return choose(null);
    if (id.startsWith('choose')) return choose(+id.slice(6));
    if (id.startsWith('hear')) return play([deck[+id.slice(4)].audio]);
    audio().stopAll();
    if (id === 'install' && deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.finally(() => {
        deferredInstallPrompt = null;
        home();
      });
      return;
    }
    if (id === 'cards') location.hash = 'study';
    if (id === 'home') home();
    if (id === 'parent') parent();
    if (id === 'next') {
      n++;
      show();
    }
    if (id === 'start') start(group);
    if (id.startsWith('group')) start(+id.slice(5));
  };

  window.addEventListener('hashchange', switchView);
  if (window.__SPELL_APP__) switchView();
  else setTimeout(switchView, 0);
});
