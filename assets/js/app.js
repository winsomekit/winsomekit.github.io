/* ============================================================
 *  app.js · SPA 路由 / 索引 / 搜索 / 主题 / 一言 / 评论 / 统计
 *  采用 hash 路由：切换页面只替换 #view，播放器与看板娘常驻不重载
 * ============================================================ */
(function(){
  const S = window.SITE;
  const $ = s => document.querySelector(s);
  const view = $('#view');
  const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const toast = m => window.__toast && window.__toast(m);
  const state = { posts:[], token:0, ready:false };
  const THEMES = ['acrylic','glass','material'];
  const THEME_NAME = { acrylic:'亚克力磨砂', glass:'iOS 液态玻璃', material:'Material Design 3' };
  const MODES = ['auto','light','dark'];
  const MODE_NAME = { auto:'跟随系统', light:'白天', dark:'深色' };

  /* ---------- 工具 ---------- */
  function isDark(){
    const m = document.documentElement.dataset.mode;
    return m==='dark' || (m==='auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  }
  function fmtDate(d){ return d ? String(d).slice(0,10) : '未标注日期'; }
  function escAttr(s){ return esc(s); }
  function firstPara(body){
    const p = body.split(/\n\s*\n/).find(x=>x.trim() && !/^(#|```|>|!\[|-{3,})/.test(x.trim()));
    return (p||'').replace(/[*_`\[\]()#>-]/g,'').trim().slice(0,110);
  }
  function plainOf(body){
    return body.replace(/```[\s\S]*?```/g,' ').replace(/`[^`]*`/g,' ')
      .replace(/!\[[^\]]*\]\([^)]*\)/g,' ').replace(/\[([^\]]*)\]\([^)]*\)/g,'$1')
      .replace(/<[^>]+>/g,' ').replace(/[#*_>|~$\\]/g,' ').replace(/\s+/g,' ').trim().slice(0,6000);
  }
  function parseFM(raw){
    raw = raw.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
    const meta = {}; let body = raw;
    if(raw.startsWith('---')){
      const end = raw.indexOf('\n---',3);
      if(end>-1){
        const lines = raw.slice(3,end).split('\n');
        body = raw.slice(end+4).replace(/^\n+/,'');
        let lastKey='';
        lines.forEach(line=>{
          const li = line.match(/^\s*-\s+(.+)$/);
          if(li && lastKey){ (meta[lastKey] = meta[lastKey]||[]).push(li[1].trim().replace(/^["']|["']$/g,'')); return; }
          const m = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
          if(!m) return;
          lastKey = m[1];
          let v = m[2].trim().replace(/^["']|["']$/g,'');
          if(v.startsWith('[') && v.endsWith(']'))
            meta[m[1]] = v.slice(1,-1).split(',').map(s=>s.trim().replace(/^["']|["']$/g,'')).filter(Boolean);
          else if(v!=='') meta[m[1]] = v;
          else meta[m[1]] = [];
        });
      }
    }
    return { meta, body };
  }
  function fromMarkdown(meta, body, file, slug){
    return {
      slug, file,
      title: meta.title || slug,
      date: fmtDate(meta.date),
      tags: Array.isArray(meta.tags) ? meta.tags : (meta.tags ? String(meta.tags).split(/[,，]/).map(s=>s.trim()) : []),
      excerpt: meta.excerpt || meta.description || firstPara(body),
      cover: meta.cover || '',
      words: (body.match(/[\u4e00-\u9fa5]|[A-Za-z0-9]+/g)||[]).length,
      plain: plainOf(body)
    };
  }
  function sorted(){ return state.posts.slice().sort((a,b)=> (b.date||'').localeCompare(a.date||'')); }

  /* ---------- 索引：本地 index.json + GitHub API 兜底 ---------- */
  async function loadIndex(){
    let posts = [];
    try{
      const r = await fetch('blogs/index.json?t='+Date.now(), {cache:'no-store'});
      if(r.ok){ const j = await r.json(); posts = Array.isArray(j.posts) ? j.posts : []; }
    }catch(e){}
    try{
      if(S.githubFallback && S.repo){
        const r = await fetch('https://api.github.com/repos/'+S.repo+'/contents/blogs',
          {headers:{Accept:'application/vnd.github+json'}, cache:'no-store'});
        if(r.ok){
          const files = (await r.json()).filter(f=>/\.md$/i.test(f.name));
          const known = new Set(posts.map(p=>p.file.split('/').pop()));
          for(const f of files){
            if(known.has(f.name)) continue;
            try{
              const rr = await fetch(f.download_url || ('blogs/'+f.name), {cache:'no-store'});
              if(!rr.ok) continue;
              const {meta,body} = parseFM(await rr.text());
              posts.push(fromMarkdown(meta, body, 'blogs/'+f.name, f.name.replace(/\.md$/i,'')));
            }catch(e){}
          }
        }
      }
    }catch(e){ /* API 限流/离线时静默 */ }
    state.posts = posts.map(p=>({...p, date:fmtDate(p.date)})).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    state.ready = true;
    paintSideStat();
  }

  /* ---------- Markdown + TeX ---------- */
  function renderMath(md){
    const store=[]; const tok = i => '\uE000M'+i+'\uE000';
    md = md.replace(/\$\$([\s\S]+?)\$\$/g,(m,g)=>{ store.push({tex:g.trim(),display:true}); return '\n\n'+tok(store.length-1)+'\n\n'; });
    md = md.replace(/(?<!\\)\$([^\n$]+?)(?<!\\)\$/g,(m,g)=>{
      if(/^\s|\s$/.test(g)) return m;
      store.push({tex:g,display:false}); return tok(store.length-1);
    });
    let html = window.marked ? marked.parse(md,{gfm:true,breaks:false}) : '<p>'+esc(md).replace(/\n/g,'<br>')+'</p>';
    html = html.replace(/\uE000M(\d+)\uE000/g,(m,i)=>{
      const o = store[+i]; if(!o) return '';
      if(!window.katex) return '<span class="math-error">'+esc(o.tex)+'</span>';
      try{ return katex.renderToString(o.tex,{displayMode:o.display,throwOnError:false,strict:false}); }
      catch(e){ return '<span class="math-error">'+esc(o.tex)+'</span>'; }
    });
    html = html.replace(/<p>\s*(<span class="katex-display">[\s\S]*?<\/span>)\s*<\/p>/g,'$1');
    return html;
  }
  function withToc(html){
    const toc=[];
    html = html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g,(m,lv,inner)=>{
      const id='h-'+toc.length;
      toc.push({lv:+lv,text:inner.replace(/<[^>]+>/g,'').trim(),id});
      return '<h'+lv+' id="'+id+'">'+inner+'</h'+lv+'>';
    });
    return {html,toc};
  }
  function highlight(){
    if(!window.hljs) return;
    view.querySelectorAll('pre code').forEach(c=>{ try{ hljs.highlightElement(c); }catch(e){} });
  }

  /* ---------- 组件片段 ---------- */
  function statBlock(){
    const ps = state.posts, tags = new Set(ps.flatMap(p=>p.tags||[]));
    const words = ps.reduce((s,p)=>s+(p.words||0),0);
    const days = Math.max(1, Math.ceil((Date.now()-new Date(S.since).getTime())/86400000));
    const last = ps.reduce((a,p)=> p.date>a?p.date:a, '');
    return `<div class="sec-title">📊 统计区 <small>数据来自 blogs/index.json</small></div>
    <div class="stat-grid">
      <div class="stat-item panel"><b>${ps.length}</b><span>篇文章</span></div>
      <div class="stat-item panel"><b>${words.toLocaleString()}</b><span>累计字数</span></div>
      <div class="stat-item panel"><b>${tags.size}</b><span>个标签</span></div>
      <div class="stat-item panel"><b>${days}</b><span>建站天数</span></div>
      <div class="stat-item panel"><b style="font-size:15px">${last||'—'}</b><span>最近更新</span></div>
    </div>`;
  }
  function quoteCard(){
    return `<div class="quote-card panel">
      <div class="q" data-quote>“把喜欢的东西，认真地放进玻璃罐里收好。”</div>
      <div class="from" data-quote-from>— 一言加载中</div>
      <div class="quote-btns"><button class="chip" id="quote-btn">🔄 换一句</button><span class="chip">hitokoto / 一言</span></div>
    </div>`;
  }
  function card(p){
    return `<a class="card panel" href="#/blog/${encodeURIComponent(p.slug)}">
      <div class="card-date">${esc(fmtDate(p.date))} · ${(p.words||0)} 字 · 约 ${Math.max(1,Math.ceil((p.words||0)/400))} 分钟</div>
      <h3>${esc(p.title)}</h3><p>${esc(p.excerpt||'')}</p>
      <div class="tagline">${(p.tags||[]).slice(0,4).map(t=>`<span class="tag"># ${esc(t)}</span>`).join('')}</div>
      <span class="read">阅读全文 →</span></a>`;
  }

  /* ---------- 页面 ---------- */
  function pageHome(){
    const ps = sorted();
    view.innerHTML = `
      <section class="hero panel"><div class="deco">✧</div>
        <h1>你好，我是 <span class="sparkle">${esc(S.name)}</span> ✦</h1>
        <p>${esc(S.tagline)}</p>
        <div class="badges"><span>🫧 亚克力 / 液态玻璃 / Material 3</span><span>🌗 明暗自适应</span><span>🔍 全文搜索</span><span>∑ TeX 支持</span><span>🎆 点击有烟花</span></div>
      </section>
      ${quoteCard()}
      <div class="sec-title">🆕 最近更新 <small><a href="#/index">查看全部 →</a></small></div>
      <div class="grid">${ps.length ? ps.slice(0,6).map(card).join('') : '<div class="empty">还没有文章，往 blogs/ 里丢一个 .md 就好啦 🐾</div>'}</div>
      ${statBlock()}`;
    bindQuote();
  }
  function pageIndex(){
    const ps = sorted(); const groups = {};
    ps.forEach(p=>{ const y=(p.date||'未标注').slice(0,4); (groups[y]=groups[y]||[]).push(p); });
    view.innerHTML = `<div class="sec-title">📚 文章索引 <small>共 ${ps.length} 篇 · 每篇一个 .md 文件</small></div>` +
      (ps.length ? Object.keys(groups).sort((a,b)=>b.localeCompare(a)).map(y=>
        `<div class="index-group"><h3>${esc(y)} <span style="font-size:11px;color:var(--faint)">${groups[y].length} 篇</span></h3>
         <div class="index-list">${groups[y].map(p=>
          `<a class="index-item panel" href="#/blog/${encodeURIComponent(p.slug)}">
            <time>${esc(fmtDate(p.date))}</time><span class="t">${esc(p.title)}</span>
            <span class="tg">${(p.tags||[]).map(t=>'#'+esc(t)).join(' ')}</span></a>`).join('')}</div></div>`).join('')
        : '<div class="empty">索引还是空的～</div>');
  }
  function pageTags(){
    const m = {}; sorted().forEach(p=>(p.tags||[]).forEach(t=>(m[t]=m[t]||[]).push(p)));
    const keys = Object.keys(m).sort((a,b)=>m[b].length-m[a].length);
    view.innerHTML = `<div class="sec-title">🏷️ 标签 <small>${keys.length} 个</small></div>
      <div class="cloud panel">${keys.length?keys.map(t=>`<a class="tag" href="#/search?q=${encodeURIComponent(t)}"># ${esc(t)} <span style="opacity:.7">${m[t].length}</span></a>`).join(''):'<div class="empty">暂无标签</div>'}</div>` +
      keys.map(t=>`<div class="index-group"><h3># ${esc(t)}</h3><div class="index-list">${m[t].map(p=>
        `<a class="index-item panel" href="#/blog/${encodeURIComponent(p.slug)}"><time>${esc(fmtDate(p.date))}</time><span class="t">${esc(p.title)}</span></a>`).join('')}</div></div>`).join('');
  }
  function pageStats(){
    const ps = sorted();
    const byM={}, byT={};
    ps.forEach(p=>{ const k=(p.date||'未知').slice(0,7); byM[k]=(byM[k]||0)+1; (p.tags||[]).forEach(t=>byT[t]=(byT[t]||0)+1); });
    const bars=(o,limit)=>{
      const e=Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,limit||12), max=Math.max(1,...e.map(x=>x[1]));
      return e.length?e.map(([k,v])=>`<div class="bar-row"><span class="lbl" title="${escAttr(k)}">${esc(k)}</span>
        <span class="track"><span class="fill" style="width:${v/max*100}%"></span></span><span class="num">${v}</span></div>`).join(''):'<div class="empty">暂无数据</div>';
    };
    view.innerHTML = `<div class="sec-title">📊 统计区</div>${statBlock()}
      <div class="panel-block panel"><h2>🗓️ 发文月份</h2>${bars(byM,14)}</div>
      <div class="panel-block panel"><h2>🏷️ 标签分布</h2>${bars(byT,14)}</div>
      <div class="panel-block panel"><h2>📖 全部文章字数</h2>${bars(Object.fromEntries(ps.map(p=>[p.title,p.words||0])),12)}</div>`;
  }
  function pageAbout(){
    view.innerHTML = `<div class="sec-title">🐾 关于小猫</div>
      <div class="panel-block panel"><h2>${esc(S.name)} <span class="sparkle">✦</span></h2>
      <p style="font-size:14px;line-height:2;color:var(--soft)">${esc(S.tagline)}<br>
      GitHub：<a href="https://github.com/${esc(S.owner)}" target="_blank" rel="noopener">@${esc(S.owner)}</a> ·
      站点：<a href="https://${esc(S.owner)}.github.io">${esc(S.owner)}.github.io</a></p>
      <p style="font-size:13px;line-height:2;color:var(--soft)">这里的东西：三套可切换的材质主题、跟随系统的明暗、全文搜索与索引、每篇独立的 Markdown 文件、
      GitHub Discussions 评论、一言、常驻音乐播放器、点击烟花、TeX 公式，以及右下角的 Live2D shizuku。</p></div>${quoteCard()}${statBlock()}`;
    bindQuote();
  }
  function pageSearch(q){
    const res = doSearch(q);
    view.innerHTML = `<div class="sec-title">🔍 搜索「${esc(q||'')}」 <small>${res.length} 条结果</small></div>
      <div class="index-list">${res.length?res.map(r=>
        `<a class="index-item panel" href="#/blog/${encodeURIComponent(r.p.slug)}" style="display:block;padding:14px 18px">
          <div style="font-weight:700;font-size:15px">${hl(r.p.title,q)}</div>
          <time>${esc(fmtDate(r.p.date))} · ${r.score} 分</time>
          <p style="margin:6px 0 0;font-size:12px;color:var(--soft);line-height:1.7">${hl(r.snippet,q)}</p></a>`).join('')
        : '<div class="empty">没有找到～换个关键词试试 ✨</div>'}</div>`;
  }
  function hl(s,q){
    let out = esc(s||'');
    (q||'').toLowerCase().split(/\s+/).filter(Boolean).forEach(t=>{
      const re = new RegExp('('+t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','ig');
      out = out.replace(re,'<mark>$1</mark>');
    });
    return out;
  }
  function doSearch(q){
    const terms=(q||'').toLowerCase().split(/\s+/).filter(Boolean);
    if(!terms.length) return [];
    return sorted().map(p=>{
      const title=(p.title||'').toLowerCase(), tags=(p.tags||[]).join(' ').toLowerCase(),
            ex=(p.excerpt||'').toLowerCase(), body=(p.plain||'').toLowerCase();
      let score=0;
      for(const t of terms){
        const hit = title.includes(t)?5 : tags.includes(t)?4 : ex.includes(t)?2 : body.includes(t)?1 : 0;
        if(!hit) return null;
        score+=hit;
      }
      const at=(p.plain||p.excerpt||'').toLowerCase().indexOf(terms[0]);
      const snippet = at>=0 ? ('…'+(p.plain||p.excerpt||'').slice(Math.max(0,at-30),at+90)+'…') : (p.excerpt||'');
      return {p,score,snippet};
    }).filter(Boolean).sort((a,b)=>b.score-a.score || (b.p.date||'').localeCompare(a.p.date||''));
  }

  /* ---------- 文章页 ---------- */
  async function renderPost(slug){
    const token = ++state.token;
    const p = state.posts.find(x=>x.slug===slug);
    if(!p){ view.innerHTML='<div class="empty">这篇文章不见了… <a href="#/index">回索引</a></div>'; return; }
    view.innerHTML = '<div class="empty">🫧 正在把文章从玻璃罐里取出来…</div>';
    let raw;
    try{
      const r = await fetch(p.file+'?t='+Date.now(), {cache:'no-store'});
      if(!r.ok) throw new Error('404');
      raw = await r.text();
    }catch(e){ view.innerHTML='<div class="empty">读取失败，检查 '+esc(p.file)+' 是否存在。</div>'; return; }
    if(token!==state.token) return;
    const {meta,body} = parseFM(raw);
    const out = withToc(renderMath(body));
    const ps = sorted(), i = ps.findIndex(x=>x.slug===slug), prev=ps[i-1], next=ps[i+1];
    document.title = (meta.title||p.title)+' · '+S.name;
    view.innerHTML = `
      <div class="post-head panel"><div class="post-meta"><a href="#/index">← 返回索引</a></div>
        <h1>${esc(meta.title||p.title)}</h1>
        <div class="post-meta"><span>📅 ${esc(fmtDate(meta.date||p.date))}</span><span>📝 ${(p.words||0)} 字</span>
          ${(p.tags||[]).map(t=>`<a class="tag" href="#/search?q=${encodeURIComponent(t)}"># ${esc(t)}</a>`).join('')}</div></div>
      ${out.toc.length?`<div class="toc panel"><b>🧭 目录</b>${out.toc.map(t=>`<a class="${t.lv===3?'lv3':''}" href="#${t.id}">${esc(t.text)}</a>`).join('')}</div>`:''}
      <article class="post-body panel">${out.html}</article>
      <div class="post-nav">${prev?`<a class="panel" href="#/blog/${encodeURIComponent(prev.slug)}"><small>← 上一篇</small>${esc(prev.title)}</a>`:''}
        ${next?`<a class="panel" href="#/blog/${encodeURIComponent(next.slug)}"><small>下一篇 →</small>${esc(next.title)}</a>`:''}</div>
      <div class="comments panel"><div class="sec-title" style="margin:0 0 12px">💬 评论区</div><div id="giscus-mount"></div></div>`;
    highlight();
    mountGiscus('blog:'+p.slug);
    // 目录平滑滚动（hash 路由下用 JS，避免改变路由）
    view.querySelectorAll('.toc a').forEach(a=>a.addEventListener('click',e=>{
      e.preventDefault(); const t=document.getElementById(a.getAttribute('href').slice(1));
      if(t) t.scrollIntoView({behavior:'smooth',block:'start'});
    }));
  }

  /* ---------- Giscus ---------- */
  function giscusTheme(){ return isDark() ? 'dark_dimmed' : 'light'; }
  function mountGiscus(term){
    const mount=$('#giscus-mount'); if(!mount) return;
    const g=S.giscus||{};
    if(!g.repoId || !g.categoryId){
      mount.innerHTML=`<div class="giscus-note">🐾 评论区还差一步：到 <a href="https://giscus.app/zh-CN" target="_blank" rel="noopener">giscus.app</a>
        填仓库 <b>${esc(g.repo)}</b>，把生成的 <code>repoId</code> / <code>categoryId</code> 写进 <code>assets/js/config.js</code> 即可开放自由评论（评论存放在 GitHub Discussions）。</div>`;
      return;
    }
    const s=document.createElement('script');
    s.src='https://giscus.app/client.js'; s.async=true; s.crossOrigin='anonymous';
    const a={ 'data-repo':g.repo,'data-repo-id':g.repoId,'data-category':g.category,'data-category-id':g.categoryId,
      'data-mapping':'specific','data-term':term,'data-strict':'0','data-reactions-enabled':'1',
      'data-emit-metadata':'0','data-input-position':'top','data-theme':giscusTheme(),
      'data-lang':g.lang||'zh-CN','data-loading':'lazy' };
    Object.entries(a).forEach(([k,v])=>s.setAttribute(k,v));
    mount.replaceChildren(s);
  }
  function pushGiscusTheme(){
    const f=document.querySelector('.giscus-frame');
    if(f&&f.contentWindow) try{ f.contentWindow.postMessage({giscus:{setConfig:{theme:giscusTheme()}}},'https://giscus.app'); }catch(e){}
  }

  /* ---------- 一言 ---------- */
  async function refreshHitokoto(){
    let d=null;
    const urls = S.hitokoto.urls || [S.hitokoto.url];
    for(const u of urls){
      try{
        const r=await fetch(u,{cache:'no-store'});
        if(!r.ok) continue;
        const j=await r.json();
        if(j && j.hitokoto){ d=j; break; }
      }catch(e){}
    }
    if(!d){ const f=S.hitokoto.fallback; d=f[Math.floor(Math.random()*f.length)]; }
    const mini=$('#hitokoto-mini');
    if(mini){ mini.textContent='“'+d.hitokoto+'”'; mini.title='点击换一句 · '+(d.from||''); }
    document.querySelectorAll('[data-quote]').forEach(e=>e.textContent='“'+d.hitokoto+'”');
    document.querySelectorAll('[data-quote-from]').forEach(e=>e.textContent='— '+(d.from_who||d.from||'一言')+(d.from?' · '+d.from:''));
  }
  function bindQuote(){
    const b=$('#quote-btn'); if(b) b.addEventListener('click',refreshHitokoto);
    refreshHitokoto();
  }

  /* ---------- 主题 / 明暗 ---------- */
  function syncChips(){
    const t=document.documentElement.dataset.theme, m=document.documentElement.dataset.mode;
    document.querySelectorAll('#theme-chips .chip').forEach(c=>c.classList.toggle('on',c.dataset.theme===t));
    document.querySelectorAll('#mode-chips .chip').forEach(c=>c.classList.toggle('on',c.dataset.mode===m));
    $('#mode-btn').title='明暗：'+MODE_NAME[m]+'（点击切换）';
    $('#theme-btn').title='主题刷子 · '+THEME_NAME[t]+'（点击切换）';
  }
  function setTheme(t, silent){
    document.documentElement.dataset.theme=t; localStorage.setItem('wk-theme',t);
    syncChips(); if(!silent) toast('✦ '+THEME_NAME[t]); pushGiscusTheme();
  }
  function setMode(m, silent){
    document.documentElement.dataset.mode=m; localStorage.setItem('wk-mode',m);
    const meta=document.querySelector('meta[name=theme-color]');
    if(meta) meta.content = isDark() ? '#14101d' : '#f7d8ea';
    syncChips(); if(!silent) toast(m==='auto'?'🌗 明暗跟随系统':m==='light'?'☀️ 白天模式':'🌙 深色模式');
    if(window.SitePalette) SitePalette.apply();   // 背景取色随明暗重算亮度
    setTimeout(pushGiscusTheme,300);
  }
  function initPrefs(){
    setTheme(localStorage.getItem('wk-theme')||'acrylic',true);
    setMode(localStorage.getItem('wk-mode')||'auto',true);
    $('#theme-btn').addEventListener('click',()=>setTheme(THEMES[(THEMES.indexOf(document.documentElement.dataset.theme)+1)%3]));
    $('#mode-btn').addEventListener('click',()=>setMode(MODES[(MODES.indexOf(document.documentElement.dataset.mode)+1)%3]));
    $('#theme-chips').addEventListener('click',e=>{const c=e.target.closest('.chip'); if(c) setTheme(c.dataset.theme);});
    $('#mode-chips').addEventListener('click',e=>{const c=e.target.closest('.chip'); if(c) setMode(c.dataset.mode);});
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{
      if(document.documentElement.dataset.mode==='auto'){
        syncChips(); if(window.SitePalette) SitePalette.apply(); pushGiscusTheme();
        const meta=document.querySelector('meta[name=theme-color]');
        if(meta && !window.SitePalette?.hues) meta.content = isDark() ? '#14101d' : '#f7d8ea';
      }
    });
  }

  /* ---------- 侧栏 ---------- */
  function openDrawer(){ document.body.classList.add('drawer-open'); }
  function closeDrawer(){ document.body.classList.remove('drawer-open'); }
  function paintNav(){
    $('#side-nav').innerHTML = S.nav.map(n=>`<a href="${n.href}"><span class="ico">${n.icon}</span>${esc(n.label)}</a>`).join('');
    $('#side-nav').addEventListener('click',e=>{ if(e.target.closest('a')) setTimeout(closeDrawer,120); });
  }
  function paintSideStat(){
    const el=$('#side-stat'); if(el) el.textContent=`📚 ${state.posts.length} 篇文章 · 🏷️ ${new Set(state.posts.flatMap(p=>p.tags||[])).size} 个标签`;
  }
  function syncNav(){
    const path=(location.hash||'#/').slice(1).split('?')[0];
    document.querySelectorAll('#side-nav a').forEach(a=>{
      const h=a.getAttribute('href').slice(1);
      a.classList.toggle('on', h==='/' ? path==='/' : path.startsWith(h));
    });
  }
  function initGestures(){
    let sx=0,sy=0,st=0;
    document.addEventListener('touchstart',e=>{ const t=e.touches[0]; sx=t.clientX; sy=t.clientY; st=Date.now(); },{passive:true});
    document.addEventListener('touchend',e=>{
      const t=e.changedTouches[0], dx=t.clientX-sx, dy=t.clientY-sy;
      if(Date.now()-st>800 || Math.abs(dy)>60 || Math.abs(dx)<70) return;
      if(e.target.closest('input[type=range], .playlist, pre, .katex-display, .search-inner, #bg-url, .bg-set')) return;
      if(dx>0 && (sx<innerWidth*.34 || !document.body.classList.contains('drawer-open'))) openDrawer();
      else if(dx<0 && document.body.classList.contains('drawer-open')) closeDrawer();
    },{passive:true});
    $('#menu-btn').addEventListener('click',()=>document.body.classList.contains('drawer-open')?closeDrawer():openDrawer());
    $('#scrim').addEventListener('click',closeDrawer);
    document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ closeDrawer(); closeSearch(); } });
  }

  /* ---------- 搜索浮层 ---------- */
  function openSearch(){ $('#search-panel').classList.add('on'); setTimeout(()=>$('#search-input').focus(),60); }
  function closeSearch(){ $('#search-panel').classList.remove('on'); }
  function paintResults(q){
    const box=$('#search-results');
    if(!q.trim()){ box.innerHTML='<div class="sr-hint">💡 试试搜「玻璃」「TeX」「小猫」，支持多个关键词空格分隔</div>'; return; }
    const r=doSearch(q).slice(0,12);
    box.innerHTML = r.length ? r.map(x=>`<a class="sr-item" href="#/blog/${encodeURIComponent(x.p.slug)}">
        <b>${hl(x.p.title,q)}</b><p>${hl(x.snippet,q)}</p></a>`).join('') : '<div class="sr-hint">没有找到相关的内容 🥺</div>';
    box.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeSearch));
  }
  function initSearch(){
    $('#search-btn').addEventListener('click',openSearch);
    $('#search-close').addEventListener('click',closeSearch);
    $('#search-panel').addEventListener('click',e=>{ if(e.target.id==='search-panel') closeSearch(); });
    $('#search-input').addEventListener('input',e=>paintResults(e.target.value));
    $('#search-input').addEventListener('keydown',e=>{
      if(e.key==='Enter'){ closeSearch(); location.hash='#/search?q='+encodeURIComponent(e.target.value.trim()); }
    });
  }

  /* ---------- 自定义背景图：PC / 手机各一张 ---------- */
  function isMobileBg(){ return innerWidth <= ((S.background||{}).breakpoint || 720); }
  function bgUrl(s){ return s ? 'url("' + String(s).replace(/["\\]/g,'') + '")' : 'none'; }
  function currentBgSrc(){
    const p = state.bgPair || {pc:'',mobile:''};
    return isMobileBg() ? (p.mobile || p.pc) : (p.pc || p.mobile);
  }
  function refreshPalette(){
    // 强调色始终从「当前正在显示的那张图」提取，跨断点换图即换色
    if(window.SitePalette) SitePalette.from(currentBgSrc() || '');
  }
  function applyBackground(src, fromUser){
    const cfg = S.background || {};
    const root = document.documentElement.style;
    root.setProperty('--bg-pos', cfg.position || 'center');
    root.setProperty('--bg-size', cfg.size || 'cover');
    root.setProperty('--bg-blur', (cfg.blur || 0) + 'px');
    root.setProperty('--veil-alpha', String(cfg.veil ?? .18));
    // 字符串 = 自定义图（两端共用）；{pc,mobile} = 站点默认两张
    const pair = (src && typeof src === 'object') ? src : {pc: src || '', mobile: src || ''};
    const pcEl = $('#bg-image-pc'), moEl = $('#bg-image-mobile');
    if(pcEl) pcEl.style.backgroundImage = bgUrl(pair.pc);
    if(moEl) moEl.style.backgroundImage = bgUrl(pair.mobile);
    document.body.classList.toggle('has-bg', !!(pair.pc || pair.mobile));
    state.bgPair = pair;
    if(fromUser && typeof src === 'string'){
      try{ localStorage.setItem('wk-bg-image', src || 'none'); }
      catch(e){ toast('图片偏大，仅本次生效'); }
    }
    const shown = currentBgSrc();
    const input = $('#bg-url');
    if(input && !String(shown||'').startsWith('data:')) input.value = shown || '';
    const hint = $('#bg-hint');
    if(hint) hint.textContent = !shown ? '留空则用自带渐变光斑'
      : String(shown).startsWith('data:') ? '当前：本地图片（只在你这台设备可见）'
      : fromUser ? '当前：自定义图片（本机保存，不改站点默认值）'
      : '当前：站点默认背景图（PC / 手机各一张）';
    refreshPalette();
  }
  function compressImage(file, cb){
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1920 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width*k); c.height = Math.round(img.height*k);
        const x = c.getContext('2d');
        x.fillStyle = '#fffafd'; x.fillRect(0,0,c.width,c.height);
        x.drawImage(img,0,0,c.width,c.height);
        cb(c.toDataURL('image/jpeg', .82));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  // 判断某个路径是不是真能加载出图片（放进去就生效，路径写错也不会留下空白背景）
  function probeImage(src, timeout){
    return new Promise(res=>{
      const im = new Image(); let done = false;
      const finish = v => { if(done) return; done = true; res(v); };
      im.onload = ()=>finish(true); im.onerror = ()=>finish(false);
      im.src = src;
      setTimeout(()=>finish(false), timeout || 4000);
    });
  }
  // 单端探测：显式路径优先，否则依次试常见文件名（把图片放进仓库即启用）
  async function pickGroup(g){
    if(!g || g.image === 'none') return '';
    const explicit = g.image;
    if(explicit && explicit !== 'auto') return (await probeImage(explicit)) ? explicit : '';
    const cands = Array.isArray(g.candidates) ? g.candidates : [];
    if(cands.length){
      const ok = await Promise.all(cands.map(u=>probeImage(u)));
      const i = ok.findIndex(Boolean);
      if(i >= 0) return cands[i];
    }
    return '';
  }
  async function initBackground(){
    const cfg = S.background || {};
    let saved = null; try{ saved = localStorage.getItem('wk-bg-image'); }catch(e){}
    let bgTouched = false;
    const off = saved === 'none';
    applyBackground(off ? '' : (saved || ''), !!saved && !off);
    $('#bg-apply').addEventListener('click',()=>{
      const v = $('#bg-url').value.trim();
      bgTouched = true;
      applyBackground(v, true); closeDrawer();
      toast(v ? '✦ 背景图已更换' : '已关闭背景图，回到渐变光斑');
    });
    $('#bg-url').addEventListener('keydown',e=>{ if(e.key==='Enter') $('#bg-apply').click(); });
    $('#bg-pick').addEventListener('click',()=>$('#bg-file').click());
    $('#bg-file').addEventListener('change',e=>{
      const f = e.target.files[0]; if(!f) return;
      bgTouched = true;
      compressImage(f, d=>{ applyBackground(d, true); closeDrawer(); toast('✦ 本地背景图已应用'); });
      e.target.value = '';
    });
    $('#bg-reset').addEventListener('click',()=>{
      try{ localStorage.removeItem('wk-bg-image'); }catch(e){}
      bgTouched = true;
      applyBackground(state.bgDefault || '');
      closeDrawer(); toast(state.bgDefault && (state.bgDefault.pc || state.bgDefault.mobile) ? '已恢复站点默认背景' : '已恢复渐变光斑背景');
    });

    const [pc, mobile] = await Promise.all([pickGroup(cfg.pc), pickGroup(cfg.mobile)]);
    // 只放一张时，另一端自动借用，保证两端都有图
    state.bgDefault = { pc: pc || mobile, mobile: mobile || pc };
    if(!bgTouched && !saved) applyBackground(state.bgDefault);
    // 窗口跨过断点时，换图的同时重新从新图取一次色
    const mq = matchMedia('(max-width:' + (cfg.breakpoint || 720) + 'px)');
    (mq.addEventListener ? mq.addEventListener.bind(mq,'change') : mq.addListener.bind(mq))(()=>{
      if(!state.bgPair || (!state.bgPair.pc && !state.bgPair.mobile)) return;
      refreshPalette();
    });
  }

  /* ---------- 返回顶部（仅文章页） ---------- */
  function updateBackTop(){
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    $('#back-top').classList.toggle('on', state.inPost && y > 280);
  }
  function initBackTop(){
    addEventListener('scroll', updateBackTop, {passive:true});
    $('#back-top').addEventListener('click',()=> scrollTo({top:0,behavior:'smooth'}));
  }

  /* ---------- 回弹：卡片点击 / 滑到底 ---------- */
  const TAP_SEL = '.card, .index-item, .sr-item, .post-nav a';
  function initBounce(){
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(reduced) return;
    // 按下先缩一点
    document.addEventListener('pointerdown', e=>{
      const t = e.target.closest && e.target.closest(TAP_SEL);
      if(t) t.classList.add('pressing');
    }, {passive:true});
    const release = ()=> document.querySelectorAll('.pressing').forEach(x=>x.classList.remove('pressing'));
    ['pointerup','pointercancel','pointerleave','blur'].forEach(ev=>addEventListener(ev, release, {passive:true}));
    // 松手时弹一下；留 150ms 让回弹看得见再跳页
    document.addEventListener('click', e=>{
      const a = e.target.closest && e.target.closest(TAP_SEL);
      if(!a || a.tagName !== 'A' || a.dataset.bouncing) return;
      a.dataset.bouncing = '1';
      a.classList.remove('pressing');
      a.classList.add('tap-bounce');
      const href = a.getAttribute('href');
      if(href && href.startsWith('#')){
        e.preventDefault();
        setTimeout(()=>{ location.hash = href; }, 150);
      }
      setTimeout(()=>{ a.classList.remove('tap-bounce'); delete a.dataset.bouncing; }, 470);
    });
    // 滚到底的橡皮筋回弹（WAAPI，不干扰 .view 自身的淡入动画）
    let cool = 0, lastY = 0;
    addEventListener('scroll', ()=>{
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      const justHit = max > 60 && y >= max - 2 && lastY < max - 2;
      lastY = y;
      if(!justHit || !view.animate) return;
      const now = performance.now();
      if(now - cool < 900) return;
      cool = now;
      view.animate([
        {transform:'translateY(0)', offset:0},
        {transform:'translateY(-16px)', offset:.3},
        {transform:'translateY(6px)', offset:.66},
        {transform:'translateY(0)', offset:1}
      ], {duration:560, easing:'cubic-bezier(.22,1,.36,1)'});
    }, {passive:true});
  }

  /* ---------- 路由 ---------- */
  function route(){
    closeDrawer();
    const raw=(location.hash||'#/').slice(1)||'/';
    const qi=raw.indexOf('?');
    const path=(qi<0?raw:raw.slice(0,qi)).replace(/\/+$/,'')||'/';
    const params=new URLSearchParams(qi<0?'':raw.slice(qi+1));
    const parts=path.split('/').filter(Boolean);
    state.token++;   // 取消上一次未完成的文章加载
    state.inPost = parts[0]==='blog' && !!parts[1];
    syncNav();
    if(path==='/'){ document.title=S.name+' · 玻璃糖果盒'; pageHome(); }
    else if(path==='/index'){ document.title='文章索引 · '+S.name; pageIndex(); }
    else if(path==='/tags'){ document.title='标签 · '+S.name; pageTags(); }
    else if(path==='/stats'){ document.title='统计区 · '+S.name; pageStats(); }
    else if(path==='/about'){ document.title='关于 · '+S.name; pageAbout(); }
    else if(path==='/search'){ document.title='搜索 · '+S.name; pageSearch(params.get('q')||''); }
    else if(parts[0]==='blog' && parts[1]){ renderPost(decodeURIComponent(parts.slice(1).join('/'))); }
    else { document.title=S.name; view.innerHTML='<div class="empty">这里什么都没有… <a href="#/">回首页</a></div>'; }
    if(innerWidth>720) scrollTo({top:0,behavior:'instant'}); else window.scrollTo(0,0);
    updateBackTop();
  }

  /* ---------- 启动 ---------- */
  async function boot(){
    $('#year').textContent=new Date().getFullYear();
    initPrefs(); paintNav(); initGestures(); initSearch(); initBackground(); initBackTop(); initBounce();
    if(window.Music) Music.init();
    if(window.Fireworks) { /* 烟花模块自行监听全局点击 */ }
    window.addEventListener('hashchange',route);
    if(!location.hash) history.replaceState(null,'','#/');
    route();                 // 先出骨架
    await loadIndex();       // 索引到位后重渲染当前页
    route();
    refreshHitokoto();
    $('#hitokoto-mini').addEventListener('click',refreshHitokoto);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();
