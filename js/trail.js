// 课内路线。与旧的自由陪练隔离，用课本条目 ID 区分 orange 的两种含义。
window.createFoxTrail = function ({ root, day, frame, button, clip, audio, sentences, setScreen }) {
  const key = 'fox-trail-1';
  const units = window.SPELL_DECK_MANIFEST.units.slice(0, 6);
  const names = ['新朋友', '我的家', '动物森林', '小花园', '彩虹谷', '数字岛'];
  const icons = ['👋', '🏠', '🐼', '🌱', '🎨', '🎂'];
  const tasks = window.FOX_TRAIL.map((t, index) => ({
    ...t, index,
    words: t.words.map(w => {
      const entry = units[t.unit - 1].words.find(v => v.word === w.word);
      return { ...w, id: entry.id, path: entry.wordAudio.path, index, unit: t.unit };
    })
  }));
  const all = tasks.flatMap(t => t.words);
  const byId = new Map(all.map(w => [w.id, w]));
  let log = [], rounds = [], volatile = false;
  try {
    const d = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(d?.log)) log = d.log.filter(r => byId.has(r?.id));
    if (Array.isArray(d?.rounds)) rounds = d.rounds;
  } catch { volatile = true; }
  function save() {
    try { localStorage.setItem(key, JSON.stringify({ log, rounds })); }
    catch { volatile = true; }
  }
  const today = () => log.filter(r => r.day === day());
  const unique = list => [...new Set(list)];
  const shuffle = items => {
    const a = items.slice();
    for (let j = a.length - 1; j > 0; j--) {
      const i = Math.floor(Math.random() * (j + 1));
      [a[j], a[i]] = [a[i], a[j]];
    }
    return a;
  };
  const label = w => w.word === 'orange' ? `orange（${w.cn}）` : w.word;
  const list = records => unique(records.map(r => label(byId.get(r.id)))).join('、');
  // 每天只看每个词第一次听辨。跟着答案点对、重做与当天追加练都不延长间隔。
  function history() {
    const table = new Map();
    for (const r of log) {
      if (r.kind !== 'listen') continue;
      if (!table.has(r.id)) table.set(r.id, []);
      const days = table.get(r.id);
      if (days.at(-1)?.day !== r.day) days.push(r);
    }
    return table;
  }
  function due() {
    const pending = [];
    for (const [id, rows] of history()) {
      let streak = 0;
      for (let i = rows.length - 1; i >= 0 && !rows[i].help; i--) streak++;
      const last = rows.at(-1);
      const late = day() - last.day - [1, 1, 3, 7, 14][Math.min(4, streak)];
      if (late >= 0) pending.push({ id, late, help: last.help });
    }
    return pending.sort((a,b) => b.late - a.late || Number(b.help) - Number(a.help))
      .slice(0, 3).map(r => byId.get(r.id));
  }
  const primary = (action, text) => button(action, text, 'fox-primary-btn');
  const replay = () => button('trail-play', '🔊 再听一遍', 'fox-listen-btn');
  const picture = w => window.FOX_WORD_ART?.[w.word] || w.pic;
  const art = w => `<b class="trail-art" aria-hidden="true">${picture(w) || icons[w.unit-1]}</b>`;
  function pictureChoices(words, action) {
    const cards = words.map(w => {
      const pic = picture(w);
      return button('trail-'+action+'-'+all.indexOf(w),
        `${pic ? `<span aria-hidden="true">${pic}</span>` : ''}<b>${w.cn}</b>`, 'trail-option');
    });
    return `<div class="trail-options trail-pictures" data-count="${words.length}">${cards.join('')}</div>`;
  }
  function draw(html, config) {
    frame('', html + (volatile ? '<p>当前浏览器无法保存进度，退出后可能丢失。</p>' : ''), config);
  }
  function extraPractice() {
    const hard = unique(today().filter(r=>r.review && r.help).map(r=>r.id));
    return hard.length >= 2 ? hard.slice(0,3).map(id=>byId.get(id)) : [];
  }
  function scheduled() {
    const pending = due();
    return pending.length ? pending : extraPractice();
  }
  function home(install) {
    setScreen('home');
    const seen = history(), review = scheduled();
    const next = all.find(w => !seen.has(w.id));
    const task = tasks[(next || review[0] || all[0]).index];
    const done = rounds.includes(day());
    const heading = review.length ? '听一听，还记得吗？' : next ? task.title : '再玩一关吧';
    const tip = review.length ? `先听 ${review.length} 个学过的词。想不起来，小狐来帮忙。` :
      !next ? '六个单元都练过了！今天可以挑一关重玩。' :
      task.index === 0 ? '听口令，指眼睛、找耳朵、举手！' :
      `第 ${task.unit} 单元 · ${task.words.filter(w => !seen.has(w.id)).map(w => w.cn).join('、')}`;
    const preview = !review.length && next && task.words.every(w=>picture(w))
      ? `<div class="trail-preview" aria-hidden="true">${task.words.map(w=>`<span>${picture(w)}</span>`).join('')}</div>`
      : '';
    draw(`<div class="trail-home">
      <section class="trail-hero">
        <div class="trail-scene">${window.FOX_SCENE}</div>
        <div class="trail-intro"><span class="trail-badge">${done ? '今天完成啦，想停就停' : review.length ? '老朋友集合' : next ? '第 '+(task.index+1)+' 关 · '+names[task.unit-1] : '自由复习'}</span>
        <h1 tabindex="-1">${heading}</h1><p>${tip}</p>
        ${preview}
        ${primary('trail-start', done ? '再玩一小关　→' : '和小狐出发　→')}</div>
      </section>
      <div class="trail-shortcuts">
        ${button('trail-map','<span aria-hidden="true">🗺️</span> 选单元','trail-link')}
        ${button('free','<span aria-hidden="true">🎈</span> 自由玩','trail-link')}
      </div>
      ${install}
    </div>`, {tag:'小狐英语', showTabbar:true});
  }
  function showMap() {
    setScreen('map');
    const seen = history(), next = all.find(w => !seen.has(w.id));
    const map = names.map((name,i) => {
      const items = all.filter(w => w.unit === i + 1);
      const count = items.filter(w => seen.has(w.id)).length;
      return `<button class="trail-tile ${next?.unit === i+1 ? 'here' : ''}" data-do="trail-unit-${i+1}">
          <span class="trail-cover" aria-hidden="true">${window.FOX_MAP_ART?.[i] || icons[i]}</span>
          <div>U${i+1} · ${name}<small>练过 ${count} / ${items.length}</small></div></button>`;
    }).join('');
    draw(`<div class="trail-grid">${map}</div>`, {tag:'我的冒险地图'});
  }
  function selectUnit(unit) {
    setScreen('map');
    const seen = history();
    const contents = tasks.filter(t => t.unit === unit).map(t =>
      button('trail-task-'+t.index, `<b>${t.title}　${t.words.every(w => seen.has(w.id)) ? '✓ 练过' : ''}</b>
        <small>${t.words.map(w => w.cn).join(' · ')}</small>`, 'trail-level')).join('');
    draw(`<div class="trail-levels">${contents}</div>`,{tag:`第 ${unit} 单元 · ${names[unit-1]}`});
  }

  let queue, current, practiced, support, roundDay, canChoose, answered, plan, manual;
  const ask = (w, review = false) => ({ type:'listen', w, review });
  function start(index) {
    setScreen('trail');
    roundDay = day();
    practiced = new Set();
    support = new Set();
    manual = index !== undefined;
    const seen = history();
    const review = manual ? tasks[index].words.filter(w => seen.has(w.id)) : scheduled();
    const next = manual ? tasks[index] : tasks.find(t => t.words.some(w => !seen.has(w.id)));
    const fresh = next ? next.words.filter(w => !seen.has(w.id)) : [];
    // 没有到期词且全书都练过，轮流重玩一关。
    if (!fresh.length && !review.length) review.push(...tasks[rounds.length % tasks.length].words);
    plan = {fresh, review, added:false};
    queue = shuffle(review).map(w => ask(w,true));
    advance();
  }
  function addNew() {
    plan.added = true;
    const previous = today().filter(r => r.review && r.help);
    const hard = unique(previous.map(r => r.id)).length;
    const limit = hard >= 2 ? 0 : hard === 1 ? 1 : plan.review.length >= 3 ? 2 : 3;
    const fresh = plan.fresh.slice(0, manual ? 3 : limit);
    queue.push(...fresh.map(w => ({type:'meet',w})), ...shuffle(fresh).map(w => ask(w)));
  }
  function advance() {
    audio().stopAll();
    if (day() !== roundDay) return home('');
    if (!queue.length && !plan.added) addNew();
    if (!queue.length && !plan.read) {
      plan.read = true;
      const pool = [...practiced].filter(w => !support.has(w));
      if (pool.length) {
        const read = new Set(log.filter(r=>r.kind === 'read' && !r.help).map(r=>r.id));
        queue.push({type:'read', w:pool.find(w => !read.has(w.id)) || shuffle(pool)[0]});
      }
    }
    if (!queue.length) {
      if (!practiced.size) return home('');
      return talk();
    }
    current = queue.shift();
    const {w, type, review} = current;
    const config = {tag:review ? '老朋友集合' : tasks[w.index].title,
      progress: !plan.added ? 0.12 : type === 'meet' ? 0.3 : type === 'listen' ? 0.55 : 0.75};
    answered = false;
    canChoose = false;
    if (type === 'meet') {
      draw(`<section class="fox-card-stage trail-stage"><span class="fox-step-pill">听一听 · 做一做</span>
        ${art(w)}<h1 lang="en" tabindex="-1">${w.word}</h1><strong>${w.cn}</strong><p>${w.cue}</p>
        ${replay()}${primary('trail-next',queue[0]?.type === 'meet' ? '下一个　→' : '去找一找　→')}</section>`,config);
      sound(w.path);
      return;
    }
    const read = type === 'read';
    const peers = tasks[w.index].words.filter(x => x !== w && x.cn !== w.cn);
    const choices = shuffle([w, ...shuffle(peers).slice(0, (review || read || current.retry) ? 2 : 1)]);
    if (current.retry && choices.indexOf(w) === current.lastPosition) choices.push(choices.shift());
    current.position = choices.indexOf(w);
    draw(`<section class="fox-card-stage trail-stage">
      <span class="fox-step-pill">${read ? '看单词 · 找意思' : current.retry ? '换个位置，再来一次' : '听一听 · 找一找'}</span>
      <h1 tabindex="-1">${read ? w.word : '小狐说的是哪个？'}</h1>
      ${read ? '' : replay()}
      ${pictureChoices(choices,'pick')}
      <p id="trail-note" role="status">${read ? '试试自己认出来吧' : '听完，选一个'}</p>
      <div id="trail-action">${button('trail-help','小狐，帮帮我','fox-help-btn')}</div>
      </section>`,config);
    if (read) canChoose = true;
    else sound(w.path, true);
  }
  async function sound(path, unlock = false) {
    const a = audio(), token = a.acquirePreemptiveToken('trail');
    const note = root.querySelector('.sound-note');
    if (note) note.textContent = '';
    if (unlock) {
      canChoose = false;
      root.querySelector('.trail-options').inert = true;
    }
    try {
      const result = await a.playBeat({token,path});
      if (result.cancelled || !a.isTokenValid(token)) return;
      if (result.engine === 'silent-fallback') throw Error();
      if (unlock) {
        canChoose = true;
        root.querySelector('.trail-options').inert = false;
      }
    } catch {
      if (note && a.isTokenValid(token)) note.textContent = '没听到声音，请检查网络或音量，再点一次。';
    }
  }
  function answer(x) {
    if (answered || !canChoose && x) return;
    const {w,type,review,retry} = current;
    const help = x !== w;
    // 首次选择立即入账，求助后退出也能安排复习。
    if (!current.recorded) {
      log.push({id:w.id, day:day(), kind:type, help, review:!!review, retry:!!retry, picked:x?.id || null});
      current.recorded = true;
      save();
      practiced.add(w);
      if (help) {
        support.add(w);
        if (!retry) queue.push({type, w, retry:true, lastPosition:current.position});
      }
    }
    const note = root.querySelector('#trail-note');
    const target = root.querySelector(`[data-do="trail-pick-${all.indexOf(w)}"]`);
    if (help) {
      current.helped = true;
      target.classList.add('guided');
      root.querySelector('.trail-options').inert = false;
      note.textContent = `${w.word} 是“${w.cn}”，点亮起的那一格吧。`;
      canChoose = true;
      sound(w.path);
      return;
    }
    answered = true;
    target.classList.add('landed');
    note.textContent = current.helped ? `一起找到了！${w.word} · ${w.cn}` :
      retry ? `这次你自己找到了 ${w.word}！` : `找到了！${w.word} · ${w.cn}`;
    root.querySelector('#trail-action').innerHTML = primary('trail-next','继续　→');
    sound(w.path);
  }

  function talk() {
    current = null;
    draw(`<section class="fox-card-stage trail-stage">
      <span class="fox-step-pill fox-step-pill--green">最后一步 · 你来当小老师</span>
      <h1 tabindex="-1">挑一个，教教小狐</h1>
      <p>先试着说英文，再点卡片听示范。</p>
      ${pictureChoices([...practiced],'say')}
      <p id="trail-model" aria-live="polite">说一个词就可以，也可以只听。</p>
      ${primary('trail-finish','今天玩到这里　★')}</section>`,{tag:'开口试一试',progress:0.9});
  }
  function model(w) {
    for (const card of root.querySelectorAll('.trail-pictures button')) {
      card.setAttribute('aria-pressed', String(card.dataset.do === 'trail-say-'+all.indexOf(w)));
    }
    const line = sentences.find(s => s.w === w.word && s.w !== 'sun');
    const el = root.querySelector('#trail-model');
    el.innerHTML = line ? `<b lang="en">${line.en}</b><br>${line.line}` : `<b lang="en">${w.word}</b> · ${w.cn}`;
    sound(line ? clip(w.word) : w.path);
  }
  function finish() {
    audio().stopAll();
    rounds.push(day());
    save();
    const words = [...practiced];
    draw(`<section class="fox-card-stage trail-stage">
      <div class="trail-scene">${window.FOX_SCENE}</div>
      <h1 tabindex="-1">小狐到达终点啦！</h1>
      <p>今天这一关，练了 ${words.length} 个词。</p>
      <div class="trail-options">${words.map(w=>button('trail-hear-'+all.indexOf(w),w.word,'trail-option')).join('')}</div>
      <p>${support.size ? '下次我们再一起找找 '+[...support].map(w=>w.cn).join('、')+'。' : '点一下，还可以再听。'}</p>
      ${primary('home','收好小旗，回家　⚑')}</section>`, {tag:'本关完成',mood:'cheer',progress:1});
    sound(clip('done'));
  }
  function report() {
    const first = [...history().values()].map(rows=>rows.at(-1)).filter(r=>r.day === day());
    const later = first.filter(r=>r.review && log.some(old=>old.id===r.id && old.day<day() && old.kind==='listen'));
    const recall = later.filter(r=>!r.help);
    const help = first.filter(r=>r.help);
    const reading = today().filter(r=>r.kind==='read' && !r.retry);
    const retry = today().filter(r=>r.retry && !r.help && r.kind==='listen');
    const coming = scheduled();
    const progress = window.__SPELL_APP__?.progress;
    const uniqueBook = set => [...(set || [])].filter(id=>byId.has(id)).length;
    return `<section class="fox-info-card trail-report">
      <h2>今天的课本冒险</h2>
      <p>${first.length ? `听音选义，${first.length} 个词中有 ${first.length-help.length} 个首次独立选对。` : '今天还没做听辨题，先陪孩子玩一小关。'}</p>
      <p>${later.length ? `隔天复习首次独立选对 <strong>${recall.length} / ${later.length}</strong>　${list(recall)}` : '还没有今天的隔天复习结果。'}</p>
      ${help.length ? `<p>第一次需要帮忙　<strong>${list(help)}</strong></p>` : ''}
      ${retry.length ? `<p>当轮再试能自己选对　${list(retry)}</p>` : ''}
      ${reading.length ? `<p>看词选义　${reading.filter(r=>!r.help).length} / ${reading.length} 次独立选对</p>` : ''}
      ${coming.length ? `<p>下轮先听　${coming.map(label).join('、')}</p>` : ''}
      <p>今晚试试　${first.length ? `念一个 <strong>${byId.get((help[0] || first[0]).id).word}</strong>，让孩子用动作或中文告诉你意思。` : '说 eye、ear 或 hand，让孩子指一指。'}</p>
      <small>共练过 ${history().size} / ${all.length} 个课内词条。听辨只看每天第一次作答，重听不算提示。开口练习不录音、不打分。</small>
    </section>
    <section class="fox-info-card"><h2>课内拼写 · 累计</h2>
      <p>完成过 ${uniqueBook(progress?.solved)} 个词，其中补字母一次答对过 ${uniqueBook(progress?.missingFirstTry)} 个，拼全词一次答对过 ${uniqueBook(progress?.scrambleFirstTry)} 个。</p>
      <small>两种题型分别记录，旧版记录仅计入完成。</small>
    </section>`;
  }

  function handle(id) {
    if (id === 'trail-start') start();
    else if (id === 'trail-map') showMap();
    else if (id === 'trail-next') advance();
    else if (id === 'trail-play') sound(current.w.path, current.type==='listen' && !current.recorded);
    else if (id === 'trail-help') answer(null);
    else if (id === 'trail-finish') finish();
    else {
      const [,action,n] = id.split('-');
      if (action === 'unit') selectUnit(+n);
      if (action === 'task') start(+n);
      if (action === 'pick') answer(all[+n]);
      if (action === 'say') model(all[+n]);
      if (action === 'hear') sound(all[+n].path);
    }
  }
  return {home,handle,report,flags:()=>rounds.length};
};
