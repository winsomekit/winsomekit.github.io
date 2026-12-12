/* ============================================================
 *  music.js · 全局常驻播放器
 *  修复：宽度/文字截断、进入文章后音乐中断、循环与随机、
 *        多文件无法切换（索引管理）、ended 不自动续播
 *  关键：audio 元素与播放器 DOM 在 index.html 里，路由只换 #view，
 *        所以任何页面切换都不会重建播放器、不会停止播放。
 * ============================================================ */
(function(){
  const $ = s => document.querySelector(s);
  const audio = $('#audio');
  const list = (window.SITE?.playlist || []).filter(t => t && t.src);
  let idx = 0, repeat = 'all', shuffle = false, errTries = 0;
  let dragging = false;

  const el = {
    player:$('#music-player'), cover:$('#music-cover'), title:$('#music-title'),
    artist:$('#music-artist'), playlist:$('#playlist'), play:$('#music-play'),
    prev:$('#music-prev'), next:$('#music-next'), repeat:$('#music-repeat'),
    shuffleBtn:$('#music-shuffle'), progress:$('#music-progress'), vol:$('#music-volume'),
    volNum:$('#music-vol-num'), volIco:$('#music-vol-ico'),
    cur:$('#music-cur'), dur:$('#music-dur'), listBtn:$('#music-list-btn'), topBtn:$('#music-btn'),
    ballBtn:$('#music-ball-btn'), ball:$('#music-ball'),
    ballProgress:$('#ball-progress'), ballFace:$('#ball-face')
  };
  const BALL_C = 2 * Math.PI * 29;   // 球壳圆环周长，用于 stroke-dashoffset
  const REPEAT_ICON = { all:'🔁', one:'🔂', off:'🔁' };
  const REPEAT_TEXT = { all:'循环模式：列表循环（点一下切单曲）', one:'循环模式：单曲循环（点一下关闭循环）', off:'循环模式：不循环（点一下开启列表循环）' };
  const fmt = s => { s=Math.floor(s||0); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };

  function paintList(){
    if(!el.playlist) return;
    el.playlist.innerHTML = list.map((t,i)=>
      `<button class="pl-item ${i===idx?'on':''}" data-i="${i}" title="${esc(t.title)} — ${esc(t.artist||'')}">
         <span class="idx">${i===idx?'<span class="eq">♪</span>':String(i+1).padStart(2,'0')}</span>
         <span class="nm">${esc(t.title)}</span>
       </button>`).join('');
    el.playlist.querySelectorAll('.pl-item').forEach(b=>{
      b.addEventListener('click',()=>{ load(+b.dataset.i, true); });
    });
  }
  function esc(s){ return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

  function paintMeta(){
    const t = list[idx]; if(!t) return;
    // 完整曲名：不截断、不 ellipsis，长标题自动换行 + 原生 tooltip
    el.title.textContent = t.title;
    el.title.title = t.title + (t.artist ? ' — '+t.artist : '');
    el.artist.textContent = t.artist || 'Winsome Kitten 的播放列表';
    el.artist.title = el.artist.textContent;
    el.cover.style.background = `linear-gradient(135deg, ${t.color||'#ffb6d9'}, var(--accent2))`;
    el.cover.textContent = '🎵';
    paintList();
  }

  function load(i, auto){
    if(!list.length) return;
    idx = ((i % list.length) + list.length) % list.length;
    const t = list[idx];
    audio.src = t.src;                 // 只有这里换 src，页面切换绝不触碰
    audio.load();
    paintMeta();
    if(auto) play();
  }
  function play(){
    if(!audio.src) { load(0,false); }
    const p = audio.play();
    if(p && p.catch) p.catch(()=>{});   // 浏览器自动播放策略：等用户下一次点击
  }
  function pause(){ audio.pause(); }
  function toggle(){ audio.paused ? play() : pause(); }

  function step(dir, manual){
    if(!list.length) return;
    if(shuffle){
      if(list.length===1){ load(0,true); return; }
      let n; do { n = Math.floor(Math.random()*list.length); } while(n===idx);
      load(n, true); return;
    }
    const next = idx + dir;
    if(next >= list.length && !manual && repeat==='off'){ pause(); return; }
    load(next, true);
  }

  // 事件
  el.play?.addEventListener('click', toggle);
  el.prev?.addEventListener('click', ()=>{ if(audio.currentTime>3){ audio.currentTime=0; } else step(-1,true); });
  el.next?.addEventListener('click', ()=>step(1,true));
  el.repeat?.addEventListener('click', ()=>{
    repeat = repeat==='all' ? 'one' : repeat==='one' ? 'off' : 'all';
    el.repeat.textContent = REPEAT_ICON[repeat];
    el.repeat.title = REPEAT_TEXT[repeat];
    el.repeat.classList.toggle('on', repeat!=='off');
    el.repeat.classList.toggle('off', repeat==='off');
    toast('循环：' + ({all:'列表循环',one:'单曲循环',off:'不循环'}[repeat]));
  });
  el.shuffleBtn?.addEventListener('click', ()=>{
    shuffle = !shuffle;
    el.shuffleBtn.classList.toggle('on', shuffle);
    el.shuffleBtn.title = shuffle ? '随机播放：开' : '随机播放：关';
    toast(shuffle ? '随机播放 已开启 ✨' : '随机播放 已关闭');
  });
  function syncExpanded(){
    document.body.classList.toggle('music-expanded',
      !el.player.classList.contains('minimized') && !document.body.classList.contains('music-ball-mode'));
  }
  function paintVol(){
    const v = +el.vol.value;
    audio.volume = v/100;
    if(el.volNum) el.volNum.textContent = v + '%';
    if(el.volIco) el.volIco.textContent = v===0 ? '🔇' : v<35 ? '🔉' : '🔊';
    el.vol.title = '音量 ' + v + '%';
  }
  function paintBallProgress(){
    if(!el.ballProgress) return;
    const p = audio.duration ? Math.min(1, audio.currentTime/audio.duration) : 0;
    el.ballProgress.style.strokeDasharray = BALL_C.toFixed(1);
    el.ballProgress.style.strokeDashoffset = (BALL_C*(1-p)).toFixed(1);
  }
  function enterBall(){ document.body.classList.add('music-ball-mode'); syncExpanded(); }
  function leaveBall(expand){
    document.body.classList.remove('music-ball-mode');
    if(expand) el.player.classList.remove('minimized');
    syncExpanded();
  }
  el.listBtn?.addEventListener('click', ()=>{ el.player.classList.toggle('minimized'); syncExpanded(); });
  el.ballBtn?.addEventListener('click', enterBall);
  el.ball?.addEventListener('click', ()=>leaveBall(true));
  el.topBtn?.addEventListener('click', ()=>{
    if(document.body.classList.contains('music-ball-mode')) leaveBall(true);
    else { el.player.classList.remove('minimized'); syncExpanded(); }
  });
  el.vol?.addEventListener('input', paintVol);
  el.progress?.addEventListener('input', ()=>{ dragging=true; el.cur.textContent = fmt((+el.progress.value/1000)*(audio.duration||0)); });
  el.progress?.addEventListener('change', ()=>{
    if(audio.duration) audio.currentTime = (+el.progress.value/1000)*audio.duration;
    dragging=false;
  });

  audio.addEventListener('play', ()=>{
    el.play.textContent='❚❚'; el.cover.classList.add('spin');
    el.ball?.classList.add('playing');
    if(!document.body.classList.contains('music-ball-mode')){ el.player.classList.remove('minimized'); syncExpanded(); }
  });
  audio.addEventListener('pause', ()=>{
    el.play.textContent='▶'; el.cover.classList.remove('spin'); el.ball?.classList.remove('playing');
  });
  audio.addEventListener('timeupdate', ()=>{
    if(!dragging && audio.duration){ el.progress.value = Math.round(audio.currentTime/audio.duration*1000); el.cur.textContent=fmt(audio.currentTime); }
    paintBallProgress();
  });
  audio.addEventListener('loadedmetadata', ()=>{ el.dur.textContent = fmt(audio.duration); paintBallProgress(); });
  audio.addEventListener('ended', ()=>{
    if(repeat==='one'){ audio.currentTime=0; play(); }
    else step(1,false);
  });
  audio.addEventListener('error', ()=>{
    // 某个音频 404/损坏时自动跳到下一首，最多绕一圈，避免卡死
    if(++errTries <= list.length){ setTimeout(()=>step(1,true), 300); }
  });

  function toast(msg){
    let t = document.getElementById('wk-toast');
    if(!t){ t=document.createElement('div'); t.id='wk-toast'; t.className='wk-toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(t._tm); t._tm = setTimeout(()=>t.classList.remove('on'), 1800);
  }
  window.__toast = toast;

  window.Music = {
    init(){
      if(!list.length){ el.title.textContent='把 mp3 放进 assets/music/ 就能听啦'; return; }
      paintVol();
      paintBallProgress();
      el.repeat.textContent = REPEAT_ICON.all; el.repeat.title = REPEAT_TEXT.all; el.repeat.classList.add('on');
      paintMeta();
      load(0,false);
      el.player.classList.add('minimized'); syncExpanded();   // 初始收起，点顶栏音符展开
    },
    play, pause, step, get state(){ return {idx,repeat,shuffle,paused:audio.paused}; }
  };
})();
