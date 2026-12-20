// Celestial Coil. The two pages share only the launch coordinates.
(() => {
  const link = document.getElementById('omni-coil');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'omnidra-return-v1';
  const clamp = n => Math.max(0, Math.min(1,n));
  const smooth = n => clamp(n)**2 * (3-2*clamp(n));
  const head = new Image();
  const duration = 2350;
  const tau = 2*Math.PI;

  // A fluted silver cross section, with offset rows of overlapping scales.
  function plate() {
    const tile = document.createElement('canvas');
    tile.width=96;tile.height=144;
    const g=tile.getContext('2d');
    const silver=g.createLinearGradient(0,0,0,144);
    ['#ecffff','#4988c5','#213b6e','#6599cd','#d3ebfb','#ffffff','#729add','#2a4471','#95b9de','#d8f6ff','#345388']
      .forEach((color,i)=>silver.addColorStop(i/10,color));
    g.fillStyle=silver;
    g.beginPath();g.moveTo(96,0);g.lineTo(36,0);g.quadraticCurveTo(-26,72,36,144);g.lineTo(96,144);g.fill();
    for(let j=0;j<8;j++){
      const x=24+(j%2)*16,y=18*j;
      g.beginPath();g.moveTo(x+38,y);g.quadraticCurveTo(x-6,y-4,x-12,y+9);
      g.quadraticCurveTo(x+2,y+22,x+38,y+18);
      g.fillStyle=silver;g.fill();g.strokeStyle='#16355799';g.lineWidth=1.7;g.stroke();
      g.beginPath();g.moveTo(x-10,y+9);g.quadraticCurveTo(x+2,y+4,x+28,y+5);
      g.strokeStyle='#eaffffbf';g.stroke();
    }
    return tile;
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
    const tile=plate(),unit=Math.min(43,Math.min(w,h)*.047);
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
      const count=156;
      const spine=[];
      for(let i=-1;i<=count;i++){
        const u=i/count,v=s-u*length;
        if(v<0) break;
        const [x,y]=point(v);
        const depth=.9+.24*Math.sin(10*v-.46)+.17*smooth((v-.69)/.16);
        const size=unit*depth*(.08+.92*(1-u)**.72)*(.15+.85*smooth(v/.134));
        spine.push({x,y,size});
      }
      for(let j=spine.length-1;j>0;j--){
        const {x,y,size:r}=spine[j],next=spine[j-1];
        const dx=next.x-x,dy=next.y-y,L=Math.hypot(dx,dy);
        c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx));
        // Dorsal edge faces out along the counterclockwise arc.
        if(j%3===0){
          const f=r*(1.49+.16*Math.sin(j*.4+p*10));
          c.beginPath();c.moveTo(0,r*.76);c.quadraticCurveTo(-r*.77,f,-r*1.64,f);
          c.quadraticCurveTo(-r*.78,r*.95,-r*.59,r*.73);
          const fin=c.createLinearGradient(0,r*.76,0,f);
          fin.addColorStop(0,'#28529c');fin.addColorStop(1,'#cafaff');c.fillStyle=fin;c.fill();
          c.strokeStyle='#a6daff';c.lineWidth=.85;c.stroke();
        }
        const width=Math.max(r*1.18,L*2.65);
        c.drawImage(tile,-width*.49,-r,width,2*r);
        if(j===count+1){
          const f=unit*.027;
          c.scale(f,f);
          for(let k=-2;k<=2;k++){
            const tip=k*17+12*Math.sin(24*p);
            c.beginPath();c.moveTo(6,0);c.quadraticCurveTo(-40,tip*.8-14,-125+22*Math.abs(k),tip);
            c.quadraticCurveTo(-48,tip*.5+13,3,3);
            c.fillStyle=k%2?'#69a9ed':'#cbeeff';c.fill();
          }
        }
        if(j===1&&head.naturalWidth){
          const z=Math.max(unit*.008,r/55);
          c.scale(z,-z);
          c.drawImage(head,-128,-116,320,220);
        }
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
      // Leading pearl and its refracted light.
      if(s<1){
        const [x,y]=point(s+.035);
        const radius=unit*.91;
        const glow=c.createRadialGradient(x,y,0,x,y,radius);
        glow.addColorStop(0,'#eeffff');glow.addColorStop(.14,'#70dfff');
        glow.addColorStop(.35,'#1996ff80');glow.addColorStop(1,'#0d4bff00');
        c.fillStyle=glow;c.fillRect(x-radius,y-radius,2*radius,2*radius);
      }
      c.globalCompositeOperation='source-over';
      raf=requestAnimationFrame(draw);
    }
    draw(performance.now());
    return stop;
  }

  if(link){
    head.src='/work/long.svg';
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
    head.src='/work/long.svg';
    const root=document.documentElement;
    root.classList.add('coil-arrival');
    const stop=flight(start);
    vt.finished.finally(()=>{stop?.();root.classList.remove('coil-arrival')});
  });
})();
