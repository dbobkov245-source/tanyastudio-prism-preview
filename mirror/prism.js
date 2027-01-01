(() => {
  'use strict';
  const $=(s,root=document)=>root.querySelector(s);
  const all=(s,root=document)=>Array.from(root.querySelectorAll(s));
  const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
  const smooth=(a,b,n)=>{const k=clamp((n-a)/(b-a));return k*k*(3-2*k);};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const narrow=matchMedia('(max-width:760px), (max-width:930px) and (orientation:portrait)');
  const nav=$('#nav'), menu=$('#menu'), hero=$('.hero'), intro=$('.prologue');
  const service=$('#services'), pair=$('.pair'), copy=$('.hero-copy'), art=$('.sculpture');
  const booking=$('#booking'), chat=$('#chat'), viewer=$('#viewer');
  const prices={hair:$('#prices-hair'),nails:$('#prices-nails')};
  const openingControls=all('.explore,.art-tools');
  const modal=()=>$('dialog[open]');
  function expandMenu(open){
    nav.classList.toggle('expanded',open);
    menu.setAttribute('aria-expanded',open);
    menu.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');
  }
  menu.onclick=()=>expandMenu(!nav.classList.contains('expanded'));
  document.addEventListener('pointerdown',e=>{if(!nav.contains(e.target)) expandMenu(false);});
  document.addEventListener('focusin',e=>{if(!nav.contains(e.target)) expandMenu(false);});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&nav.classList.contains('expanded')){expandMenu(false);menu.focus();}
  });
  matchMedia('(max-width:930px)').addEventListener('change',()=>expandMenu(false));
  function show(panel) {
    expandMenu(false);
    if(modal()!==panel) {
      modal()?.close();
      panel.showModal();
    }
    panel.scrollTop=0;
    updateMirror();
  }
  all('dialog').forEach(panel=>{
    $('.close',panel).onclick=()=>panel.close();
    panel.addEventListener('close',()=>updateMirror());
    panel.addEventListener('click',e=>{
      if(e.target!==panel)return;
      const r=panel.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom||panel===viewer)panel.close();
    });
  });

  // The booking preview and its totals read from the very same 64 visible price rows.
  const choice=$('#choice'), quote=$('#quote');
  const rows={};
  let person='hair';
  for(const [key,group] of Object.entries(prices)){
    rows[key]=all('li',group).map((row,i)=>{
      const name=$('span',row), label=name.textContent;
      const button=document.createElement('button');
      button.textContent=label;
      button.title='Выбрать услугу';
      button.setAttribute('aria-haspopup','dialog');
      button.onclick=()=>book(key,i);
      name.replaceChildren(button);
      return {label,category:row.parentElement.previousElementSibling.textContent,
        price:$('b',row).textContent,time:$('small',row)?.textContent};
    });
    group.addEventListener('toggle',requestScroll);
  }
  // Only unrevealed rows are observed. Closed details enter naturally when expanded.
  function revealPrices(){
    if(reduced.matches || typeof IntersectionObserver!=='function')return;
    const section=$('#prices');
    const observer=new IntersectionObserver(entries=>{
      const incoming=entries.filter(entry=>entry.isIntersecting && entry.boundingClientRect.height>0)
        .sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top);
      incoming.forEach(({target:row},i)=>{
        if(!row.classList.contains('price-wait'))return;
        observer.unobserve(row);
        const position=Array.from(row.parentElement.children).indexOf(row);
        row.style.setProperty('--row-delay',Math.min(Math.max(i,position),5)*85+'ms');
        row.classList.replace('price-wait','price-enter');
      });
    },{threshold:.15,rootMargin:'0px 0px -'+Math.max(80,Math.round(window.innerHeight*.13))+'px 0px'});
    for(const row of all('.price-list li',section)){
      observer.observe(row);
      row.classList.add('price-wait');
    }
    function finish(row){
      if(!row)return;
      observer.unobserve(row);
      row.classList.remove('price-enter','price-wait');
      row.style.removeProperty('--row-delay');
    }
    section.addEventListener('focusin',event=>finish(event.target.closest('.price-list li')));
    section.addEventListener('animationend',event=>{
      if(event.animationName==='price-arrival')finish(event.target.closest('li'));
    });
    reduced.addEventListener('change',()=>{
      observer.disconnect();
      all('.price-wait,.price-enter',section).forEach(finish);
    },{once:true});
  }
  revealPrices();

  function total(){
    const item=rows[person][choice.selectedIndex];
    quote.textContent=[item.price,item.time].filter(Boolean).join(' · ');
  }
  choice.onchange=total;
  function selectPerson(key,index=0) {
    person=key;
    for(const btn of all('[data-person]'))btn.setAttribute('aria-pressed',btn.dataset.person===key);
    choice.replaceChildren();
    let category;
    rows[key].forEach(({label,category:name},i)=>{
      if(name!==category?.label) {
        category=document.createElement('optgroup');
        category.label=name;
        choice.append(category);
      }
      category.append(new Option(label,String(i)));
    });
    choice.selectedIndex=index;
    total();
  }
  function book(key,index){
    selectPerson(key||'hair',index);
    show(booking);
  }
  all('[data-person]').forEach(btn=>btn.onclick=()=>selectPerson(btn.dataset.person));
  function openPrice(hash) {
    if(hash==='#prices'||hash==='#prices-hair'||hash==='#coloring')prices.hair.open=true;
    if(hash==='#prices-nails')prices.nails.open=true;
  }
  openPrice(location.hash);
  window.addEventListener('hashchange',()=>openPrice(location.hash));
  document.addEventListener('click',e=>{
    const el=e.target.closest('a,button');
    if(!el||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    if(el.matches('a')) expandMenu(false);
    if(el.hasAttribute('data-book')){
      e.preventDefault();
      book(el.dataset.book);
    }else if(el.hasAttribute('data-chat')){
      show(chat);
    }else if(el.matches('a[href^="#"]')){
      modal()?.close();
      openPrice(el.hash);
      if(el.hash==='#works') filter(el.dataset.gallery||'all');
    }
  });

  // Finite set of original images. Wrapping coordinates are continuous while dragging.
  const stage=$('.stage'), works=$('#works'), slides=all('.stage>a'), zoom=$('.view-image img');
  let list=slides, target=0, current=0, step=1, galleryFrame=0, lastFrame=0, curve=1;
  let drag=null, moved=false;
  const wrap=(n,len=list.length)=>((n%len)+len)%len;
  function offset(i,pos){
    if(list.length===2)return i-pos;
    return wrap(i-pos+list.length/2)-list.length/2;
  }
  function positionSlides(){
    const stride=narrow.matches ? .87 : .945;
    list.forEach((slide,i)=>{
      const d=offset(i,current), a=Math.abs(d);
      if(narrow.matches&&a>1.9){slide.style.visibility="hidden";return;}
      const x=d*(stride-.065*Math.min(2,a))*(.79+.21*curve);
      const y=3.9*Math.pow(a,1.65)+(1-curve)*16*a;
      const rotation=d*(5.3+6*(1-curve));
      slide.style.zIndex=String(100-Math.round(a*10));
      slide.style.visibility=a>3.12?'hidden':'visible';
      slide.style.opacity=String(clamp(3.15-a));
      slide.style.transform='translate3d('+x*100+'%,'+y+'%,'+(-72*a)+'px) rotateZ('+rotation+'deg) rotateY('+(-d*9)+'deg) scale('+(1-Math.min(.23,.079*a))+')';
    });
  }
  function galleryTick(now){
    galleryFrame=0;
    if(document.hidden||stage.getBoundingClientRect().bottom<0||stage.getBoundingClientRect().top>innerHeight)current=target;
    const dt=clamp(now-lastFrame,8,50);
    lastFrame=now;
    current+=(target-current)*(1-Math.exp(-dt/104));
    if(reduced.matches||Math.abs(current-target)<.001)current=target;
    positionSlides();
    if(current!==target)galleryFrame=requestAnimationFrame(galleryTick);
  }
  function pick(n,instant=false){
    target=list.length===2?wrap(n):n;
    const active=list[wrap(target)];
    list.forEach(slide=>{
      const selected=slide===active;
      slide.classList.toggle('active',selected);
      slide.tabIndex=selected?0:-1;
      slide.setAttribute('aria-label',(selected?'Увеличить. ':'Показать. ')+slide.dataset.caption);
    });
    all('.caption').forEach(el=>el.textContent=active.dataset.caption);
    all('.counter').forEach(el=>el.textContent=String(wrap(target)+1).padStart(2,'0')+' / '+String(list.length).padStart(2,'0'));
    if(viewer.open){
      zoom.src=active.href;
      zoom.alt=$('img',active).alt;
      $('[data-book]',viewer).dataset.book=active.dataset.type;
      if(!reduced.matches)zoom.animate([{opacity:.5,transform:'scale(.985)'},{opacity:1,transform:'none'}],{duration:300});
    }
    if(instant||reduced.matches){current=target;positionSlides();}
    else if(!galleryFrame){lastFrame=performance.now();galleryFrame=requestAnimationFrame(galleryTick);}
  }
  function filter(kind){
    list=slides.filter(s=>kind==='all'||s.dataset.type===kind);
    slides.forEach(s=>{s.hidden=!list.includes(s);});
    all('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===kind));
    pick(0,true);
    if(!reduced.matches)stage.animate([{opacity:.45,transform:'scale(.96)'},{opacity:1,transform:'none'}],{duration:480,easing:'cubic-bezier(.2,.8,.2,1)'});
  }
  all('[data-filter]').forEach(b=>b.onclick=()=>filter(b.dataset.filter));
  for(const slide of slides) {
    slide.draggable=false;
    slide.insertAdjacentHTML('beforeend','<span class="zoom-mark"><svg class="ico"><use href="#expand"/></svg></span>');
    slide.onclick=e=>{
      e.preventDefault();
      if(moved&&e.detail)return;
      const diff=offset(list.indexOf(slide),target);
      if(diff!==0)pick(target+diff);
      else{show(viewer);pick(target,true);}
    };
  }
  for(const scope of [works,viewer]){
    $('.prev',scope).onclick=()=>pick(target-1);
    $('.next',scope).onclick=()=>pick(target+1);
    scope.addEventListener('keydown',e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();
        pick(target+(e.key==='ArrowRight'?1:-1));
        if(e.target.matches('.stage a'))list[wrap(target)].focus({preventScroll:true});
      }
      if(e.key==='Enter'&&e.target===stage){show(viewer);pick(target,true);}
    });
  }
  for(const region of [stage,$('.view-image')]){
    region.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      moved=false;
      step=list[0].offsetWidth*.82;
      drag={x:e.clientX,y:e.clientY,start:current,id:e.pointerId};
    });
    region.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const dx=drag.x-e.clientX;
      if(!moved&&Math.abs(dx)<8)return;
      if(!moved&&Math.abs(e.clientY-drag.y)>Math.abs(dx)){drag=null;return;}
      if(!moved){
        region.setPointerCapture(e.pointerId);
        moved=true;
        stage.classList.add('dragging');
        cancelAnimationFrame(galleryFrame);
        galleryFrame=0;
      }
      if(region===stage&&!reduced.matches){
        const value=drag.start+dx/step;
        current=list.length===2?clamp(value,-.2,1.2):value;
        positionSlides();
      }
    });
    const finish=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      if(moved){
        const dx=(drag.x-e.clientX)/step;
        const delta=Math.abs(dx)<.13||e.type==='pointercancel'?0:Math.sign(dx)*Math.max(1,Math.round(Math.abs(dx)));
        pick(target+delta);
      }
      drag=null;
      stage.classList.remove('dragging');
    };
    region.addEventListener('pointerup',finish);
    region.addEventListener('pointercancel',finish);
  }
  stage.classList.add('live-gallery');
  pick(0,true);

  // One render loop, including palette transitions. It sleeps outside the visible opening.
  const canvas=$('#glass'),pause=$('#pause'),looks=all('[data-look]');
  const lite=matchMedia('(pointer:coarse)').matches||innerWidth<800||navigator.connection?.saveData;
  let renderer=null,failed=false,paused=false,visible=false,frame=0,prev=0;
  let t=0,turnX=0,turnY=0,wantX=0,wantY=0,selection=0,reflection=0,progress=0,needsPaint=true;
  let mobileTarget=0, quality=1, slowFrames=0;
  let images=null,loading=false,lastLook=0;
  // file:// images have opaque origins in some browsers. Decode local byte copies there.
  async function prepare(){
    loading=true;
    try{
      if(location.protocol==='file:'&&!window.mirrorTextures){
        await new Promise((resolve,reject)=>{
          const script=document.createElement('script');
          script.onload=resolve;script.onerror=reject;script.src='textures.js';
          document.head.append(script);
        });
      }
      images=await Promise.all(looks.map(async (item,i)=>{
        const img=new Image();
        img.src=window.mirrorTextures?.[i]||$('img',item).src;
        await img.decode();
        return img;
      }));
      updateMirror();
    }catch(error){fallback();}
  }
  if(location.protocol==='https:'&&location.pathname.endsWith('/mirror/')){
    const link=document.createElement('a');
    link.href='../';link.textContent='Версия с цветком';link.className='line-link';
    $('footer').append(link);
  }
  const poster=$('.poster');
  function pauseLabel(){
    pause.classList.toggle('still',paused);
    pause.title=paused?'Продолжить анимацию':'Остановить анимацию';
    pause.setAttribute('aria-label',pause.title);
  }
  pauseLabel();
  function fallback(){
    failed=true;
    renderer=null;
    art.classList.remove('live');
    pause.hidden=true;
    cancelAnimationFrame(frame);frame=0;
  }
  function sizeCanvas(){
    if(!renderer)return;
    const scale=Math.min(devicePixelRatio,lite?1.6:1.45);
    renderer.resize(Math.min(lite?720:1260,art.offsetWidth*scale)*quality);
    needsPaint=true;
  }
  const travel=p=>smooth(.035,.275,p)+smooth(.33,.59,p);
  function paint(now){
    frame=0;
    if(!visible||document.hidden||reduced.matches||failed||modal())return;
    if(!images){if(!loading)prepare();return;}
    if(!renderer){
      try{
        renderer=window.makeMirror(canvas,lite,images);
        if(!renderer){fallback();return;}
        sizeCanvas();
      }catch(error){console.warn('Статичный режим',error);fallback();return;}
    }
    // Draw up to 30 fps during a swipe, 20 fps at rest on phones.
    const scrolling=narrow.matches&&Math.abs(mobileTarget-progress)>.002;
    const interval=lite?(scrolling?32:49):30;
    if(!needsPaint&&prev&&now-prev<interval){
      frame=requestAnimationFrame(paint);return;
    }
    if(lite&&prev&&quality===1){
      slowFrames=now-prev>72?slowFrames+1:Math.max(0,slowFrames-1);
      if(slowFrames>=7){quality=.79;sizeCanvas();}
    }
    const dt=prev?clamp((now-prev)/1000,0,.08):.016;
    prev=now;
    if(!paused){
      t+=dt;
      // A reversible camera move, independent of idle time and touch velocity.
      if(narrow.matches)progress+=scrolling?(mobileTarget-progress)*(1-Math.exp(-dt*24)):mobileTarget-progress;
      turnX+=(wantX-turnX)*(1-Math.exp(-dt*4.5));
      turnY+=(wantY-turnY)*(1-Math.exp(-dt*4.5));
    }
    // Sweep first across the manicure, then across the updo before the services arrive.
    const turn=travel(progress);
    const goal=selection+turn;
    reflection=paused?goal:reflection+(goal-reflection)*(1-Math.exp(-dt*16));
    if(Math.abs(goal-reflection)<.002)reflection=goal;
    const active=wrap(Math.round(reflection),looks.length);
    if(lastLook!==active){
      lastLook=active;
      looks.forEach((button,i)=>button.setAttribute('aria-pressed',i===active));
    }
    renderer.draw(t,progress,turnX,turnY,wrap(reflection,looks.length));
    art.classList.add('live');
    needsPaint=false;
    if(!paused)frame=requestAnimationFrame(paint);
  }
  function updateMirror(){
    pause.hidden=failed||reduced.matches;
    if(reduced.matches)art.classList.remove('live');
    if(!visible||document.hidden||reduced.matches||failed||modal()){
      cancelAnimationFrame(frame);
      frame=0;prev=0;
    }else if(!frame&&(!paused||(renderer&&needsPaint))){
      frame=requestAnimationFrame(paint);
    }
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback();});
  canvas.addEventListener('webglcontextrestored',()=>{failed=false;needsPaint=true;updateMirror();});
  document.addEventListener('visibilitychange',updateMirror);
  looks.forEach((button,i)=>button.onclick=()=>{
    selection=i-travel(progress);
    reflection=i+wrap(reflection-i+1.5,3)-1.5;
    lastLook=i;
    poster.src=$('img',button).src;
    looks.forEach((item,n)=>item.setAttribute('aria-pressed',i===n));
    needsPaint=true;
    updateMirror();
  });
  pause.onclick=()=>{
    paused=!paused;
    if(paused){
      cancelAnimationFrame(frame);
      frame=0;prev=0;
    }
    pauseLabel();
    updateMirror();
  };
  function aim(e){
    if(reduced.matches||paused||!visible||e.pointerType==='touch')return;
    const rect=art.getBoundingClientRect();
    wantX=clamp((e.clientX-rect.left)/rect.width*2-1,-1,1);
    wantY=clamp((rect.top-e.clientY)/rect.height*2+1,-1,1);
  }
  hero.addEventListener('pointermove',aim,{passive:true});
  hero.addEventListener('pointerdown',aim,{passive:true});
  hero.addEventListener('pointerleave',()=>{wantX=wantY=0;});

  // A scroll sample is also taken after direct links and details expansion.
  const serviceImages=all('.service img');
  const portraits=all('.portrait img'), space=$('.interior img'), echo=$('.echo');
  const categoryLinks=all('.switch a'),priceSection=$('#prices'),chatButton=$('.chat-fab');
  let scrollFrame=0;
  function requestScroll(){
    if(!scrollFrame)scrollFrame=requestAnimationFrame(scene);
  }
  function scene(){
    scrollFrame=0;
    const vh=innerHeight, still=reduced.matches, small=narrow.matches;
    const area=intro.getBoundingClientRect(), sr=service.getBoundingClientRect();
    const height=hero.offsetHeight;
    const distance=Math.max(0,-area.top);
    const stageTop=small?0:stage.getBoundingClientRect().top;
    const shots=small?[]:[...portraits,space,echo].map(im=>im.parentElement.getBoundingClientRect());
    const nailTop=prices.nails.getBoundingClientRect().top;
    const priceArea=priceSection.getBoundingClientRect();
    // Keep the right edge clear wherever the floating button would cover a price.
    chatButton.hidden=priceArea.top<vh-10&&priceArea.bottom>vh-120;
    nav.classList.toggle('compact',scrollY>Math.min(114,vh*.16));
    const nailSection=prices.nails.open&&(!prices.hair.open||nailTop<vh*.45);
    categoryLinks.forEach((link,i)=>{
      if(i===Number(nailSection))link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
    if(small){
      const box=art.getBoundingClientRect();
      const wasOnScreen=visible;
      visible=box.bottom>nav.offsetHeight&&box.top<vh;
      mobileTarget=still?0:clamp(distance/Math.max(1,box.height*.72));
      if(!wasOnScreen&&!paused)progress=mobileTarget;
      updateMirror();
      return;
    }
    const wasVisible=visible;
    visible=sr.top>0&&area.top<vh&&(!still||area.top+height>0);
    if(visible||wasVisible||still){
      const p=still?0:clamp(distance/(height*(small ? .92 : 1.08)));
      if(!paused)progress=p;
      const sweep=smooth(.04,.95,p);
      const fade=smooth(.02,small ? .28 : .39,p);
      const hide=smooth(0,.17,p);
      copy.style.transform='translate('+(-10*fade)+'%, '+(-40*fade)+'px)';
      copy.style.opacity=1-fade;
      copy.style.visibility=fade>=1?'hidden':'visible';
      openingControls.forEach(el=>{el.style.opacity=1-hide;el.style.visibility=hide>=1?'hidden':'visible';});
      art.style.transform='translate('+(small?-1*sweep:-21.7*sweep)+'vw,'+(small?16*sweep:-8*sweep)+'svh) scale('+(1+sweep*(small?1.05:1.23))+')';
      art.style.rotate=failed?(p*9)+'deg':'';
    }
    updateMirror();
    if(sr.top<vh+64&&sr.bottom>-64||still){
      const shown=still?1:smooth(.96,.12,sr.top/vh);
      const cut=1-shown;
      pair.style.clipPath=cut<.001?'none':'inset(0 '+(cut*18)+'% 0 round '+(cut*32)+'vw '+(cut*32)+'vw 0 0)';
      serviceImages.forEach((im,i)=>{
        const k=still?0:clamp((sr.top+(small?sr.height*.5*i:0))/vh,-1,1);
        im.style.transform='scale('+(still?1:1.12+.18*cut)+') translateY('+(-4*k)+'%)';
      });
    }
    if(stageTop<vh+80&&stageTop>-vh||still){
      curve=still?1:smooth(.99,.27,stageTop/vh);
      positionSlides();
    }
    [...portraits,space,echo].forEach((image,i)=>{
      const r=shots[i];
      if(still){image.style.transform='';return;}
      if(r.top>vh+40||r.bottom< -40)return;
      const f=clamp((vh-r.top)/(vh+r.height));
      if(i===0)image.style.transform='scale('+(1.102-.1*f)+')';
      else if(i===3)image.style.transform='rotate('+(f*13)+'deg) scale('+(1.08-f*.12)+')';
      else image.style.transform='scale('+(1.21-.095*f)+') translateY('+((f-.5)*11)+'%)';
    });
  }
  narrow.addEventListener('change',()=>{
    for(const node of [art,copy,pair,space,echo,...openingControls,...serviceImages,...portraits])
      node.removeAttribute('style');
    curve=1;
    positionSlides();
    requestScroll();
  });
  window.addEventListener('scroll',requestScroll,{passive:true});
  window.addEventListener('resize',()=>{sizeCanvas();requestScroll();});
  window.addEventListener('pageshow',requestScroll);
  reduced.addEventListener('change',()=>{needsPaint=true;scene();});
  document.fonts.ready.then(requestScroll);
  window.addEventListener('load',()=>{
    if(['#prices','#prices-hair','#prices-nails','#coloring','#services','#works','#masters','#contacts','#studio','#route'].includes(location.hash)){
      openPrice(location.hash);
      $(location.hash).scrollIntoView({behavior:'instant'});
    }
    requestScroll();
  });
  requestScroll();
})();
