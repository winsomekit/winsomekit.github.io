/* 点击处短暂烟花：只在按下的那个点绽放一次，约半秒散尽，不在别处爆炸 */
(function(){
  const cv = document.getElementById('fireworks');
  const ctx = cv ? cv.getContext('2d') : null;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W=0,H=0,dpr=1, parts=[], raf=0, last=0, prevT=0;
  const PALETTE = ['#ff8fc7','#ffd6a5','#a9b6ff','#8ef0d8','#f3b0ff','#fff6a8','#ffffff'];

  function resize(){
    dpr = Math.min(devicePixelRatio||1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W*dpr; cv.height = H*dpr;
    cv.style.width = W+'px'; cv.style.height = H+'px';
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  if(cv){ resize(); addEventListener('resize', resize); }

  const rand = (a,b)=> a + Math.random()*(b-a);
  const pick = ()=> PALETTE[Math.floor(Math.random()*PALETTE.length)];

  // life 用毫秒计，与帧率无关
  function particle(x,y,opt){
    const ang = opt.ang ?? rand(0,Math.PI*2);
    const sp = opt.sp ?? rand(1.2,4.2);
    parts.push({
      x,y,vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp,
      life:opt.life ?? rand(320,620), max:opt.life ?? 620,
      color:opt.color || pick(), size:opt.size ?? rand(1.1,2.8),
      grav:opt.grav ?? .05, drag:opt.drag ?? .975,
      shape:opt.shape || (Math.random()<.28?'star':'dot'),
      rot:rand(0,6.28), vr:rand(-.12,.12), trail:[]
    });
  }

  function explode(x,y,scale){
    if(parts.length > 700) return;              // 总量上限，绝不拖慢页面
    const n = Math.round(rand(40,60)*scale);
    const color = pick();
    for(let i=0;i<n;i++){
      const a = (Math.PI*2*i)/n + rand(-.09,.09);
      particle(x,y,{ang:a,sp:rand(1.2,4.4)*scale,color: i%5===0 ? pick() : color,
        life:rand(300,560), size:rand(1.1,2.9), shape:Math.random()<.3?'star':'dot'});
    }
    // 内圈一闪即逝的亮点
    for(let i=0;i<14;i++) particle(x,y,{sp:rand(.4,1.8),color:'#ffffff',life:rand(150,280),size:rand(.8,1.5),grav:.02});
    // 贴着点击点的小爱心，不飘远
    if(scale>.8){
      for(let i=0;i<12;i++){
        const t = i/12*Math.PI*2;
        const hx = 6*Math.pow(Math.sin(t),3), hy = -(5.5*Math.cos(t)-2.2*Math.cos(2*t)-1.1*Math.cos(3*t)-.55*Math.cos(4*t));
        particle(x+hx,y+hy,{ang:Math.atan2(hy,hx),sp:rand(.3,.9),color,life:rand(260,420),size:1.8,grav:.02,shape:'star'});
      }
    }
  }

  function burstAt(x,y){
    if(!ctx || reduced) return;
    explode(x,y,rand(.85,1.15));   // 仅此一次，位置就是点击坐标
    if(!raf){ prevT=0; raf=requestAnimationFrame(tick); }
  }

  function tick(now){
    const dt = prevT ? Math.min(100, now-prevT) : 16;
    prevT = now;
    const k = dt/16.67, dg = Math.pow(.975,k);
    ctx.clearRect(0,0,W,H);
    ctx.globalCompositeOperation = 'lighter';
    for(let i=parts.length-1;i>=0;i--){
      const p = parts[i];
      p.trail.push([p.x,p.y]); if(p.trail.length>4) p.trail.shift();
      p.vx*=dg; p.vy=p.vy*dg+p.grav*k; p.x+=p.vx*k; p.y+=p.vy*k;
      p.rot+=p.vr*k; p.life-=dt;
      ctx.globalAlpha = Math.max(0,Math.min(1,p.life/(p.max*.55)));
      if(p.trail.length>1){
        ctx.beginPath(); ctx.moveTo(p.trail[0][0],p.trail[0][1]);
        for(const t of p.trail) ctx.lineTo(t[0],t[1]);
        ctx.lineTo(p.x,p.y); ctx.strokeStyle=p.color; ctx.lineWidth=p.size*.7; ctx.stroke();
      }
      ctx.fillStyle=p.color;
      if(p.shape==='star'){
        ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.rot);
        ctx.beginPath();
        for(let k2=0;k2<8;k2++){ const rr = k2%2? .45*p.size*3 : p.size*3; const a2=k2*Math.PI/4; ctx.lineTo(Math.cos(a2)*rr,Math.sin(a2)*rr); }
        ctx.closePath(); ctx.fill(); ctx.restore();
      } else { ctx.beginPath(); ctx.arc(p.x,p.y,p.size,0,6.283); ctx.fill(); }
      if(p.life<=0) parts.splice(i,1);
    }
    ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over';
    if(parts.length) raf=requestAnimationFrame(tick);
    else { ctx.clearRect(0,0,W,H); raf=0; prevT=0; }   // 散尽后擦净，不留残影
  }

  if(ctx && !reduced){
    document.addEventListener('pointerdown', function(e){
      const now = performance.now();
      if(now-last < 110) return;   // 轻节流
      last = now;
      burstAt(e.clientX, e.clientY);
    }, {passive:true});
  }
  window.Fireworks = { burstAt };
})();
