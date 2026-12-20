// Celestial Coil. The two pages share only the launch coordinates.
(() => {
  const link = document.getElementById('omni-coil');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'omnidra-return-v1';
  const clamp = n => Math.max(0, Math.min(1,n));
  const smooth = n => clamp(n)**2 * (3-2*clamp(n));
  const head = new Image();
  const poses = new Image();
  const atlasURL='/work/coil-poses.webp';
  const duration = 2350;
  const tau = 2*Math.PI;

  // Bake curved, overlapping scale rows at different incident light angles.
  // Each texel sits on a cylindrical neck with a smaller enamel dome on top.
  function scales() {
    const W=64,H=144,N=24;
    const atlas=document.createElement('canvas');
    atlas.width=W*N;atlas.height=H;
    const ctx=atlas.getContext('2d'), pixels=ctx.createImageData(W*N,H);
    for(let y=0;y<H;y++){
      const ny=(y+.5)*2/H-1, nz=Math.sqrt(1-ny*ny);
      const ring=Math.asin(ny)*3.45+5.5;
      const row=Math.floor(ring), b=2*(ring-row)-1;
      const rim=(1-nz)**3;
      for(let x=0;x<W;x++){
        const edge=4+12*(row%2)+16*b*b;
        if(x<edge)continue;
        const a=Math.min(1,(x-edge)/31);
        const bevel=Math.exp(-a*17);
        const tx=.34*(a-.7)-.59*bevel;
        const ty=b*(.34+.45*bevel);
        const len=Math.hypot(1,tx,ty);
        const X=tx/len,Y=(ny+ty*nz)/len,Z=(nz-ty*ny)/len;
        const groove=(1-.56*Math.abs(b)**7)*(1-.66*Math.exp(-a*52));
        for(let k=0;k<N;k++){
          const light=(k/(N-1)-.5)*1.7;
          const diffuse=clamp(.73*Z+light*Y-.25*X);
          const spec=clamp((Z+light*.57*Y-.19*X)/Math.sqrt(1+.325*light*light+.0361));
          const shine=spec**30*123+spec**128*88+70*bevel;
          const base=(22+148*diffuse+shine)*groove;
          const i=(y*W*N+k*W+x)*4;
          pixels.data[i]=base*.93+rim*102;
          pixels.data[i+1]=base*1.06+14+rim*151;
          pixels.data[i+2]=base+51+rim*210;
          pixels.data[i+3]=255;
        }
      }
    }
    ctx.putImageData(pixels,0,0);
    return (c,r,L,sun)=>{
      const width=Math.max(r*.96,L*2.82);
      const k=Math.round(clamp(.5+sun*.5)*(N-1));
      c.drawImage(atlas,k*W,0,W,H,-width*.55,-r,width,2*r);
    };
  }

  // Sickle-shaped dorsal spines and a split, flexible tail fan.
  function fin(c,r,j,p,bank){
    const height=r*(1.44+.22*Math.cos(j*.68+p*14)+.16*bank);
    const sweep=r*(1.4+.29*Math.sin(j*.32-p*18));
    const metal=c.createLinearGradient(0,r*.7,-sweep*.33,height);
    metal.addColorStop(0,'#112752');metal.addColorStop(.48,'#568bc9');
    metal.addColorStop(.72,'#d9faff');metal.addColorStop(1,'#82bfff');
    c.beginPath();c.moveTo(0,r*.72);
    c.bezierCurveTo(-r*.28,r*1.19,-r*.79,height,-sweep,height);
    c.quadraticCurveTo(-r*.72,r*1.1,-r*.67,r*.65);
    c.fillStyle=metal;c.fill();
    c.beginPath();c.moveTo(-r*.31,r*.85);c.quadraticCurveTo(-r*.64,height*.94,-sweep,height);
    c.lineWidth=.8;c.strokeStyle='#b9f1ff';c.stroke();
  }
  function fan(c,unit,p){
    c.scale(unit/38,unit/38);
    const metal=c.createLinearGradient(2,0,-148,0);
    for(const [k,col] of [[0,'#142d51'],[.3,'#77bbfb'],[.56,'#f5ffff'],[.78,'#75a0df'],[1,'#172d61']]) metal.addColorStop(k,col);
    for(let k=-4;k<=4;k++){
      const x=-156+17*Math.abs(k),y=13*k+22*Math.sin(25*p+k*.45);
      c.beginPath();c.moveTo(5,-3);
      c.bezierCurveTo(-44,-9+k*6,x*.6,y-24,x,y);
      c.bezierCurveTo(x*.69,y-9,-48,10+k*6,5,4);
      c.fillStyle=metal;c.fill();c.lineWidth=.8;c.strokeStyle='#baf4ff';c.stroke();
    }
  }
  // Resolve shoulder, elbow and wrist in local spine coordinates. Opposing
  // legs reach on alternate beats, keeping the talons clear of the torso.
  function limb(c,r,p,side,rear){
    const stride=tau*(p*1.85+(side < 0 ? .5 : 0)+(rear ? .34 : 0));
    const x=(rear?-1:1)*(.42+.84*Math.sin(stride)),y=1.65+.58*Math.cos(stride);
    const a=Math.atan2(y,x),bend=Math.acos(clamp(Math.hypot(x,y)/2.54));
    const elbow=a+(rear?-1:1)*bend;
    c.save();c.scale(r,side*r);c.translate(0,.47);
    const ex=1.27*Math.cos(elbow),ey=1.27*Math.sin(elbow);
    function bone(ax,ay,bx,by,radius){
      const len=Math.hypot(bx-ax,by-ay);
      c.save();c.translate(ax,ay);c.rotate(Math.atan2(by-ay,bx-ax));
      const shade=c.createLinearGradient(0,-radius,0,radius);
      ['#376197','#d4efff','#87aed4','#294478','#83b9dc'].forEach((color,i)=>shade.addColorStop(i/4,color));
      c.fillStyle=shade;
      c.beginPath();c.ellipse(len/2,0,len*.62,radius,0,0,tau);c.fill();
      for(let j=1;j<5;j++){
        const pos=j*.19*len;
        c.beginPath();c.moveTo(pos,-radius*.88);c.quadraticCurveTo(pos+.19,0,pos,radius*.86);
        c.strokeStyle='#11284f99';c.lineWidth=.034;c.stroke();
      }
      c.restore();
    }
    bone(0,0,ex,ey,.36);bone(ex,ey,x,y,.247);
    // Swept elbow spur and a raised, overlapping wrist guard.
    c.save();c.translate(ex,ey);c.rotate(elbow);
    const spur=c.createLinearGradient(0,-.3,0,.3);
    ['#2f538c','#e7faff','#4276b2'].forEach((tone,i)=>spur.addColorStop(i/2,tone));
    c.fillStyle=spur;c.beginPath();c.moveTo(-.52,-.26);
    c.quadraticCurveTo(.12,-.32,.76,-.11);c.quadraticCurveTo(.22,-.04,-.21,.27);c.fill();
    c.restore();
    c.translate(x,y);c.rotate(.32*Math.sin(stride));
    c.fillStyle=spur;c.beginPath();c.ellipse(0,0,.37,.24,0,0,tau);c.fill();
    for(let j=-1;j<=1;j++){
      c.save();c.rotate(j*(.57+.17*Math.sin(stride)));
      bone(.05,0,.51,.09,.12);
      c.beginPath();c.moveTo(.4,0);c.quadraticCurveTo(.82,-.03,.92,.47);
      c.quadraticCurveTo(.72,.18,.41,.17);c.closePath();
      c.fillStyle='#eff9ff';c.fill();c.lineWidth=.022;c.strokeStyle='#587db1';c.stroke();c.restore();
    }
    c.restore();
  }

  // The head is a 13-pose Blender render. Interpolate adjacent views to avoid
  // stepping the mandible on high refresh rate displays.
  function pose(c,amount){
    const n=clamp(amount)*12,lo=Math.floor(n),hi=Math.min(12,lo+1);
    function blit(i){
      c.drawImage(poses,(i%4)*384,Math.floor(i/4)*288,384,288,-187.5,-154.625,375,281.25);
    }
    blit(lo);
    if(hi!==lo){c.save();c.globalAlpha=n-lo;blit(hi);c.restore()}
  }

  function face(c,r,unit,p,bank){
    const z=Math.max(unit*.008,r/55);
    c.scale(z,-z);
    // Long cheek filaments lag the skull while it banks.
    for(let side of [-1,1]){
      for(let i=0;i<6;i++){
        const y=side*(48+6*i),sway=22*Math.sin(27*p+.49*i+side);
        c.beginPath();c.moveTo(34,y*.47);
        c.bezierCurveTo(-45,y+sway,-78-i*12,y*.42-sway,-105-i*16,y+sway);
        c.quadraticCurveTo(-69,y*.34,34,y*.38);
        c.fillStyle=i%2?'#89c7ff9c':'#3361b6c9';c.fill();
        c.strokeStyle='#b1dcff9c';c.lineWidth=.9;c.stroke();
      }
    }
    c.rotate(.068*Math.sin(23*p));
    c.transform(1,bank*.08,0,1-.14*bank*bank,0,0);
    const turn=.5-.5*Math.cos(20*p+.25);
    if(poses.naturalWidth)pose(c,turn);
    else c.drawImage(head,-128,-116,320,220);
    c.save();
    if(poses.naturalWidth)c.translate(-turn*33,14-turn*26);
    const light=c.createRadialGradient(45,-22,0,45,-22,18);
    light.addColorStop(0,'#ebffff');light.addColorStop(.24,'#5effff9c');light.addColorStop(1,'#187bff00');
    c.fillStyle=light;c.fillRect(27,-40,36,36);
    c.restore();
    for(let side of [-1,1]){
      const wave=28*Math.sin(p*30+side);
      c.beginPath();c.moveTo(130-turn*39,-6-turn*19);
      c.bezierCurveTo(77,side*60,55,side*119+wave,-42,side*91);
      c.quadraticCurveTo(-105,side*74-wave,-208,side*102+wave);
      c.strokeStyle='#dcfbff';c.lineWidth=1.8;c.stroke();
    }
  }
  function flight(start, outgoing=false) {
    const canvas=document.createElement('canvas');
    canvas.id='omni-flight';canvas.setAttribute('aria-hidden','true');
    const c=canvas.getContext('2d');
    if(!c) return;
    const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio,1.65);
    canvas.width=w*dpr;canvas.height=h*dpr;
    c.scale(dpr,dpr);
    document.documentElement.append(canvas);
    const paintScales=scales(),unit=Math.min(43,Math.min(w,h)*.047);
    // Cubic spine in viewport coordinates. The last bend opens into a whip.
    const nodes=[
      [start.x,start.y],[start.x-.19,start.y-.035],[.035,.17],[.061,.53],
      [.087,.89],[.51,1.01],[.77,.84],
      [1.03,.67],[.964,.16],[.665,.14],
      [.366,.12],[.198,.5],[.42,.627],
      [.642,.754],[.99,.32],[1.52,.39]
    ];
    function point(v){
      const k=Math.max(0,v)*5,i=Math.min(4,Math.floor(k))*3,t=k-i/3,u=1-t;
      const a=nodes[i],b=nodes[i+1],m=nodes[i+2],e=nodes[i+3];
      const coord=j=>u*u*u*a[j]+3*u*u*t*b[j]+3*u*t*t*m[j]+t*t*t*e[j];
      return [coord(0)*w,coord(1)*h];
    }
    let time,raf;
    function stop(){cancelAnimationFrame(raf);canvas.remove();removeEventListener('pagehide',stop)}
    addEventListener('pagehide',stop);
    function draw(now){
      time ??= now;
      const p=clamp((now-time)/duration);
      if(p===1 || reduce.matches){
        if(outgoing && !reduce.matches) {
          // Keep the dark final frame until the destination is ready.
          setTimeout(stop,3500);
        } else stop();
        return;
      }
      c.clearRect(0,0,w,h);
      const s=p*1.28+p*p*.48;
      if(outgoing){
        c.fillStyle='rgba(6,7,10,'+smooth((p-.46)/.42)+')';c.fillRect(0,0,w,h);
      }
      const length=.68-.2*smooth((p-.55)/.39);
      const count=140;
      const spine=[];
      for(let i=-1;i<=count;i++){
        const u=i/count,v=s-u*length;
        if(v<0) break;
        const [x,y]=point(v);
        // Perspective projection of a depth wave running down the spine.
        const z=.19*Math.sin(11*v-.67)+.14*smooth((v-.68)/.18);
        const depth=1/(1-z);
        const size=unit*depth*(.075+.925*(1-u)**.71)*(.14+.86*smooth(v/.13));
        const bank=Math.sin(15*v-5*p);
        spine.push({x:x+(x-w/2)*z*.18,y:y+(y-h/2)*z*.18,size,bank});
      }
      // Cast a soft shadow across the page below the dragon.
      c.save();
      c.lineCap='round';c.lineJoin='round';
      for(let layer=1;layer<=3;layer++){
        c.strokeStyle='rgba(0,6,20,.12)';
        for(let j=1;j<spine.length;j+=8){
          c.beginPath();
          for(let i=j;i<Math.min(j+9,spine.length);i++){
            const m=spine[i];c.lineTo(m.x,m.y+unit*.48);
          }
          c.lineWidth=spine[j].size*(1.5+layer*.42);c.stroke();
        }
      }
      c.restore();
      for(let j=spine.length-1;j>0;j--){
        const {x,y,size:r,bank}=spine[j],next=spine[j-1];
        const dx=next.x-x,dy=next.y-y,L=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
        if(r<.01)continue;
        c.save();c.translate(x,y);c.rotate(angle);
        if(j===22||j===83)limb(c,r,p,1,j===83);
        if(j%3===0)fin(c,r,j,p,bank);
        const sun=.64*Math.cos(angle+.36)+.36*bank;
        paintScales(c,r,L,sun);
        if(j===19||j===81)limb(c,r,p,-1,j===81);
        if(j===count+1)fan(c,unit,p);
        if(j===1&&head.naturalWidth)face(c,r,unit,p,bank);
        c.restore();
      }
      c.globalCompositeOperation='lighter';
      for(let j=1;j<130;j++){
        const u=j/130,v=s-length*u;
        if(v<0)continue;
        const [x,y]=point(v),a=j*2.4+p*3,r=unit*(.8+.95*Math.sin(47*j)**2);
        c.fillStyle='rgba(139,211,255,'+((1-u)*.82)+')';
        c.beginPath();c.arc(x+r*Math.cos(a),y+r*Math.sin(a),.55+j%4*.42,0,tau);c.fill();
      }
      // A moving caustic breaks across the scale rows.
      for(let i=2;i<spine.length;i+=2){
        const m=spine[i],wave=Math.pow(.5+.5*Math.cos(i*.22-p*43),18);
        if(wave<.08)continue;
        c.fillStyle='rgba(85,179,255,'+wave*.48+')';
        c.beginPath();c.arc(m.x,m.y,1+wave*2,0,tau);c.fill();
      }
      // Leading pearl and its refracted light.
      if(s<1 && spine[1]){
        const [hx,hy]=point(s),[ax,ay]=point(s+.012);
        const tangent=Math.atan2(ay-hy,ax-hx);
        const distance=unit*(3.4+.46*Math.cos(20*p))*(.25+.75*smooth(s/.13));
        const x=spine[1].x+distance*Math.cos(tangent);
        const y=spine[1].y+distance*Math.sin(tangent);
        const radius=unit*.91;
        const glow=c.createRadialGradient(x,y,0,x,y,radius);
        glow.addColorStop(0,'#eeffff');glow.addColorStop(.14,'#70dfff');
        glow.addColorStop(.35,'#1996ff80');glow.addColorStop(1,'#0d4bff00');
        c.fillStyle=glow;c.fillRect(x-radius,y-radius,2*radius,2*radius);
        c.save();c.translate(x,y);c.rotate(7*p);
        for(let i=0;i<2;i++){
          c.rotate(1.1);c.strokeStyle='#8bdcffab';c.lineWidth=1;
          c.beginPath();c.ellipse(0,0,radius*.56,radius*.18,0,0,tau);c.stroke();
        }
        c.restore();
      }
      c.globalCompositeOperation='source-over';
      raf=requestAnimationFrame(draw);
    }
    draw(performance.now());
    return stop;
  }

  if(link){
    head.src='/work/long.svg?v=2';
    poses.src=atlasURL;
    const portrait=document.createElement('canvas');
    portrait.width=192;portrait.height=144;portrait.setAttribute('aria-hidden','true');
    const brush=portrait.getContext('2d');
    let progress=0,goal=0,request=0,previous=0;
    const still=()=>reduce.matches||window.motion185?.matches;
    function portraitFrame(t){
      request=0;
      if(!poses.naturalWidth||!brush)return;
      if(still())goal=0;
      const dt=previous?Math.min(64,t-previous):16;
      previous=t;
      progress+=(goal-progress)*(1-Math.exp(-dt/95));
      brush.setTransform(1,0,0,1,0,0);brush.clearRect(0,0,192,144);
      brush.translate(96,72);brush.scale(.51,.51);pose(brush,progress);
      if(Math.abs(goal-progress)>.002)request=requestAnimationFrame(portraitFrame);
    }
    function aim(value){
      goal=value;
      if(!request)request=requestAnimationFrame(portraitFrame);
    }
    if(brush)poses.decode().then(()=>{
      link.append(portrait);link.classList.add('sculpted');aim(0);
    }).catch(()=>{});
    link.addEventListener('pointermove',e=>{
      if(still())return;
      const box=link.getBoundingClientRect();
      const x=clamp((e.clientX-box.left)/box.width),y=clamp((e.clientY-box.top)/box.height);
      link.style.setProperty('--coil-x',(x-.5)*14+'deg');
      link.style.setProperty('--coil-y',(.5-y)*18+'deg');
      link.style.setProperty('--gem-x',(x-.5)*13+'px');
      aim(.2+.8*x);
    });
    link.addEventListener('focus',()=>aim(.65));
    const rest=()=>{
      aim(0);
      for(const prop of ['--coil-x','--coil-y','--gem-x'])link.style.removeProperty(prop);
    };
    for(const ev of ['pointerleave','pointercancel','blur'])link.addEventListener(ev,rest);
    addEventListener('pageshow',rest);
    let leaving=false;
    addEventListener('pageshow',()=>{leaving=false;link.style.removeProperty('opacity')});
    addEventListener('pageswap',e=>{
      if(e.viewTransition && leaving) link.style.opacity='0';
    });
    const warm=()=>{
      if(document.getElementById('warm-home'))return;
      const pre=document.createElement('link');
      pre.id='warm-home';pre.rel='prefetch';pre.href='/';document.head.append(pre);
    };
    link.addEventListener('pointerenter',warm);
    link.addEventListener('focus',warm);
    link.addEventListener('click',e=>{
      if(e.button||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||reduce.matches||window.motion185?.matches)return;
      if(leaving)return;
      const r=link.querySelector('img').getBoundingClientRect();
      const start={x:(r.x+r.width/2)/innerWidth,y:(r.y+r.height/2)/innerHeight,at:Date.now()};
      warm();
      if('onpagereveal' in window && 'onpageswap' in window && CSS.supports('view-transition-name: coil')){
        try{sessionStorage.setItem(key,JSON.stringify(start));leaving=true;return}catch{}
      }
      e.preventDefault();leaving=true;
      setTimeout(()=>{location.assign(link.href);leaving=false},duration-90);
      flight(start,true);
    });
    return;
  }
  // The flight is one-way. Ordinary and history navigations stay native.
  addEventListener('pageswap',e=>{
    if(e.viewTransition){
      e.viewTransition.ready.catch(()=>{});
      e.viewTransition.skipTransition();
    }
  });
  addEventListener('pagereveal',e=>{
    let start;
    try{start=JSON.parse(sessionStorage.getItem(key));sessionStorage.removeItem(key)}catch{}
    const vt=e.viewTransition;
    if(!vt)return;
    vt.ready.catch(()=>{});
    if(!start||Date.now()-start.at>12000||reduce.matches||!Number.isFinite(start.x)||!Number.isFinite(start.y)){
      vt.skipTransition();return;
    }
    head.src='/work/long.svg?v=2';
    poses.src=atlasURL;
    const root=document.documentElement;
    root.classList.add('coil-arrival');
    const stop=flight(start);
    vt.finished.finally(()=>{stop?.();root.classList.remove('coil-arrival')});
  });
})();
