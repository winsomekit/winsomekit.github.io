/* ============================================================
 *  live2d.js · 右下角可交互看板娘：live2d-widget + shizuku 模型
 *  （替代原来自制的萌妹；只在首屏加载一次，路由切换不重载）
 * ============================================================ */
(function(){
  const cfg = window.SITE?.live2d || {};
  if(!cfg.enable) return;
  let booted = false;

  function loadScript(src, ok, fail){
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = ok; s.onerror = fail;
    document.head.appendChild(s);
  }

  function boot(){
    if(booted || !window.L2Dwidget) return;
    booted = true;
    try{
      L2Dwidget.init({
        model: { jsonPath: cfg.model, scale: 0.72 },
        display: {
          superSample: 2, width: 165, height: 310,
          position: 'right', hOffset: 0, vOffset: 0
        },
        mobile: { show: true, scale: 0.5, motion: true },
        name: { canvas: 'live2dcanvas', div: 'live2d-widget' },
        react: { opacityDefault: .95, opacityOnHover: 1 },
        dialog: {
          enable: true, hitokoto: false,
          script: {
            'tap body': '喵！轻轻一点就有烟花啦 ✨',
            'tap face': '不要一直盯着人家看嘛～',
            'screen out': '下次再来陪我写博客哦！'
          }
        }
      });
      // 把 widget 收进挂载点，方便统一管理 z-index
      setTimeout(function(){
        const w = document.getElementById('live2d-widget');
        const mount = document.getElementById('live2d-mount');
        if(w && mount && w.parentElement !== mount) mount.appendChild(w);
      }, 600);
    }catch(e){ /* 模型 CDN 不可达时静默降级，不影响站点 */ }
  }

  // 首次交互后再加载，避免抢占首屏资源；也可直接自动加载
  const start = () => loadScript(cfg.lib, boot, () => cfg.fallbackLib && loadScript(cfg.fallbackLib, boot, ()=>{}));
  if(document.readyState === 'complete') setTimeout(start, 400);
  else addEventListener('load', () => setTimeout(start, 400), {once:true});

  window.Live2d = { reload: start };
})();
