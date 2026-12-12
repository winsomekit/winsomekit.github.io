/* ============================================================
 *  palette.js · 从当前背景图取色，动态生成强调色 / 玻璃文字 / MD3 色阶
 *  - 图片缩到 64×64 后按色相分桶，挑 3 个彼此拉得开的主色相
 *  - 同时算平均感知亮度：暗背景 → 白字 + 亮强调色 + 暗描边光晕；
 *    亮背景 → 黑字 + 深强调色 + 亮描边光晕（液态玻璃主题直接生效）
 *  - MD3 主题下，卡片用「壁纸主色 → Monet tonal 色阶」明显上色
 *  - 换图、跨断点、切明暗都会即时重算，CSS 负责平滑过渡
 *  - 跨域/取色失败静默回到默认配色，不影响任何功能
 * ============================================================ */
(function(){
  const root = document.documentElement;
  const KEYS = ['--accent','--accent2','--accent3'];
  // 液态玻璃主题专用的「按背景明暗自适应」变量
  const GLASS = [
    '--glass-ink','--glass-soft','--glass-faint','--glass-halo',
    '--glass-surface','--glass-card','--glass-border','--glass-line',
    '--glass-card-hi','--glass-hi','--glass-shadow'
  ];
  // MD3 动态卡片色阶（只有 data-theme="material" 的样式会引用）
  const MD3 = [
    '--md3-surface','--md3-card','--md3-card-2','--md3-card-3',
    '--md3-card-4','--md3-card-5','--md3-tool',
    '--md3-card-hi','--md3-card-border','--md3-card-line',
    '--md3-card-ink','--md3-card-soft','--md3-card-shadow'
  ];
  let hues = null, sat = .7, seedL = .6, seedLuma = .6, hasImage = false, seq = 0;
  const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
  const hueGap = (a,b)=>{ const d=Math.abs(a-b)%360; return Math.min(d,360-d); };

  function rgb2hsl(r,g,b){
    r/=255; g/=255; b/=255;
    const mx=Math.max(r,g,b), mn=Math.min(r,g,b), d=mx-mn;
    let h=0; const l=(mx+mn)/2;
    const s = d===0 ? 0 : d/(1-Math.abs(2*l-1));
    if(d){
      if(mx===r) h=((g-b)/d)%6;
      else if(mx===g) h=(b-r)/d+2;
      else h=(r-g)/d+4;
      h=(h*60+360)%360;
    }
    return [h,s,l];
  }
  function hsl2hex(h,s,l){
    s/=100; l/=100;
    const c=(1-Math.abs(2*l-1))*s, x=c*(1-Math.abs((h/60)%2-1)), m=l-c/2;
    let r=0,g=0,b=0;
    if(h<60){r=c;g=x;} else if(h<120){r=x;g=c;} else if(h<180){g=c;b=x;}
    else if(h<240){g=x;b=c;} else if(h<300){r=x;b=c;} else {r=c;b=x;}
    return '#'+[r,g,b].map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('');
  }
  const tonal = (h,s,l,a)=>
    `hsl(${Math.round(h)} ${Math.round(clamp(s,0,100))}% ${Math.round(clamp(l,0,100))}%${a==null?'':' / '+a})`;
  function isDark(){
    const m = root.dataset.mode;
    return m==='dark' || (m==='auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  }
  /* 背景到底暗不暗：优先看壁纸实际亮度，切到深色模式时柔纱会再压暗一点 */
  function bgIsDark(){
    if(!hasImage || !hues) return isDark();
    return (seedLuma - (isDark() ? .06 : 0)) < .5;
  }

  function extract(url){
    return new Promise(res=>{
      const im = new Image();
      if(!url.startsWith('data:')) im.crossOrigin='anonymous';
      im.onload = ()=>{
        try{
          const c=document.createElement('canvas'); c.width=64; c.height=64;
          const x=c.getContext('2d',{willReadFrequently:true});
          /* 只取 background-size:cover 后真正显示在屏幕上的那一块，
             这样「暗背景白字 / 亮背景黑字」依据的是访客看到的画面，而非整图平均 */
          const iw=im.naturalWidth||1, ih=im.naturalHeight||1;
          const scale=Math.max(innerWidth/iw, innerHeight/ih);
          const sw=Math.min(iw, innerWidth/scale), sh=Math.min(ih, innerHeight/scale);
          const sx=(iw-sw)/2, sy=(ih-sh)/2;
          x.drawImage(im, sx,sy,sw,sh, 0,0,64,64);
          const d=x.getImageData(0,0,64,64).data;
          const bins=new Float64Array(36), sSum=new Float64Array(36), cnt=new Uint32Array(36);
          let lSum=0, ySum=0, n=0;
          for(let i=0;i<d.length;i+=4){
            if(d[i+3]<200) continue;
            const r=d[i],g=d[i+1],b=d[i+2];
            const [h,s,l]=rgb2hsl(r,g,b);
            lSum+=l; ySum+=(.2126*r+.7152*g+.0722*b)/255; n++;
            if(s<.2 || l<.16 || l>.92) continue;
            const k=Math.floor(h/10)%36;
            bins[k]+=(.4+s)*(1-Math.abs(l-.6));
            sSum[k]+=s; cnt[k]++;
          }
          const order=[...bins.keys()].sort((a,b)=>bins[b]-bins[a]);
          const picked=[];
          for(const k of order){
            if(bins[k]<=0) break;
            const h=k*10+5;
            if(picked.every(p=>hueGap(p,h)>28)) picked.push(h);
            if(picked.length===3) break;
          }
          if(!picked.length){ res(null); return; }
          while(picked.length<3){
            const base=picked[picked.length-1];
            picked.push((base + (picked.length===2?48:-62) + 360)%360);
          }
          const sAvg = picked.reduce((a,h)=>a + (cnt[Math.floor(h/10)%36] ? sSum[Math.floor(h/10)%36]/cnt[Math.floor(h/10)%36] : .6),0)/picked.length;
          res({ hues:picked, sat:clamp(sAvg,.45,.9), light: n?lSum/n:.6, luma: n?ySum/n:.6 });
        }catch(e){ res(null); }   // 跨域画布被污染时降级
      };
      im.onerror = ()=>res(null);
      im.src = url;
    });
  }

  /* 液态玻璃：背景暗字白、反之黑，并配同向描边光晕拉开对比 */
  function applyGlass(){
    if(!hues){ GLASS.forEach(k=>root.style.removeProperty(k)); return; }
    const set=(k,v)=>root.style.setProperty(k,v);
    const dark = bgIsDark();
    if(dark){
      set('--glass-ink',   '#ffffff');
      set('--glass-soft',  'rgba(255,255,255,.82)');
      set('--glass-faint', 'rgba(255,255,255,.62)');
      set('--glass-halo',  '0 1px 0 rgba(0,0,0,.9), 1px 0 0 rgba(0,0,0,.7), -1px 0 0 rgba(0,0,0,.7), 0 -1px 0 rgba(0,0,0,.7)');
      set('--glass-surface','rgba(255,255,255,.1)');
      set('--glass-card',  'rgba(255,255,255,.07)');
      set('--glass-border','rgba(255,255,255,.34)');
      set('--glass-line',  'rgba(255,255,255,.22)');
      set('--glass-card-hi','linear-gradient(120deg,rgba(255,255,255,.2),rgba(255,190,235,.06) 45%,rgba(160,200,255,.05) 72%,transparent)');
      set('--glass-hi',    'linear-gradient(120deg,rgba(255,255,255,.24),rgba(255,190,235,.07) 40%,rgba(160,200,255,.07) 70%,transparent)');
      set('--glass-shadow','0 20px 60px rgba(0,0,0,.34), inset 0 1px 1px rgba(255,255,255,.34), inset 0 -1px 1px rgba(255,255,255,.1)');
    }else{
      set('--glass-ink',   '#211826');
      set('--glass-soft',  'rgba(38,26,48,.82)');
      set('--glass-faint', 'rgba(52,38,64,.68)');
      set('--glass-halo',  '0 1px 0 rgba(255,255,255,.95), 1px 0 0 rgba(255,255,255,.8), -1px 0 0 rgba(255,255,255,.8), 0 -1px 0 rgba(255,255,255,.8)');
      set('--glass-surface','rgba(255,255,255,.18)');
      set('--glass-card',  'rgba(255,255,255,.1)');
      set('--glass-border','rgba(255,255,255,.58)');
      set('--glass-line',  'rgba(52,35,66,.2)');
      set('--glass-card-hi','linear-gradient(120deg,rgba(255,255,255,.34),rgba(255,190,235,.1) 45%,rgba(160,200,255,.09) 72%,transparent)');
      set('--glass-hi',    'linear-gradient(120deg,rgba(255,255,255,.34),rgba(255,190,235,.09) 40%,rgba(160,200,255,.1) 70%,transparent)');
      set('--glass-shadow','0 20px 60px rgba(160,110,190,.14), inset 0 1px 1px rgba(255,255,255,.6), inset 0 -1px 1px rgba(255,255,255,.18)');
    }
  }

  /* 壁纸主色 → Monet tonal 容器色阶：色相与彩度明显来自壁纸，层级按 elevation 拉开 */
  function applyMd3(){
    if(!hues){ MD3.forEach(k=>root.style.removeProperty(k)); return; }
    const dark = isDark(), set=(k,v)=>root.style.setProperty(k,v);
    const h=hues[0], h2=hues[1], h3=hues[2];
    const chroma = clamp(34 + sat*38, 46, 64);          // 卡片明显带上壁纸主色
    const drift  = clamp((seedL-.5)*6, -3, 3);          // 壁纸平均亮度让 tone 轻微浮动
    const tone = d => (dark ? 22 + d : 89 - d) + (dark ? -drift : drift);
    const ink  = dark ? 94 : 12;

    // 每一档同时变「色相」和「亮度」，五类卡片一眼就能看出同出一张壁纸却各不相同
    set('--md3-surface',      tonal(h, chroma*.55, tone(dark ? -4 : 4)));
    set('--md3-card',         tonal(h,  chroma,     tone(0)));        // 正文 / 默认
    set('--md3-card-2',       tonal(h,  chroma*.95, tone(7)));        // 文章卡 / 索引
    set('--md3-card-3',       tonal(h2, chroma*.9,  tone(13)));       // 目录 / Hero
    set('--md3-card-4',       tonal(h3, chroma*.85, tone(18)));       // 统计 / 一言
    set('--md3-card-5',       tonal(h2, chroma*1.05,tone(23)));       // 标签 / 小组件
    set('--md3-tool',         tonal(h,  chroma*.7,  tone(3)));        // 播放器 / 搜索
    set('--md3-card-hi',      `linear-gradient(135deg,${tonal(h2,chroma*1.15,dark?38:99,dark?.3:.6)},${tonal(h3,chroma*.95,dark?30:97,dark?.16:.34)} 46%,transparent 74%)`);
    set('--md3-card-border',  tonal(h, chroma*.75, dark?38:76, dark?.65:.85));
    set('--md3-card-line',    tonal(h, 16, dark?80:44, dark?.24:.26));
    set('--md3-card-ink',     tonal(h, dark?12:26, ink));
    set('--md3-card-soft',    tonal(h, 16, dark?78:34));
    set('--md3-card-shadow',  dark ? 'hsl(0 0% 0% / .5)' : tonal(h, 36, 36, .2));
  }

  function apply(){
    const meta=document.querySelector('meta[name=theme-color]');
    if(!hues){
      KEYS.forEach(k=>root.style.removeProperty(k));
      GLASS.forEach(k=>root.style.removeProperty(k));
      MD3.forEach(k=>root.style.removeProperty(k));
      if(meta) meta.content = isDark() ? '#14101d' : '#f7d8ea';
      return;
    }
    const dark = bgIsDark();
    const s = Math.round(clamp(sat*100, 55, 88));
    const L = dark ? 78 : 55;      // 暗背景抬亮强调色，保证链接/标签也看得清
    KEYS.forEach((k,i)=> root.style.setProperty(k, `hsl(${Math.round(hues[i])} ${s}% ${L}%)`));
    applyGlass();
    applyMd3();
    if(meta) meta.content = hsl2hex(hues[0], Math.min(s,55), dark?14:93);
  }

  async function from(src){
    const my = ++seq;
    hasImage = !!src;
    if(!src){ hues=null; apply(); return; }
    const r = await extract(src);
    if(my!==seq) return;            // 只认最后一次换图，避免竞态
    hues = r ? r.hues : null;
    if(r){ sat = r.sat; seedL = r.light; seedLuma = r.luma; }
    apply();
  }

  // 兜底：任何地方直接改 data-mode / data-theme，都立即按新模式重算
  if(window.MutationObserver){
    new MutationObserver(()=>apply()).observe(root, {attributes:true, attributeFilter:['data-mode','data-theme']});
  }

  window.SitePalette = { from, apply, clear:()=>from(''), get hues(){ return hues; }, get bgDark(){ return bgIsDark(); } };
})();
