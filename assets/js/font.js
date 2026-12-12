/* ============================================================
 *  font.js · 可配置 TTF/OTF/WOFF2 字体
 *  只改 assets/js/config.js 的 font 即可；不配置时完全不注入任何样式。
 *  支持：
 *    font.file  单个文件名或 https 链接（放进 assets/fonts/ 即用）
 *    font.files 多字重数组 [{ file, weight, style }]
 *    font.family  @font-face 的字体名（默认 WinsomeFont）
 * ============================================================ */
(function(){
  const cfg = window.SITE?.font;
  if(!cfg) return;
  const family = cfg.family || 'WinsomeFont';
  const entries = (Array.isArray(cfg.files) && cfg.files.length)
    ? cfg.files.filter(f=>f && f.file)
    : (cfg.file ? [{ file: cfg.file }] : []);
  if(!entries.length) return;

  const FMT = { ttf:'truetype', otf:'opentype', woff2:'woff2', woff:'woff', eot:'embedded-opentype' };
  function srcOf(file){
    const f = String(file);
    if(/^(https?:|data:|\/)/i.test(f)) return f;
    return 'assets/fonts/' + f;
  }
  function fmtOf(file){
    const ext = String(file).split('?')[0].split('.').pop().toLowerCase();
    return FMT[ext] ? 'format("' + FMT[ext] + '")' : '';
  }

  const css = entries.map(e=>{
    const url = srcOf(e.file), fmt = fmtOf(e.file);
    return `@font-face{font-family:'${family}';src:url("${url}")${fmt? ' '+fmt : ''};`+
           `font-weight:${e.weight||400};font-style:${e.style||'normal'};font-display:swap;}`;
  }).join('\n');

  const st = document.createElement('style');
  st.id = 'wk-font';
  st.textContent = css;
  document.head.appendChild(st);

  // 覆盖 --font：自定义字体优先，后面保留原有系统字体兜底
  const fallback = '-apple-system,BlinkMacSystemFont,"SF Pro SC","PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",sans-serif';
  document.documentElement.style.setProperty('--font', `'${family}',${fallback}`);
  window.SiteFont = { family, entries: entries.length };
})();
