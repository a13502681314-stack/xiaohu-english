// 课内陪练只在本机保存选图记录。跟读由孩子自己决定，不录音。
window.addEventListener('DOMContentLoaded', () => {
  const root = document.querySelector('#coach');
  const key = 'fox-english-1';
  const groups = ['草地上的朋友','池塘边的客人','野餐篮里有什么','跟我动一动','森林探险','花园里的阳光','长脖子和长鼻子','小溪边的散步'];
  const keys = 'cat dog rabbit bird fish panda apple banana cake eye ear hand tiger lion monkey tree flower sun elephant fox giraffe duck bear butterfly'.split(' ');
  const icons = Array.from('🐱🐶🐰🐦🐟🐼🍎🍌🍰👁👂✋🐯🦁🐵🌳🌷☀🐘🦊🦒🦆🐻🦋');
  const zh = '小猫 小狗 兔子 小鸟 小鱼 熊猫 苹果 香蕉 蛋糕 眼睛 耳朵 手 老虎 狮子 猴子 树 花 太阳 大象 狐狸 长颈鹿 鸭子 熊 蝴蝶'.split(' ');
  const words = window.SPELL_DECK_MANIFEST.units.flatMap(u=>u.words);
  const deck = keys.map((w,i)=>{
    const body = i>=9 && i<12;
    const unit = '只只只只条只个根块   只只只棵朵个头只只只只只'[i];
    return {w, icon:icons[i], cn:zh[i], audio:words.find(v=>v.word===w).wordAudio.path,
      en: body ? 'Touch your '+w+'.' : 'I see '+(['apple','elephant'].includes(w)?'an ':'a ')+w+'.',
      line:body ? '摸摸你的'+zh[i]+'。' : i===17?'我看见太阳了。':'我看见一'+unit+zh[i]+'。'};
  });
  const audio = ()=>window.__SPELL_APP__.audio;
  const day = ()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000};
  let data={history:[],lessons:[]}, volatile=false;
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if(Array.isArray(saved?.history)&&Array.isArray(saved.lessons)) data=saved;
  } catch {volatile=true}
  function save(){
    try {localStorage.setItem(key, JSON.stringify(data))} catch {volatile=true}
  }
  const stats = i=>data.history.filter(r=>r.i===i);
  function due(){
    return deck.map((_,i)=>{
      const list=stats(i), last=list.at(-1);
      if(!last || last.day>=day())return null;
      const streak=new Set();
      for(const r of list.reverse()){if(r.help)break;streak.add(r.day)}
      const wait=last.help?1:[1,1,3,7][Math.min(3,streak.size)];
      return {i,late:day()-last.day-wait,help:last.help};
    }).filter(r=>r && r.late>=0).sort((a,b)=>Number(b.help)-Number(a.help)||b.late-a.late).map(r=>r.i);
  }
  const button=(id,label,cls='')=>`<button type="button" class="${cls}" data-do="${id}">${label}</button>`;
  const playBtn=()=>button('play','▶　再听一遍','listen');
  const picture=i=>`<span class="pic" role="img" aria-label="${zh[i]}">${icons[i]}</span>`;
  const clip=k=>'assets/audio/coach/'+k+'.mp3';
  let group=0, steps=[], n=0, helped=false, misses=[], options=[], ready=false;
  let screen='home', roundStart=0;
  async function play(list){
    const a=audio(), token=a.acquirePreemptiveToken('coach');
    
    const notice=root.querySelector('.sound-note');
    try{
      for(const path of list){
        if(!a.isTokenValid(token))return;
        const res=await a.playBeat({path,token});
        if(res.cancelled)return;
      }
    } catch {if(notice)notice.textContent='声音没能播放，请点「再听一遍」或检查设备音量。'}
  }
  function frame(title,html,tag='小狐英语'){
    root.innerHTML=`<div class="fox-wrap"><nav><b>🦊　${tag}</b>${screen==='home'?button('parent','家长看这里'):button('home','回到首页')}</nav>
      <div class="fox-panel"><h1 tabindex="-1">${title}</h1>${html}<small class="sound-note" role="status"></small></div>
      ${volatile?'<p>浏览器无法保存记录，本次练习仍可继续。</p>':''}</div>`;
    root.querySelector('h1').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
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
  function home(){
    screen='home';
    const last=data.lessons.at(-1);
    group=last?(last.group+1)%groups.length:0;
    const done=last?.day===day();
    const count=due().length;
    frame(done?'今天已经玩过啦！':'嗨，我是小狐！',`
      <p>${done?'可以收工了，也可以再去逛逛。':'陪我找三张图吧。只听也可以哦。'}</p>
      <div class="meadow"><div class="sun"></div><div class="friends">${[0,1,2].map(j=>picture(group*3+j)).join('')}</div></div>
      <h2>${groups[group]}</h2>
      <p>${count?'先认一认以前听过的词':'听一听　·　找一找　·　说一句'}</p>
      ${button('start',done?'再玩一小轮　→':'和小狐一起玩　→','primary')}
      <div class="links">${button('pick','自己选一课')}${button('cards','课本点读 / 拼写')}${deferredInstallPrompt?button('install','📲 添加到桌面'):''}
      ${(!isLocalLan||window.SPELL_OFFLINE_AUDIO)?'':'<a href="/qr">手机扫码</a>'}</div>`);
  }
  function start(g){
    group=g; roundStart=data.history.length;
    const ids=[0,1,2].map(j=>g*3+j);
    const review=due().filter(i=>!ids.includes(i)).slice(0,2);
    steps=review.map(i=>({i,type:'review'}));
    for(const i of ids)steps.push({i,type:'meet'});
    const order=ids.slice();
    for(let j=2;j>0;j--){const k=Math.floor(Math.random()*(j+1));[order[j],order[k]]=[order[k],order[j]]}
    for(const i of order)steps.push({i,type:'find'});
    steps.push({i:ids[0],type:'say'});
    n=0;show();
  }
  function show(){
    screen='lesson';helped=false;misses=[];ready=false;
    if(n>=steps.length)return finish();
    const {i,type}=steps[n], item=deck[i];
    const tag=groups[group]+'　'+(n+1)+' / '+steps.length;
    if(type==='meet'){
      frame('听听这个词',`<div class="big">${picture(i)}</div><strong lang="en">${item.w}</strong><p>${item.cn}　·　想说就跟我说一遍</p>
        ${playBtn()}${button('next',steps[n+1].type==='find'?'去找一找　→':'下一个　→','primary')}`,tag);
      play([...(steps[n-1]?.type!=='meet'?[clip('intro')]:[]),item.audio]);
    }else if(type==='say'){
      frame('想试试说一句吗？',`<div class="big">${picture(i)}</div><strong lang="en">${item.en}</strong><p>${item.line}</p>
        ${playBtn()}${button('next','今天玩到这儿','primary')}`,tag);
      play([clip('say'),clip(item.w)]);
    }else{
      const other=i-i%3+(i%3+1+Math.floor(Math.random()*2))%3;
      options=Math.random()<.5?[other,i]:[i,other];
      frame(type==='review'?'还记得它吗？':'你听到的是哪个？',`
        ${playBtn()}<div class="choices">${options.map(j=>button('choose'+j,picture(j),'choice')).join('')}</div>
        <p id="clue" role="status">听完，点一下图片。</p><div id="action">${button('help','小狐，帮帮我')}</div>`,tag);
      const prompt=steps[n-1]?.type!==type;
      const panel=root.querySelector('.choices');
      const ask=async()=>{
        ready=false; panel.inert=true;
        const a=audio(), token=a.acquirePreemptiveToken('question');
        try{
          if(prompt)await a.playBeat({token,path:clip('find')});
          if(!a.isTokenValid(token))return;
          await a.playBeat({token,path:item.audio,onVisualSync:()=>{ready=true;panel.inert=false}});
        }catch{}
        if(!ready && a.isTokenValid(token))root.querySelector('#clue').textContent='声音没出来，点一下再听。';
      };
      ask();
    }
  }
  function choose(j){
    const {i,type}=steps[n];
    if(j!==null&&!ready)return;
    const x=deck[i], target=root.querySelector('[data-do="choose'+i+'"]');
    if(!target||target.disabled)return;
    if(j!==i){
      helped=true;
      if(j!==null)misses.push(j);
      target.classList.add('hint');
      root.querySelector('#clue').textContent=(j===null?'':'你找到了'+zh[j]+'。')+'跟着星星找'+x.cn+'吧！';
      ready=true;root.querySelector('.choices').inert=false;
      play([x.audio,clip('help'),x.audio]);return;
    }
    data.history.push({i,day:day(),time:Date.now(),type,help:helped,misses});save();
    root.querySelectorAll('.choice').forEach(el=>el.disabled=true);
    target.classList.add('found');
    root.querySelector('#clue').textContent='找到啦！ '+x.w+' · '+x.cn;
    root.querySelector('#action').innerHTML=button('next','继续　→','primary');
    play([x.audio,clip('try')]);
  }
  function finish(){
    screen='finish';
    data.lessons.push({group,day:day()});save();
    const ids=data.history.slice(roundStart).map(r=>r.i);
    frame('谢谢你陪我玩！',`<p>今天你找到了这些朋友。点一下还能听哦。</p>
      <div class="collection">${ids.map(i=>button('hear'+i,picture(i)+deck[i].w)).join('')}</div>
      <p>下次见面，我们再找一找。</p>${button('home','今天就到这里　★','primary')}`);
    play([clip('done')]);
  }
  function parent(){
    screen='parent';
    const today=data.history.filter(r=>r.day===day());
    const needs=deck.filter((_,i)=>stats(i).at(-1)?.help);
    const list=due();
    frame('陪孩子听一听',`<div class="report"><p>今天完成 ${data.lessons.filter(l=>l.day===day()).length} 轮。听音选图中，首次选对 ${today.filter(r=>!r.help).length} 次，提示后找到 ${today.filter(r=>r.help).length} 次。</p>
      <h2>下次怎么陪</h2><p>${needs.length?'最近靠提示找到的词有 '+needs.map(v=>v.w).join('、')+'。先一起听，隔天再试。':'让孩子挑一张喜欢的图。你说英文，请他指一指，接着交换角色。'}</p>
      <p>${list.length?'下轮优先复习 '+list.slice(0,2).map(i=>keys[i]).join('、')+'。':'今天没有到期的复习词。'} 想停时就停，即使只听了一个词也可以。</p>
      <h2>最近的选图记录</h2>${data.history.slice(-15).reverse().map(r=>`<div class="entry">${new Date(r.time).toLocaleDateString()} · ${r.type==='review'?'复习':'新练'} · ${keys[r.i]}　${r.help?'有提示':'首次选对'}${r.misses.length?'（先选了 '+keys[r.misses[0]]+'）':''}</div>`).join('')||'<p>还没有完成选图。</p>'}
      <p>只记录本浏览器的选图操作。重听不算提示，无法判断家长是否帮忙。选对图片不代表会说或会拼。跟读不录音、不打分。</p></div>${button('home','返回','primary')}`);
  }
  function switchView(){
    const cards=location.hash==='#cards';
    document.body.classList.toggle('with-coach',!cards);
    root.hidden=cards;
    if(cards){window.__SPELL_APP__?.audio.stopAll();window.scrollTo(0,0)}
    else{document.querySelector('#btn-stop-all').click();home()}
  }
  root.onclick=e=>{
    const id=e.target.closest('button')?.dataset.do;
    if(!id)return;
    if(id==='play'){
      const panel=root.querySelector('.choices');
      if(panel&&!ready){
        panel.inert=false;ready=true;
      }
      play([steps[n].type==='say'?clip(keys[steps[n].i]):deck[steps[n].i].audio]);return;
    }
    if(id==='help')return choose(null);
    if(id.startsWith('choose'))return choose(+id.slice(6));
    if(id.startsWith('hear'))return play([deck[+id.slice(4)].audio]);
    audio().stopAll();
    if(id==='install'&&deferredInstallPrompt){
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.finally(()=>{deferredInstallPrompt=null;home()});
      return;
    }
    if(id==='cards')location.hash='cards';
    if(id==='home')home();
    if(id==='parent')parent();
    if(id==='next'){n++;show()}
    if(id==='start')start(group);
    if(id.startsWith('group'))start(+id.slice(5));
    if(id==='pick'){
      screen='pick';
      frame('想去哪儿玩？','<div class="places">'+groups.map((g,i)=>button('group'+i,icons[i*3]+'　'+g)).join('')+'</div>');
    }
  };
  document.querySelector('#go-coach').onclick=()=>location.hash='coach';
  window.addEventListener('hashchange',switchView);
  switchView();
});

