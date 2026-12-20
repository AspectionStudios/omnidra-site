// Celestial Coil. The two pages share launch coordinates and a local frame cache.
(() => {
  const link = document.getElementById('omni-coil');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'omnidra-return-v1';
  const clamp = n => Math.max(0, Math.min(1,n));
  const smooth = n => clamp(n)**2 * (3-2*clamp(n));
  const head = new Image();
  const poses = new Image();
  const atlasURL='/work/coil-poses.webp';
  const hd = new Image();
  const duration = 2530;
  function loadDetail(){
    if(!reduce.matches && !navigator.connection?.saveData && !window.motion185?.matches)
      hd.src='/work/coil-hd.webp';
  }
  const tau = 2*Math.PI;

  // Bake curved, overlapping scale rows at different incident light angles.
  // Each texel sits on a cylindrical neck with a smaller enamel dome on top.
  const scaleMap = new Image();
  function warmScales(){
    if(scaleMap.src || reduce.matches || window.motion185?.matches || navigator.connection?.saveData)return;
    scaleMap.fetchPriority=link?'low':'high';
    scaleMap.src='/work/coil-scales.webp';
    scaleMap.decode?.().catch(()=>{});
  }
  // Request early only for a return flight. Keep the procedural path for cold caches.
  if(!link){
    try{
      const pending=JSON.parse(sessionStorage.getItem(key));
      if(pending && Date.now()-pending.at<12000 && !reduce.matches){
        warmScales();
        head.src='/work/coil-rest.webp';
        poses.src=atlasURL;
        loadDetail();
        for(const image of [poses,hd])if(image.src)image.decode?.().catch(()=>{});
      }
    }catch{}
  }
  // The hosted calendar owns the switch, even when opened by an old Work link.
  const diagnostic=link && document.getElementById('coil-status');
  let cacheState='Checking cache';
  const enabled=()=>diagnostic?.querySelector('button').getAttribute('aria-pressed')==='true';
  function status(label){
    if(!diagnostic)return;
    cacheState=label;
    diagnostic.querySelector('span').textContent=enabled()?'Dragon test · '+label:'Dragon test';
  }
  if(diagnostic){
    const toggle=diagnostic.querySelector('button');
    toggle.addEventListener('click',()=>{
      const on=!enabled();
      toggle.setAttribute('aria-pressed',String(on));
      toggle.textContent=on?'On':'Off';
      status(cacheState);
    });
    addEventListener('pageshow',()=>{diagnostic.hidden=false});
  }

  function report(run){
    const summary=[];
    const lines=['Omnidra / Dragon flight · D12',run.size,'Cache at launch · '+run.state];
    if(run.note)lines.push(run.note);
    const rows=run.rows;
    if(rows.length){
      const gaps=rows.slice(1).map((r,i)=>({...rows[i],gap:r.t-rows[i].t}));
      const ms=n=>n.toFixed(1)+' ms';
      for(const [label,from,to] of [['Full flight',0,1],['Launch',0,.20],['Tail strike',.75,.90],['Recoil & exit',.90,1]]){
        const group=gaps.filter(r=>r.p>=from&&r.p<to);
        lines.push('',label);
        if(!group.length){lines.push('No complete intervals');continue}
        const sorted=group.map(r=>r.gap).sort((a,b)=>a-b);
        const mid=Math.floor(sorted.length/2);
        const median=sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
        const worst=group.reduce((a,b)=>a.gap>b.gap?a:b);
        const hits=group.filter(r=>r.hit).length;
        summary.push([label,hits+'/'+group.length,median.toFixed(1),worst.gap.toFixed(1),group.filter(r=>r.gap>=50).length]);
        lines.push(hits+'/'+group.length+' cached · '+(group.length-hits)+' live',
          'Median '+ms(median)+' · worst '+ms(worst.gap),
          'Gaps ≥50 ms · '+group.filter(r=>r.gap>=50).length+' · worst after '+(worst.hit?'cache':'live draw')+' at '+(worst.p*100).toFixed(1)+'%');
      }
      lines.push('','Clock adjustment · '+ms(run.recovered));
      if(run.hidden)lines.push('Tab hidden during flight. Repeat in foreground.');
      if(run.resized)lines.push('Window changed size during flight.');
    }
    const box=document.createElement('dialog');
    box.id='coil-report';
    const add=(tag,text,parent=box)=>{
      const node=document.createElement(tag);
      node.textContent=text;
      parent.append(node);
      return node;
    };
    add('small','OMNIDRA  /  LOCAL DIAGNOSTICS  ·  D12');
    add('h2','Dragon flight').id='coil-title';
    box.setAttribute('aria-labelledby','coil-title');
    add('p',run.size+' · '+run.state);
    if(summary.length){
      const table=add('table','');
      table.setAttribute('aria-label','Animation callback gaps in milliseconds');
      const header=add('tr','',add('thead','',table));
      for(const label of ['Phase','Cached','Median','Worst','≥50 ms'])add('th',label,header);
      const body=add('tbody','',table);
      for(const values of summary){
        const row=add('tr','',body);
        values.forEach((v,i)=>add(i?'td':'th',v,row));
      }
      add('p','Callback gaps in ms · Results stay on this device.');
    }
    if(run.note)add('p',run.note);
    const details=add('details','');
    add('summary','Full timing report',details);
    const data=add('pre',lines.join('\n'),details);
    data.tabIndex=0;
    const copy=add('button','Copy report');
    copy.autofocus=true;
    copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(lines.join('\n'));copy.textContent='Copied'}
      catch{
        details.open=true;
        const range=document.createRange();
        range.selectNodeContents(data);
        const selection=getSelection();
        selection.removeAllRanges();selection.addRange(range);
        copy.textContent='Selected · copy manually';
      }
    };
    const again=add('a','Test again');
    again.href='/bay-calendar/?coil=diagnose&v=12';
    add('button','Close').onclick=()=>box.close();
    box.onclose=()=>box.remove();
    document.body.append(box);
    box.showModal();
  }

  // One origin-local, versioned sequence. PNG keeps transparent edges exact.
  const frames=152, prefix='omnidra-coil-frames-', version='8';
  const cacheName=s=>prefix+[version,s.w,s.h,s.dpr,s.x,s.y].join('-');
  const frameURL=i=>location.origin+'/work/.coil-frames/'+i;
  const limit=128*1024*1024;
  function viewport(){
    const w=innerWidth,h=innerHeight;
    return {w,h,dpr:Math.min(devicePixelRatio,3,Math.sqrt(5200000/(w*h)))};
  }
  function eligible(){
    return isSecureContext && !reduce.matches && !window.motion185?.matches &&
      !navigator.connection?.saveData && 'caches' in window && 'createImageBitmap' in window;
  }
  // A missing or late bitmap never blocks a frame. The procedural renderer
  // remains available through the whole flight, including mid-flight eviction.
  function playback(start){
    const {w,h,dpr}=viewport();
    if(!start.cached||start.w!==w||start.h!==h||start.dpr!==dpr||!eligible())return;
    const slots=new Map();
    // Decode a small launch reserve while the destination is being revealed.
    // Keep it through the exit. Account for all slots in the same pixel budget.
    const budget=(navigator.deviceMemory<=2?33:57)*1024*1024;
    const extra=Math.max(0,Math.min(10,Math.floor(budget/(4*w*h*dpr*dpr))-4));
    let cache,closed=false,first=0,lead=Math.min(extra,4),lastGrowth=0;
    function clear(){
      closed=true;
      for(const image of slots.values())image?.close();
      slots.clear();
    }
    async function read(i){
      slots.set(i,null);
      try{
        const response=await cache.match(frameURL(i));
        if(!response){clear();return}
        const blob=await response.blob();
        if(closed||!slots.has(i))return;
        const image=await createImageBitmap(blob);
        if(closed||!slots.has(i)){image.close();return}
        if(image.width!==Math.floor(w*dpr)||image.height!==Math.floor(h*dpr)){
          image.close();clear();return;
        }
        slots.set(i,image);
      }catch{clear()}
    }
    function at(i){
      if(closed)return;
      first=i;
      if(!cache)return;
      for(const [j,image] of slots)if(j<i){image?.close();slots.delete(j)}
      // Grow the window one slot at a time. A late frame gets a longer
      // runway too, avoiding a cycle of expensive live draws and late reads.
      if(i>=24 && i<120 && lead<extra && i-lastGrowth>=7){
        lead++;
        lastGrowth=i;
      }
      const end=Math.min(frames,i+4+lead);
      for(let j=i;j<end;j++)if(!slots.has(j))read(j);
      return slots.get(i);
    }
    const name=cacheName(start);
    Promise.resolve().then(()=>caches.has(name)).then(async found=>{
      if(!found||closed)return;
      cache=await caches.open(name);
      at(first);
    }).catch(clear);
    return {at,clear};
  }

  // On the calendar, wait for initial layout and yield to user input.
  function prepare(link){
    let timer,idle,prepared,session;
    let lastInput=0;
    const busy=()=>{lastInput=performance.now()};
    for(const event of ['pointerdown','keydown','scroll','wheel']){
      addEventListener(event,busy,{passive:true,capture:true});
    }
    function cancel(){
      clearTimeout(timer);
      if(idle)cancelIdleCallback(idle);
      session?.abort();
    }
    function plan(){
      cancel();
      status(reduce.matches||window.motion185?.matches?'Motion disabled':
        navigator.connection?.saveData?'Live · data saver':'Live · cache unavailable');
      if(!eligible()||document.hidden||!navigator.locks||!window.requestIdleCallback||
         !('onpagereveal' in window)||!CSS.supports('view-transition-name: coil'))return;
      status('Checking cache');
      timer=setTimeout(()=>{idle=requestIdleCallback(begin)},500);
    }
    function begin(){
      const size=viewport(),{w,h,dpr}=size;
      if(!eligible()||document.hidden)return;
      if(w*h*dpr*dpr>2100000)return status('Live · over 2.1 MP');
      if(w<800)return status('Live · narrow window');
      status('Live · launch position unavailable');
      const img=link.querySelector('img'),r=img.getBoundingClientRect();
      // Target the fully hovered head, independent of its current CSS tween.
      const transform=new DOMMatrix(getComputedStyle(img).transform);
      const x=Math.round((r.left+r.width/2-transform.e-7)*64)/64/w;
      const y=Math.round((r.top+r.height/2-transform.f+6)*64)/64/h;
      const start={...size,x,y};
      if(!r.width||!r.height||x<0||x>1||y<0||y>1)return;
      session=new AbortController();
      const {signal}=session;
      status('Preparing cache');
      bake(start,signal,()=>performance.now()-lastInput<450).then(ok=>{
        if(signal.aborted)return;
        if(ok)prepared=start;
        status(ok?'Cache ready':'Live · cache incomplete');
      }).catch(()=>{if(!signal.aborted)status('Live · cache unavailable')}); // Cache storage and quota can be denied.
    }
    addEventListener('pagehide',cancel);
    addEventListener('pageshow',plan);
    addEventListener('resize',plan);
    document.addEventListener('visibilitychange',plan);
    reduce.addEventListener('change',plan);
    window.motion185?.addEventListener('change',plan);
    plan();
    return start=>{
      cancel();
      if(diagnostic)diagnostic.hidden=true;
      if(enabled()){
        start.test=true;
        start.state=cacheState;
      }
      if(!prepared||!eligible())return;
      const {w,h,dpr}=viewport();
      if(prepared.w===w&&prepared.h===h&&prepared.dpr===dpr&&
         Math.hypot((prepared.x-start.x)*w,(prepared.y-start.y)*h)<10){
        Object.assign(start,prepared,{cached:true});
        if(start.test)start.state='Cache ready';
      }else if(start.test)start.state='Live · launch position or size changed';
    };
  }

  // A single writer across tabs. Resume an interrupted sequence from disk.
  // Use the same DOM Canvas and HTMLImageElement sources as live rendering.
  // Schedule one frame per idle slice, with at most one asynchronous PNG encode.
  function idleSlice(signal,busy){
    return new Promise((resolve,reject)=>{
      let ticket;
      function abort(){
        cancelIdleCallback(ticket);
        reject(signal.reason);
      }
      function check(deadline){
        if(busy()||deadline.timeRemaining()<5){ticket=requestIdleCallback(check);return}
        signal.removeEventListener('abort',abort);
        resolve();
      }
      signal.throwIfAborted();
      signal.addEventListener('abort',abort,{once:true});
      ticket=requestIdleCallback(check);
    });
  }
  async function bake(start,signal,busy){
    const name=cacheName(start);
    return navigator.locks.request(prefix,{ifAvailable:true},async lock=>{
      if(!lock||signal.aborted)return false;
      for(const old of await caches.keys())if(old.startsWith(prefix)&&old!==name)await caches.delete(old);
      const cache=await caches.open(name);
      const keys=new Set((await cache.keys()).map(r=>r.url));
      if(keys.size===frames)return true;
      const {quota,usage}=await navigator.storage.estimate();
      if(quota-usage<2*limit)return false;
      // Leave the initial page load alone, including calendar texture decode.
      await new Promise(resolve=>setTimeout(resolve,1400));
      signal.throwIfAborted();
      warmScales();
      await Promise.all([hd,poses,scaleMap].map(img=>img.decode()));
      if(hd.naturalWidth!==3072||scaleMap.naturalWidth!==2304||scaleMap.naturalHeight!==216)return false;
      const paint=flight(start,false,undefined,true);
      let bytes=0;
      for(let i=0;i<frames;i++){
        signal.throwIfAborted();
        const key=frameURL(i);
        if(keys.has(key)){
          bytes+=(await (await cache.match(key)).blob()).size;
          continue;
        }
        await idleSlice(signal,busy);
        if(!eligible()||signal.aborted||document.hidden)return false;
        const canvas=paint(i/frames);
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
        if(!blob||signal.aborted)return false;
        bytes+=blob.size;
        if(bytes>limit){await caches.delete(name);return false}
        await cache.put(key,new Response(blob));
        if(diagnostic&&!signal.aborted&&(i+1)%20===0)status('Preparing cache · '+(i+1)+'/'+frames);
        await new Promise(resolve=>setTimeout(resolve,16));
      }
      return true;
    });
  }
  let fanGrid;
  function renderScales(W,H,N){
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
        if(x/1.5<edge)continue;
        const a=Math.min(1,(x/1.5-edge)/31);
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
          const striation=4*Math.sin(74*a+8*b*b)+2*Math.sin(96*b);
          const base=(22+148*diffuse+shine+striation)*groove;
          const i=(y*W*N+k*W+x)*4;
          pixels.data[i]=base*.93+rim*102;
          pixels.data[i+1]=base*1.06+14+rim*151;
          pixels.data[i+2]=base+51+rim*210;
          pixels.data[i+3]=255;
        }
      }
    }
    ctx.putImageData(pixels,0,0);
    return atlas;
  }
  function scales() {
    const W=96,H=216,N=24;
    const atlas=scaleMap.naturalWidth===W*N && scaleMap.naturalHeight===H
      ? scaleMap : renderScales(W,H,N);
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
  // Each plume has a swept midrib and two independently shaded vanes.
  // Draw in local coordinates so the edge detail survives the lens pass.
  // Fixed affine sample grids. Keep all dependent products in their original
  // order and only tabulate the terms independent of pose and vane side.

  function makeFanGrid(){
    return Array.from({length:5},(_,k)=>{
      const width=13.5-k*.85;
      function grid(n,den){
        const rows=[];
        for(let i=0;i<n;i++){
          const t=i/den,s=Math.sin(t*Math.PI);
          rows.push({t,s,half:width*(s**.76)*(.48+t),next:Math.sin((t+.1)*Math.PI)});
        }
        return rows;
      }
      return {edge:grid(37,36),barbs:grid(48,49)};
    });
  }
  function fan(c,unit,p,impact,w,h){
    fanGrid ??= makeFanGrid();
    const reach=Math.max(w*.94,h*.76);
    const magnify=unit/38+(reach/156-unit/38)*impact;
    c.scale(magnify,magnify);
    for(const k of [-4,4,-3,3,-2,2,-1,1,0]){
      c.save();
      const angle=k*(.114+.048*impact)+.046*Math.sin(29*p+k*.55);
      c.rotate(angle);
      const len=156-12*Math.abs(k);
      const bend=14*Math.sin(p*23+k*.26)-k*.7;
      const {edge,barbs}=fanGrid[Math.abs(k)];
      const color=c.createLinearGradient(0,0,-len,0);
      const streak=.45+.23*Math.sin(k*.83+p*46);
      for(const [u,tint] of [[0,'#0b2044'],[streak*.5,'#457eba'],[streak,'#ecffff'],
        [streak+.095,'#8abbee'],[.86,'#35629e'],[1,'#bafaff']]) color.addColorStop(u,tint);
      for(const side of [-1,1]){
        c.beginPath();c.moveTo(3,0);
        for(let i=0;i<=36;i++){
          const {t,s,half}=edge[i];
          c.lineTo(-len*t,bend*s*t*1.8+side*half);
        }
        for(let i=36;i>=0;i--)c.lineTo(-len*i/36,bend*edge[i].s*edge[i].t*1.8);
        c.closePath();c.fillStyle=color;c.fill();
        c.save();c.clip();
        if(side===1){c.fillStyle='#071d4996';c.fillRect(-len,-42,len+4,84)}
        if(impact>.03){
          c.lineWidth=.24;
          for(let i=1;i<48;i++){
            const {t,s,half,next}=barbs[i],y=bend*s*t*1.8;
            c.strokeStyle=i%3?'#d6f6ff5e':'#103d766b';
            c.beginPath();c.moveTo(-len*t,y);
            c.quadraticCurveTo(-len*(t+.07),y+side*half*.85,
              -len*(t+.2),bend*next*(t+.1)*1.8+side*half*1.45);
            c.stroke();
          }
        }
        c.restore();
        c.strokeStyle=side<0?'#d2f9ff':'#538acc';c.lineWidth=.42;c.stroke();
      }
      c.restore();
    }
    // Layered silver coverts join the fan to the last vertebra.
    const guard=c.createLinearGradient(0,-7,0,8);
    ['#66a2dc','#ebfcff','#3d6ba5','#142c52','#6fa4db'].forEach((col,i)=>guard.addColorStop(i/4,col));
    for(let k=-2;k<=2;k++){
      c.save();c.rotate(k*.19);c.beginPath();c.moveTo(4,0);
      c.quadraticCurveTo(-9,-8,-27+Math.abs(k)*4,0);
      c.quadraticCurveTo(-7,8,4,0);c.fillStyle=guard;c.fill();
      c.strokeStyle='#a1ddff';c.lineWidth=.35;c.stroke();c.restore();
    }
  }

  function recoil(p){
    const phase=(p-.818)/.18;
    if(phase<0)return;
    // Damped kick plus a small secondary return, centered at contact.
    const u=phase*14, kick=u*Math.exp(1-u), settle=Math.sin(phase*10)*Math.exp(-phase*5);
    const root=document.documentElement;
    root.style.setProperty('--coil-recoil',
      'translate('+(-1.2*kick+.32*settle)+'%,'+(.75*kick)+'%) rotate('+(-.74*kick+.32*settle)+'deg) scale('+(1+.064*kick+.024*Math.abs(settle))+')');
  }
  function lens(c,w,h,p){
    const phase=(p-.818)/.18;
    if(phase<0||phase>.64)return;
    c.save();c.translate(w*.5,h*.5);c.rotate(-.37);
    c.globalCompositeOperation='lighter';
    const radius=Math.hypot(w,h)*(.08+.57*smooth(phase/.64));
    c.scale(1,.73);c.globalAlpha=.48*(1-phase/.64)**2;
    for(let j=0;j<36;j++){
      const a=j*2.4,dist=radius*(1+.34*Math.sin(j*13));
      c.rotate(a);
      c.lineWidth=1+(j%3)*.55;c.strokeStyle='#afdfff';
      c.beginPath();c.moveTo(dist,0);c.lineTo(dist*(1.02+.09*Math.sin(j*11)**2),0);c.stroke();
      c.rotate(-a);
    }
    c.restore();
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
    const sheet=hd.complete&&hd.naturalWidth===3072?hd:poses;
    const sw=sheet.naturalWidth/4,sh=sheet.naturalHeight/4;
    const n=clamp(amount)*12,lo=Math.floor(n),hi=Math.min(12,lo+1);
    function blit(i){
      c.drawImage(sheet,(i%4)*sw,Math.floor(i/4)*sh,sw,sh,-187.5,-154.625,375,281.25);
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
    const turn=poses.naturalWidth ? .5-.5*Math.cos(20*p+.25) : 0;
    if(poses.naturalWidth)pose(c,turn);
    else c.drawImage(head,-187.5,-154.625,375,281.25);
    c.save();
    c.translate(-turn*33,14-turn*26);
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
  function flight(start, outgoing=false, ready=Promise.resolve(), baking=false) {
    const {w,h,dpr}=baking?start:viewport();
    const canvas=document.createElement('canvas');
    canvas.width=w*dpr;canvas.height=h*dpr;
    if(!baking){
      canvas.id='omni-flight';canvas.setAttribute('aria-hidden','true');
    }
    const c=canvas.getContext('2d');
    if(!c)return;
    c.scale(dpr,dpr);
    c.imageSmoothingQuality="high";
    if(!baking)document.documentElement.append(canvas);
    let paintScales;
    const unit=Math.min(43,Math.min(w,h)*.047);
    const count=140;
    const joints=Array.from({length:count+2},(_,i)=>{
      const u=(i-1)/count;
      return {u,taper:.075+.925*(1-u)**.71,tip:smooth((u-.78)/.22)};
    });
    const trail=Array.from({length:130},(_,j)=>({
      u:j/130,r:unit*(.8+.95*Math.sin(47*j)**2),
      tint:'rgba(139,211,255,'+((1-j/130)*.82)+')'
    }));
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
    if(baking)return p=>{paint(p);return canvas};
    const replay=!outgoing?playback(start):null;
    const run=start.run;
    if(run){
      document.addEventListener('visibilitychange',markVisibility);
      run.size=w+' × '+h+' CSS · '+canvas.width+' × '+canvas.height+' render';
      if(start.cached&&!replay)run.note='Live · destination size or eligibility changed';
    }
    let time,previous,gate;
    let recovered=0;
    let raf;
    function markVisibility(){run.hidden ||= document.hidden}
    function stop(){
      if(run)document.removeEventListener('visibilitychange',markVisibility);
      replay?.clear();
      document.documentElement.style.removeProperty('--coil-recoil');
      cancelAnimationFrame(raf);
      canvas.remove();
      removeEventListener('pagehide',stop);
    }
    addEventListener('pagehide',stop);
    function draw(now){
      // A decoded-image callback can run after the timestamp of the next
      // animation frame. Use one monotonic animation clock from reveal onward.
      // The reveal and dragon share a clock. Recover a bounded amount
      // of lost launch time if the browser stalls during the first paint.
      if(time===undefined){
        time=now;
        if(gate && gate.playState==='running')gate.currentTime=0;
      }
      now=Math.max(now,previous??time);
      if(gate && gate.playState==='running' && !document.hidden && recovered<600){
        const gap=now-(previous??now);
        if(gap>85 && now-time<duration && (now-time<duration*.32 || previous-time>=duration*.76)){
          const lost=Math.min(gap-40,600-recovered);
          time+=lost;
          recovered+=lost;
          gate.currentTime=now-time;
        }
      }
      previous=now;
      const p=clamp((now-time)/duration);
      if(run){
        run.recovered=recovered;
        run.hidden ||= document.hidden;
        run.resized ||= innerWidth!==w||innerHeight!==h;
        run.rows.push({p,t:performance.now()});
      }
      if(p===1 || reduce.matches){
        if(outgoing && !reduce.matches) {
          // Keep the dark final frame until the destination is ready.
          setTimeout(stop,3500);
        } else stop();
        return;
      }
      recoil(p);
      const frame=replay?.at(Math.floor(p*frames));
      if(run)run.rows[run.rows.length-1].hit=!!frame;
      if(frame){
        c.save();c.resetTransform();
        c.clearRect(0,0,canvas.width,canvas.height);
        c.drawImage(frame,0,0);
        c.restore();
      }else paint(p);
      raf=requestAnimationFrame(draw);
    }
    function paint(p){
      c.clearRect(0,0,w,h);
      const s=p*1.28+p*p*.48;
      if(outgoing){
        c.fillStyle='rgba(6,7,10,'+smooth((p-.46)/.42)+')';c.fillRect(0,0,w,h);
      }
      const length=.68-.2*smooth((p-.55)/.39);
      // Wind up, drive the last few joints toward the lens, then peel off.
      const attack=smooth((p-.747)/.076);
      const release=smooth((p-.825)/.075);
      const impact=attack*(1-release);
      const spine=[];
      for(let i=-1;i<=count;i++){
        const {u,taper,tip}=joints[i+1],v=s-u*length;
        if(v<0) break;
        const [x,y]=point(v);
        // Perspective projection of a depth wave running down the spine.
        const z=.19*Math.sin(11*v-.67)+.14*smooth((v-.68)/.18);
        const depth=1/(1-z);
        const size=unit*depth*taper*(.14+.86*smooth(v/.13));
        const bank=Math.sin(15*v-5*p);
        const shift=impact*tip;
        spine.push({x:x+(x-w/2)*z*.18+shift*w*.08,
          y:y+(y-h/2)*z*.18-shift*h*.16,
          size:size*(1+shift*9),bank});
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
        paintScales ??= scales();
        paintScales(c,r,L,sun);
        if(j===19||j===81)limb(c,r,p,-1,j===81);

        if(j===1&&(head.naturalWidth||poses.naturalWidth))face(c,r,unit,p,bank);
        c.restore();
      }
      c.globalCompositeOperation='lighter';
      for(let j=1;j<130;j++){
        const {u,r,tint}=trail[j],v=s-length*u;
        if(v<0)continue;
        const [x,y]=point(v),a=j*2.4+p*3;
        c.fillStyle=tint;
        c.beginPath();c.arc(x+r*Math.cos(a),y+r*Math.sin(a),.55+j%4*.42,0,tau);c.fill();
      }
      if(spine.length===count+2){
        const tip=spine[count+1],prev=spine[count];
        const angle=Math.atan2(prev.y-tip.y,prev.x-tip.x);
        // Cross the actual lens center regardless of viewport aspect.
        const aim=Math.atan2(tip.y-h*.5,tip.x-w*.5);
        const correction=Math.atan2(Math.sin(aim-angle),Math.cos(aim-angle));
        const snap=smooth((p-.80)/.017)*(1-smooth((p-.826)/.039))*
          (correction+19*(p-.818));
        c.save();
        c.globalCompositeOperation='source-over';
        c.translate(tip.x,tip.y);c.rotate(angle+snap);
        fan(c,unit,p,impact,w,h);
        c.restore();
      }
      lens(c,w,h,p);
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
    }
    // Start on a frame boundary after reveal. Do not bake a full texture
    // synchronously while its cached WebP is still being decoded.
    const texture=scaleMap.src && scaleMap.decode
      ? Promise.race([scaleMap.decode().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,150))])
      : Promise.resolve();
    Promise.all([ready,texture]).then(()=>{
      if(!canvas.isConnected)return;
      if(!outgoing)gate=document.getAnimations?.().find(a=>a.animationName==='open-gate');
      raf=requestAnimationFrame(draw);
    },stop);
    return stop;
  }

  if(link){
    const attachCache=prepare(link);
    head.src='/work/coil-rest.webp';
    poses.src=atlasURL;
    loadDetail();
    if(!('onpagereveal' in window))warmScales();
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
      // Paint before hiding the matching still, even on the first animation frame.
      portraitFrame(performance.now());
      link.append(portrait);
      link.classList.add('sculpted');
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
      warmScales();
      if(document.getElementById('warm-home'))return;
      const pre=document.createElement('link');
      pre.id='warm-home';pre.rel='prefetch';pre.href=link.href;document.head.append(pre);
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
        try{attachCache(start);sessionStorage.setItem(key,JSON.stringify(start));leaving=true;return}catch{}
      }
      e.preventDefault();leaving=true;
      setTimeout(()=>{location.assign(link.href);leaving=false},duration-90);
      flight(start,true);
    });
    return;
  }
  // A release-specific return URL fetches the matching player even if an older
  // homepage is cached. Restore the public URL without another navigation.
  if(location.search==='?flight=12'){
    addEventListener('pageshow',()=>{
      if(location.search==='?flight=12')history.replaceState(history.state,'','/'+location.hash);
    },{once:true});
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
    if(start && typeof start==="object")delete start.run;
    if(start?.test===true && Date.now()-start.at<=12000){
      start.run={rows:[],state:start.state,size:'No flight samples'};
      if(!vt){
        start.run.note='Browser skipped the page transition.';
        addEventListener('pageshow',()=>report(start.run),{once:true});
      }
    }
    if(!vt)return;
    vt.ready.catch(()=>{});
    if(!start||Date.now()-start.at>12000||reduce.matches||!Number.isFinite(start.x)||!Number.isFinite(start.y)){
      vt.skipTransition();return;
    }
    if(!head.src)head.src='/work/coil-rest.webp';
    if(!poses.src)poses.src=atlasURL;
    if(!hd.src)loadDetail();
    const root=document.documentElement;
    root.classList.add('coil-arrival');
    const stop=flight(start,false,vt.ready);
    vt.finished.finally(()=>{
      stop?.();root.classList.remove('coil-arrival');
      if(start.run){
        if(!start.run.rows.length||start.run.rows.at(-1).p<.98)start.run.note='Transition ended early.';
        requestAnimationFrame(()=>report(start.run));
      }
    });
  });
})();
