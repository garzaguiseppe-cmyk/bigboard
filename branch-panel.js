/* Guiseppe Drafts — data-branch engine.
   Desktop: whole board is an inline pan/zoom canvas with on-sheet branches.
   Mobile/touch: board scrolls natively; tapping a branch door opens a full-screen
   pan (drag) + zoom (pinch) branch view with an X to return to scrolling. */
(function(){
  if(window.__cvNav) return; window.__cvNav=true;
  var D=document, NS='http://www.w3.org/2000/svg';
  var MOBILE=(window.matchMedia&&window.matchMedia('(pointer: coarse)').matches)||window.innerWidth<820;
  var BR=1, PH=2000, cache={};
  var HAND='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M6 11.5V7a1.5 1.5 0 0 1 3 0v3.5M9 10V5.5a1.5 1.5 0 0 1 3 0V10m0-.5V6a1.5 1.5 0 0 1 3 0v4m0-1.4a1.5 1.5 0 0 1 3 0V14a5 5 0 0 1-5 5h-1a4 4 0 0 1-3.3-1.7L5 14.6a1.4 1.4 0 0 1 2.2-1.7L9 14.5"/></svg>';
  function cl(v,a,b){return Math.max(a,Math.min(b,v));}
  function rnd(v){return Math.round(v*10)/10;}
  function loadBranch(id,cb){ if(cache[id])return cb(cache[id]); fetch(id+'-branch.json?ts='+Date.now()).then(function(r){return r.json();}).then(function(d){cache[id]=d;cb(d);}).catch(function(){}); }

  /* ---------- shared plane rendering ---------- */
  function axVal(p,stat,mode){var v=p[stat];if(mode==='p40'&&p.mpg)v=v*40/p.mpg;return v;}
  function axPos(a,v,mode){var lo,hi;if(mode==='p40'&&a.per40){lo=a.per40.min;hi=a.per40.max;}else{lo=a.min;hi=a.max;}return a.p0+(v-lo)/(hi-lo)*(a.p1-a.p0);}
  function axTk(a,mode){return (mode==='p40'&&a.per40&&a.per40.ticks)?a.per40.ticks:(a.ticks||[]);}
  function axLb(a,mode){return (mode==='p40'&&a.per40&&a.per40.label)?a.per40.label:a.label;}
  function rareFor(ax,mode){var Xa=ax.x,Ya=ax.y;if(mode==='p40'&&Xa.per40&&Xa.per40.rare!=null)return {x:Xa.per40.rare,y:Ya.per40.rare};if(Xa.rare!=null)return {x:Xa.rare,y:Ya.rare};return null;}
  function axisChrome(DATA,mode){var ax=DATA.axis,Xa=ax.x,Ya=ax.y,g='';
    g+='<line x1="850" y1="380" x2="850" y2="1500" stroke="#111" stroke-width="2"/><line x1="850" y1="1500" x2="2280" y2="1500" stroke="#111" stroke-width="2"/>';
    axTk(Xa,mode).forEach(function(t){var px=axPos(Xa,t,mode);g+='<line x1="'+px+'" y1="380" x2="'+px+'" y2="1500" stroke="#e6e6e6"/><text x="'+px+'" y="1525" fill="#9a9a9a" font-family="Arial" font-size="15" text-anchor="middle">'+t+'</text>';});
    axTk(Ya,mode).forEach(function(t){var py=axPos(Ya,t,mode);g+='<line x1="850" y1="'+py+'" x2="2280" y2="'+py+'" stroke="#e6e6e6"/><text x="835" y="'+(py+5)+'" fill="#9a9a9a" font-family="Arial" font-size="15" text-anchor="end">'+t+'</text>';});
    var r=rareFor(ax,mode);if(r){var rx=axPos(Xa,r.x,mode),ry=axPos(Ya,r.y,mode);g+='<rect x="'+rx+'" y="500" width="'+(2280-rx)+'" height="'+(ry-500)+'" fill="#d0021b" fill-opacity=".04" stroke="#d0021b" stroke-opacity=".22" stroke-dasharray="6 5"/>';}
    return g;}
  function clampAnc(p,c){var x=Math.max(c.x,Math.min(c.x+c.w,p.x)),y=Math.max(c.y,Math.min(c.y+(c.h||300),p.y));return [x,y];}
  function arrowSVG(x0,y0,x1,y1){var ang=Math.atan2(y1-y0,x1-x0),h=24,b1x=x1-h*Math.cos(ang-0.42),b1y=y1-h*Math.sin(ang-0.42),b2x=x1-h*Math.cos(ang+0.42),b2y=y1-h*Math.sin(ang+0.42);
    return '<path d="M'+x0+' '+y0+' L'+x1+' '+y1+'" stroke="#d0021b" stroke-width="2.4" fill="none"/><path d="M'+x1+' '+y1+' L'+b1x+' '+b1y+' M'+x1+' '+y1+' L'+b2x+' '+b2y+'" stroke="#d0021b" stroke-width="2.4" fill="none"/>';}
  function leadersSVG(DATA,subj,comps,mode){var g='';
    comps.forEach(function(c){g+='<path d="M'+subj.x+' '+subj.y+' L'+c.x+' '+c.y+'" stroke="#d0021b" stroke-width="1.6" stroke-opacity=".7" fill="none"/>';});
    var sa=clampAnc(subj,subj.card);g+='<path d="M'+subj.x+' '+(subj.y+13)+' L'+sa[0]+' '+sa[1]+'" stroke="#111" stroke-width="1" stroke-opacity=".33" fill="none"/>';
    comps.forEach(function(c){var a=clampAnc(c,c.card);g+='<path d="M'+c.x+' '+c.y+' L'+a[0]+' '+a[1]+'" stroke="#111" stroke-width="1" stroke-opacity=".33" fill="none"/>';});
    if(mode==='p40'&&DATA.arrow){var a0=subj.x+DATA.arrow.dx,b0=subj.y+DATA.arrow.dy;g+=arrowSVG(a0,b0,subj.x-17,subj.y-17);g+='<text x="'+a0+'" y="'+(b0-8)+'" fill="#d0021b" font-family="Arial" font-size="27" font-weight="700" text-anchor="middle">'+DATA.arrow.text+'</text>';}
    return g;}
  function sagPath(x0,y0,x1,y1){ var d=Math.hypot(x1-x0,y1-y0),sag=Math.min(300,d*0.30+30),mx=(x0+x1)/2,my=Math.max(y0,y1)+sag; return 'M'+x0+' '+y0+' Q'+mx.toFixed(1)+' '+my.toFixed(1)+' '+x1.toFixed(1)+' '+y1.toFixed(1); }
  function isCount(l){return /^(PPG|RPG|APG|SPG|BPG|AST|STL|BLK|STOCKS|REB|PTS|TOV)$/i.test((l||'').trim());}
  function statHTML(p,mode){return p.stats.map(function(t){var v=t[0];if(mode==='p40'&&p.mpg&&isCount(t[1])&&/^[0-9.]+$/.test(String(v).trim())){v=(parseFloat(v)*40/p.mpg).toFixed(1);}return '<div class="cv-st'+(t[2]?' hi':'')+'"><div class="v">'+v+'</div><div class="l">'+t[1]+'</div></div>';}).join('');}
  function photoHTML(p,hero){ return p.photo?('<div class="cv-photo'+(hero?' cvhero':'')+'"><img src="'+p.photo+'" alt="'+p.name+'" draggable="false"></div>'):('<div class="cv-slot">[ photo slot ]</div>'); }
  function cardHTML(p,hero,mode){var body=hero?((p.per40?'<div class="cv-p40">'+p.per40+'</div>':'')+(p.note?'<div class="cv-note">'+p.note+'</div>':'')+photoHTML(p,true)):('<div class="cv-out"><span class="tag">Became</span><br>'+p.became+'</div>'+photoHTML(p,false));
    return '<div class="cv-card'+(hero?' cvhero':'')+'" style="left:'+p.card.x+'px;top:'+p.card.y+'px;width:'+p.card.w+'px" data-focus="'+p.key+'"><div class="nm">'+p.name+'</div><div class="meta">'+p.meta+'</div><div class="cv-sl">'+statHTML(p,mode)+'</div>'+body+'</div>';}
  function subVals(DATA,p,mode){var ax=DATA.axis;return rnd(axVal(p,ax.x.stat,mode))+' '+ax.x.short+' &middot; '+rnd(axVal(p,ax.y.stat,mode))+' '+ax.y.short;}
  function dotHTML(DATA,p,subj,mode){var last=p.name.split(' ').pop().toUpperCase();
    return '<div class="cv-dot'+(subj?' subj':'')+'" style="left:'+p.x+'px;top:'+p.y+'px" data-focus="'+p.key+'"></div><div class="cv-lab'+(subj?' subj':'')+'" style="left:'+p.x+'px;top:'+(p.y+25)+'px">'+last+'<span class="sub">'+subVals(DATA,p,mode)+'</span></div>';}
  function renderPlane(planeEl,DATA,mode){var ax=DATA.axis,subj=DATA.subject,comps=DATA.comps;
    subj.x=axPos(ax.x,axVal(subj,ax.x.stat,mode),mode);subj.y=axPos(ax.y,axVal(subj,ax.y.stat,mode),mode);
    comps.forEach(function(c){c.x=axPos(ax.x,axVal(c,ax.x.stat,mode),mode);c.y=axPos(ax.y,axVal(c,ax.y.stat,mode),mode);});
    var svg='<svg class="cv-svg" viewBox="0 0 3000 2000">'+axisChrome(DATA,mode)+leadersSVG(DATA,subj,comps,mode)+'</svg>';
    var h='';
    h+='<div class="cv-tag cv-axt" style="left:1300px;top:1545px;transform:translateX(-50%)">'+axLb(ax.x,mode)+' &rarr;</div>';
    h+='<div class="cv-tag cv-axt" style="left:770px;top:980px;transform:rotate(-90deg);transform-origin:left top">'+axLb(ax.y,mode)+' &rarr;</div>';
    if(DATA.fingerprint)h+='<div class="cv-tag" style="left:900px;top:300px;max-width:520px"><div class="cv-axt" style="color:#111">'+DATA.fingerprint.title+'</div><div class="cv-axn" style="max-width:520px;margin-top:4px">'+DATA.fingerprint.text+'</div></div>';
    var r=rareFor(ax,mode);if(r)h+='<div class="cv-tag cv-axn" style="left:'+(axPos(ax.x,r.x,mode)+14)+'px;top:'+(axPos(ax.y,r.y,mode)-50)+'px">'+(DATA.rareLabel||'RARE AIR')+'</div>';
    h+=dotHTML(DATA,subj,true,mode);comps.forEach(function(c){h+=dotHTML(DATA,c,false,mode);});
    if(mode!=='p40')comps.forEach(function(c){if(c.rel)h+='<div class="cv-cl" style="left:'+c.rel.lx+'px;top:'+c.rel.ly+'px'+(c.rel.align==='right'?';text-align:right':'')+'"><b>'+c.rel.tag+'</b>'+c.rel.text+'</div>';});
    h+=cardHTML(subj,true,mode);comps.forEach(function(c){h+=cardHTML(c,false,mode);});
    planeEl.innerHTML=svg+h;}
  function relayout(planeEl,DATA,mode){
    DATA.comps.forEach(function(c){ if(c.card._y0==null)c.card._y0=c.card.y; c.card.y=c.card._y0; var el=planeEl.querySelector('.cv-card[data-focus="'+c.key+'"]'); if(el&&el.offsetHeight>10)c.card.h=el.offsetHeight; });
    var cols={};
    DATA.comps.forEach(function(c){ var k=Math.round(c.card.x/240); (cols[k]=cols[k]||[]).push(c); });
    Object.keys(cols).forEach(function(k){ var L=cols[k].slice().sort(function(a,b){return a.card._y0-b.card._y0;}); for(var i=1;i<L.length;i++){ var mn=L[i-1].card.y+(L[i-1].card.h||300)+70; if(L[i].card.y<mn)L[i].card.y=mn; } });
    DATA.comps.forEach(function(c){ var el=planeEl.querySelector('.cv-card[data-focus="'+c.key+'"]'); if(el)el.style.top=c.card.y+'px'; });
    var s=planeEl.querySelector('.cv-svg'); if(s)s.innerHTML=axisChrome(DATA,mode)+leadersSVG(DATA,DATA.subject,DATA.comps,mode);
  }

  /* ---------- shared plane CSS (used by desktop canvas AND mobile overlay) ---------- */
  var PLANE_CSS=[
   '.cv-plane{position:absolute;left:0;top:0;width:3000px;height:2000px}',
   '.cv-svg{position:absolute;left:0;top:0;width:3000px;height:2000px;overflow:visible;pointer-events:none}',
   '.cv-titlebox{position:absolute;border:2px solid #0a0a0a;border-radius:14px;background:#fff;padding:12px 16px;box-shadow:0 3px 14px rgba(0,0,0,.08);cursor:pointer}',
   '.cv-titlebox .k{font-family:ui-monospace,Consolas,monospace;font-weight:700;font-size:17px;letter-spacing:.02em;display:block}',
   '.cv-titlebox .s{font-size:12px;color:#666;margin-top:3px;display:block}',
   '.cv-dot{position:absolute;width:20px;height:20px;border-radius:50%;background:#fff;border:3px solid #0a0a0a;transform:translate(-10px,-10px);z-index:5;box-shadow:0 1px 3px rgba(0,0,0,.15)}',
   '.cv-dot.subj{border-color:#d0021b;background:#d0021b;width:26px;height:26px;transform:translate(-13px,-13px)}',
   '.cv-lab{position:absolute;font-family:ui-monospace,Consolas,monospace;font-size:13px;font-weight:700;white-space:nowrap;transform:translate(-50%,0);z-index:5;pointer-events:none;text-shadow:0 1px 2px #fff,0 0 2px #fff}',
   '.cv-lab .sub{display:block;font-family:Arial,sans-serif;font-weight:400;font-size:11px;color:#666;text-align:center}',
   '.cv-lab.subj{color:#d0021b}',
   '.cv-card{position:absolute;background:#fff;border:2px solid #0a0a0a;border-radius:14px;padding:15px 17px;z-index:6;box-shadow:0 4px 18px rgba(0,0,0,.08)}',
   '.cv-card.cvhero{border-color:#d0021b;border-width:2.5px}',
   '.cv-card .nm{font-family:ui-monospace,Consolas,monospace;font-weight:700;font-size:19px}',
   '.cv-card.cvhero .nm{font-size:23px}',
   '.cv-card .meta{font-size:11px;color:#666;margin-top:1px}',
   '.cv-slot{margin-top:10px;height:84px;border:1.5px dashed #c9c9c9;border-radius:8px;background:#f2f2f2;display:flex;align-items:center;justify-content:center;color:#a6a6a6;font-size:11px;text-align:center;padding:8px}',
   '.cv-card.cvhero .cv-slot{height:104px}',
   '.cv-photo{margin-top:10px;border-radius:8px;overflow:hidden}',
   '.cv-photo img{width:100%;height:auto;display:block}',
   '.cv-sl{margin-top:10px;display:flex;gap:13px;flex-wrap:wrap}',
   '.cv-st{min-width:42px}.cv-st .v{font-family:ui-monospace,Consolas,monospace;font-weight:700;font-size:18px;line-height:1}',
   '.cv-st .l{font-size:9px;color:#9a9a9a;letter-spacing:.06em;text-transform:uppercase;margin-top:3px}',
   '.cv-st.hi .v{color:#d0021b}',
   '.cv-p40{margin-top:9px;font-size:12px;line-height:1.45;background:#fff5f5;border-left:3px solid #d0021b;padding:7px 10px;border-radius:0 6px 6px 0}',
   '.cv-p40 b{color:#d0021b;font-family:ui-monospace,Consolas,monospace}',
   '.cv-out{margin-top:9px;font-size:12.5px;line-height:1.45;color:#333;border-top:1px solid #e6e6e6;padding-top:8px}',
   '.cv-out .tag{display:inline-block;font-family:ui-monospace,Consolas,monospace;font-size:10px;font-weight:700;letter-spacing:.05em;background:#0a0a0a;color:#fff;padding:2px 7px;border-radius:4px;margin-bottom:6px}',
   '.cv-card.cvhero .cv-out .tag{background:#d0021b}',
   '.cv-note{margin-top:8px;font-size:12px;font-style:italic;color:#444;line-height:1.4}',
   '.cv-cl{position:absolute;font-family:Arial,sans-serif;font-size:11.5px;line-height:1.35;color:#d0021b;max-width:190px;z-index:4;pointer-events:none;text-shadow:0 1px 2px #fff}',
   '.cv-cl b{font-family:ui-monospace,Consolas,monospace;text-transform:uppercase;font-size:10px;letter-spacing:.05em;display:block;color:#7a0010}',
   '.cv-tag{position:absolute;font-family:Arial,sans-serif;z-index:3;pointer-events:none}',
   '.cv-axt{font-family:ui-monospace,Consolas,monospace;font-size:15px;font-weight:700;letter-spacing:.06em;color:#333}',
   '.cv-axn{font-size:12px;color:#9a9a9a;max-width:230px;line-height:1.4}',
   '.cv-b{font-family:ui-monospace,Consolas,monospace;font-size:11px;letter-spacing:.05em;text-transform:uppercase;border:1.5px solid #0a0a0a;background:#fff;color:#0a0a0a;padding:6px 9px;border-radius:6px;cursor:pointer}',
   '.cv-b:hover{background:#0a0a0a;color:#fff}',
   '.cv-b.red{border-color:#d0021b;color:#d0021b}.cv-b.red:hover{background:#d0021b;color:#fff}',
   '.cv-b.on{background:#d0021b;border-color:#d0021b;color:#fff}',
   '.cv-x{width:36px;height:32px;border:2px solid #0a0a0a;background:#fff;border-radius:8px;font-size:21px;line-height:1;cursor:pointer;color:#0a0a0a;display:flex;align-items:center;justify-content:center;font-family:Arial;flex:0 0 auto}',
   '.cv-x:hover{background:#d0021b;border-color:#d0021b;color:#fff}'
  ].join('');
  var st=D.createElement('style'); st.textContent=PLANE_CSS; D.head.appendChild(st);

  if(MOBILE){ mobileInit(); return; }
  desktopInit();

  /* ================= MOBILE ================= */
  function mobileInit(){
    var MCSS=[
     '.mbov{position:fixed;inset:0;z-index:99999;background:#fff;display:none;flex-direction:column}',
     '.mbov.on{display:flex}',
     '.mbov-head{flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:9px 10px;border-bottom:1px solid #e6e6e6}',
     '.mbov-tt{font-family:ui-monospace,Consolas,monospace;font-weight:700;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1 1 auto;min-width:0}',
     '.mbov-stage{flex:1 1 auto;position:relative;overflow:hidden;touch-action:none;background:linear-gradient(0deg,rgba(0,0,0,.015) 1px,transparent 1px) 0 0/24px 24px,linear-gradient(90deg,rgba(0,0,0,.015) 1px,transparent 1px) 0 0/24px 24px,#fbfbfb}',
     '.mbov-world{position:absolute;left:0;top:0;width:3000px;height:2000px;transform-origin:0 0}',
     '.mbov-hint{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);font-family:Arial;font-size:11.5px;color:#555;background:rgba(255,255,255,.94);border:1px solid #cfcfcf;border-radius:16px;padding:6px 13px}',
     '.mbov .cv-b{padding:7px 8px;font-size:11px}'
    ].join('');
    var s2=D.createElement('style'); s2.textContent=MCSS; D.head.appendChild(s2);
    var ov=D.createElement('div'); ov.className='mbov';
    ov.innerHTML='<div class="mbov-head"><span class="mbov-tt" id="mbTT"></span>'
      +'<button class="cv-b" data-m="field">&#8690;</button>'
      +'<button class="cv-b red" data-m="subject" id="mbSubj">&#9670;</button>'
      +'<button class="cv-b" data-m="prev">&lsaquo;</button><button class="cv-b" data-m="next">&rsaquo;</button>'
      +'<button class="cv-b" data-m="toggle" id="mbTog" hidden>Per 40</button>'
      +'<button class="cv-x" data-m="close">&times;</button></div>'
      +'<div class="mbov-stage" id="mbStage"><div class="mbov-world" id="mbWorld"><div class="cv-plane" id="mbPlane"></div></div></div>'
      +'<div class="mbov-hint" id="mbHint">drag to move &middot; pinch to zoom</div>';
    D.body.appendChild(ov);
    var stage=ov.querySelector('#mbStage'),world=ov.querySelector('#mbWorld'),plane=ov.querySelector('#mbPlane');
    var mX=0,mY=0,mK=0.3,DATA=null,mode='pg',order=[],idx=1,targets={},raf=null;
    function apply(){world.style.transform='translate('+mX+'px,'+mY+'px) scale('+mK+')';}
    function anim(nx,ny,nk){ if(raf)cancelAnimationFrame(raf); var sx=mX,sy=mY,sk=mK,t0=performance.now(); (function s(now){var t=Math.min(1,(now-t0)/500),e=1-Math.pow(1-t,3);mX=sx+(nx-sx)*e;mY=sy+(ny-sy)*e;mK=sk+(nk-sk)*e;apply();if(t<1)raf=requestAnimationFrame(s);})(performance.now()); }
    function focus(t){ if(!t)return; var r=stage.getBoundingClientRect(),pad=t.pad||50; var k=cl(Math.min(r.width/(t.w+2*pad),r.height/(t.h+2*pad)),0.08,4); var cx=t.x+t.w/2,cy=t.y+t.h/2; anim(r.width/2-k*cx,r.height/2-k*cy,k); }
    function mkTargets(){ var subj=DATA.subject;
      function cr(p){var el=plane.querySelector('.cv-card[data-focus="'+p.key+'"]');var h=(el&&el.offsetHeight>10)?el.offsetHeight:(p.card.h||300);return {x:p.card.x,y:p.card.y,w:p.card.w,h:h,pad:40};}
      targets={field:{x:110,y:230,w:2760,h:PH-190,pad:50}}; targets[subj.key]=cr(subj); DATA.comps.forEach(function(c){targets[c.key]=cr(c);});
      order=['field',subj.key].concat(DATA.comps.map(function(c){return c.key;})); }
    function build(){ renderPlane(plane,DATA,mode); relayout(plane,DATA,mode); mkTargets(); if(idx==null)idx=1;
      plane.querySelectorAll('[data-focus]').forEach(function(el){el.addEventListener('click',function(ev){ev.stopPropagation();focus(targets[el.getAttribute('data-focus')]);});});
      var tg=ov.querySelector('#mbTog'); if(DATA.axis.x.per40){tg.hidden=false;tg.textContent=mode==='pg'?'Per 40':'Per game';tg.classList.toggle('on',mode==='p40');}else tg.hidden=true;
      ov.querySelector('#mbSubj').innerHTML='&#9670; '+DATA.subject.name.split(' ').pop();
      ov.querySelector('#mbTT').textContent=DATA.title;
      plane.querySelectorAll('.cv-photo img').forEach(function(img){ var f=function(){relayout(plane,DATA,mode);mkTargets();}; if(img.complete&&img.naturalHeight){setTimeout(f,30);}else img.addEventListener('load',f); });
    }
    function open(id){ loadBranch(id,function(d){ DATA=d; mode='pg'; idx=1; build(); ov.classList.add('on'); D.documentElement.style.overflow='hidden'; setTimeout(function(){focus(targets.field);},40); }); }
    function close(){ ov.classList.remove('on'); D.documentElement.style.overflow=''; }
    ov.querySelectorAll('[data-m]').forEach(function(b){ b.addEventListener('click',function(){ var m=b.getAttribute('data-m'); if(!DATA&&m!=='close')return;
      if(m==='close')close(); else if(m==='field')focus(targets.field); else if(m==='subject')focus(targets[DATA.subject.key]);
      else if(m==='prev'){idx=(idx-1+order.length)%order.length;focus(targets[order[idx]]);} else if(m==='next'){idx=(idx+1)%order.length;focus(targets[order[idx]]);}
      else if(m==='toggle'){mode=mode==='pg'?'p40':'pg';build();} }); });
    D.addEventListener('click',function(e){ var d=e.target.closest('[data-branch]'); if(d){ e.preventDefault(); open(d.getAttribute('data-branch')); } });
    // touch: one finger pan, two finger pinch
    var pl=null,ld=0;
    function di(t){return Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);}
    function mid(t){return {x:(t[0].clientX+t[1].clientX)/2,y:(t[0].clientY+t[1].clientY)/2};}
    stage.addEventListener('touchstart',function(e){ if(e.touches.length===1){pl={x:e.touches[0].clientX,y:e.touches[0].clientY};} else if(e.touches.length>=2){ld=di(e.touches);pl=null;} },{passive:false});
    stage.addEventListener('touchmove',function(e){ e.preventDefault(); if(raf){cancelAnimationFrame(raf);raf=null;}
      if(e.touches.length===1&&pl){ var t=e.touches[0]; mX+=t.clientX-pl.x; mY+=t.clientY-pl.y; pl={x:t.clientX,y:t.clientY}; apply(); }
      else if(e.touches.length>=2&&ld){ var d=di(e.touches),m=mid(e.touches),r=stage.getBoundingClientRect(),cx=m.x-r.left,cy=m.y-r.top,wx=(cx-mX)/mK,wy=(cy-mY)/mK,nk=cl(mK*(d/ld),0.08,4); mX=cx-wx*nk; mY=cy-wy*nk; mK=nk; ld=d; apply(); } },{passive:false});
    stage.addEventListener('touchend',function(e){ if(e.touches.length===1){pl={x:e.touches[0].clientX,y:e.touches[0].clientY};ld=0;} else if(e.touches.length===0){pl=null;ld=0;} },{passive:false});
  }

  /* ================= DESKTOP ================= */
  function desktopInit(){
    var B=D.body;
    var DCSS=[
     'html,body{height:100%;margin:0;overflow:hidden}',
     '#cv-vp{position:fixed;inset:0;overflow:hidden;background:#fff;cursor:grab;-webkit-user-select:none;user-select:none}',
     '#cv-vp.grab{cursor:grabbing}',
     '#cv-cv{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}',
     '#cv-vp img{-webkit-user-drag:none;user-drag:none}',
     '#cv-vp a,#cv-vp button,#cv-vp [data-cv]{cursor:pointer}',
     '#cv-cv .wrap{width:clamp(768px,100vw - 52px,1060px);max-width:none;margin:0 0 0 26px}',
     '#cv-cv .cv-key{float:right;display:flex;flex-direction:column;align-items:flex-end;gap:12px;padding:4px 0 8px;margin-left:16px}',
     '#cv-cv .cv-key .revtable{position:static;max-width:262px;margin:0}',
     '#cv-cv .provenance{clear:right}',
     '.cv-branch{position:absolute;font-family:Arial,Helvetica,sans-serif}',
     '.cv-tools{position:fixed;top:14px;right:14px;z-index:60;display:none;align-items:center;gap:6px;background:rgba(255,255,255,.96);border:1.5px solid #0a0a0a;border-radius:10px;padding:7px 9px;box-shadow:0 4px 16px rgba(0,0,0,.14)}',
     '.cv-tools.on{display:flex}',
     '.cv-tools .tl{font-family:ui-monospace,Consolas,monospace;font-size:11px;font-weight:700;margin:0 4px;max-width:230px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
     '.cv-navtop{width:280px;border:2px solid #0a0a0a;border-radius:9px;overflow:hidden;background:#fff;font-family:Arial,sans-serif;z-index:6}',
     '.cv-navtop .h{font-family:ui-monospace,Consolas,monospace;font-weight:700;font-size:11px;letter-spacing:.14em;text-transform:uppercase;padding:6px 10px;border-bottom:1.5px solid #0a0a0a}',
     '.cv-navtop .bd{padding:8px 10px;font-size:11.5px;line-height:1.75;color:#333}',
     '.cv-navtop .bd b{font-family:ui-monospace,Consolas,monospace}',
     '.cv-hint{position:fixed;right:16px;bottom:16px;z-index:55;display:none;font-family:Arial,sans-serif;font-size:11.5px;color:#444;background:rgba(255,255,255,.96);border:1.5px solid #0a0a0a;border-radius:9px;padding:8px 11px;max-width:260px;line-height:1.6}',
     '.cv-hint.on{display:block}',
     '.cv-hint b{font-family:ui-monospace,Consolas,monospace;text-transform:uppercase;letter-spacing:.08em;font-size:10px;display:block;margin-bottom:3px}'
    ].join('');
    var s3=D.createElement('style'); s3.textContent=DCSS; D.head.appendChild(s3);
    var vp=D.createElement('div'); vp.id='cv-vp';
    var cv=D.createElement('div'); cv.id='cv-cv';
    while(B.firstChild) cv.appendChild(B.firstChild);
    vp.appendChild(cv); B.appendChild(vp);
    cv.querySelectorAll('img').forEach(function(i){i.draggable=false;});
    var conn=D.createElementNS(NS,'svg'); conn.style.cssText='position:absolute;left:0;top:0;overflow:visible;pointer-events:none;z-index:1'; conn.setAttribute('width','10'); conn.setAttribute('height','10'); cv.appendChild(conn);
    var tools=D.createElement('div'); tools.className='cv-tools';
    tools.innerHTML='<span class="tl" id="cvTL"></span><button class="cv-b" data-cv="field">&#8690; Field</button><button class="cv-b red" data-cv="subject" id="cvSubj">&#9670;</button><button class="cv-b" data-cv="prev">&lsaquo;</button><button class="cv-b" data-cv="next">&rsaquo;</button><button class="cv-b" data-cv="toggle" id="cvTog" hidden>Per 40</button><button class="cv-x" data-cv="close" title="Back to board">&times;</button>';
    vp.appendChild(tools);
    var hint=D.createElement('div'); hint.className='cv-hint'; hint.innerHTML='<b>Navigation</b>'+HAND+' drag to pan &middot; scroll &darr; the page &middot; &#8984;/Ctrl + scroll to zoom'; vp.appendChild(hint);

    var X=0,Y=0,K=1,KMIN=0.14,KMAX=3.2,raf=null,active=null,navTopBottom=200,tX=0,tY=0,sRaf=null,uMoved=false;
    function apply(){ cv.style.transform='translate('+X+'px,'+Y+'px) scale('+K+')'; hint.classList.toggle('on', !active && (Y+K*navTopBottom)<8); }
    function topB(){ return active ? Math.max(0, 300 - active.planeTop*K) : 0; }
    function clampPan(){ var vw=vp.clientWidth,vh=vp.clientHeight,m=300,w=cv.scrollWidth,h=cv.scrollHeight,tp=topB(); X=cl(X,vw-w*K-m,m); Y=cl(Y,vh-h*K-m,tp); }
    function clampT(){ var vw=vp.clientWidth,vh=vp.clientHeight,m=300,w=cv.scrollWidth,h=cv.scrollHeight,tp=topB(); tX=cl(tX,vw-w*K-m,m); tY=cl(tY,vh-h*K-m,tp); }
    function sLoop(){ var dx=tX-X,dy=tY-Y; if(Math.abs(dx)<0.4&&Math.abs(dy)<0.4){X=tX;Y=tY;apply();sRaf=null;return;} X+=dx*0.15;Y+=dy*0.15;apply();sRaf=requestAnimationFrame(sLoop); }
    function animateTo(nx,ny,nk){ if(raf)cancelAnimationFrame(raf); if(sRaf){cancelAnimationFrame(sRaf);sRaf=null;} var sx=X,sy=Y,sk=K,t0=performance.now();
      (function step(now){ var t=Math.min(1,(now-t0)/640),e=1-Math.pow(1-t,3); X=sx+(nx-sx)*e;Y=sy+(ny-sy)*e;K=sk+(nk-sk)*e;apply(); if(t<1){raf=requestAnimationFrame(step);}else{tX=X;tY=Y;} })(performance.now()); }
    function focusRect(r){ if(!r)return; var vw=vp.clientWidth,vh=vp.clientHeight,pad=r.pad||70; var k=cl(Math.min(vw/(r.w+2*pad),vh/(r.h+2*pad)),KMIN,KMAX); var cx=r.x+r.w/2,cy=r.y+r.h/2; animateTo(vw/2-k*cx,vh/2-k*cy,k); }
    function rectOf(el){ var r=el.getBoundingClientRect(), v=vp.getBoundingClientRect(); return {x:(r.left-v.left-X)/K,y:(r.top-v.top-Y)/K,w:r.width/K,h:r.height/K}; }

    vp.addEventListener('wheel', function(e){ e.preventDefault(); uMoved=true;
      if(e.ctrlKey||e.metaKey){ if(sRaf){cancelAnimationFrame(sRaf);sRaf=null;} var rc=vp.getBoundingClientRect(),mx=e.clientX-rc.left,my=e.clientY-rc.top,wx=(mx-X)/K,wy=(my-Y)/K,nk=cl(K*(e.deltaY<0?1.12:0.893),KMIN,KMAX); X=mx-wx*nk;Y=my-wy*nk;K=nk;clampPan();apply();tX=X;tY=Y; }
      else { if(sRaf===null){tX=X;tY=Y;} tY-=e.deltaY*0.55; tX-=(e.deltaX||0)*0.55; clampT(); if(sRaf===null)sLoop(); }
    }, {passive:false});
    var down=false,lx=0,ly=0,moved=false,drag=false;
    var autoOn=false,aAx=0,aAy=0,aMx=0,aMy=0,aRaf=null;
    function aLoop(){ if(!autoOn)return; var dy=aMy-aAy,dx=aMx-aAx,dead=14; if(Math.abs(dy)>dead)Y-=(dy-(dy>0?dead:-dead))*0.16; if(Math.abs(dx)>dead)X-=(dx-(dx>0?dead:-dead))*0.16; clampPan();apply();tX=X;tY=Y; aRaf=requestAnimationFrame(aLoop); }
    function startAuto(x,y){ autoOn=true;aAx=x;aAy=y;aMx=x;aMy=y;vp.style.cursor='ns-resize'; if(aRaf)cancelAnimationFrame(aRaf); aLoop(); }
    function stopAuto(){ autoOn=false;vp.style.cursor=''; if(aRaf)cancelAnimationFrame(aRaf); }
    vp.addEventListener('pointerdown', function(e){ if(e.button===1){ e.preventDefault(); if(autoOn){stopAuto();}else{startAuto(e.clientX,e.clientY);} return; } if(autoOn){stopAuto();} if(e.button!==0)return; if(e.target.closest('a,button,[data-cv]'))return; e.preventDefault(); if(sRaf){cancelAnimationFrame(sRaf);sRaf=null;} down=true;moved=false;drag=false;lx=e.clientX;ly=e.clientY; try{vp.setPointerCapture(e.pointerId);}catch(_){ } });
    vp.addEventListener('pointermove', function(e){ if(!down)return; var dx=e.clientX-lx,dy=e.clientY-ly; if(!drag&&Math.abs(dx)+Math.abs(dy)>4){drag=true;moved=true;uMoved=true;vp.classList.add('grab');} if(drag){X+=dx;Y+=dy;lx=e.clientX;ly=e.clientY;clampPan();apply();tX=X;tY=Y;} });
    vp.addEventListener('pointerup', function(){ down=false;vp.classList.remove('grab'); });
    vp.addEventListener('pointercancel', function(){ down=false;drag=false;vp.classList.remove('grab'); });
    window.addEventListener('pointermove', function(e){ if(autoOn){aMx=e.clientX;aMy=e.clientY;} });
    window.addEventListener('keydown', function(e){ if(autoOn&&e.key==='Escape')stopAuto(); });
    vp.addEventListener('auxclick', function(e){ if(e.button===1)e.preventDefault(); });
    vp.addEventListener('click', function(e){ if(moved){ e.stopPropagation(); e.preventDefault(); moved=false; } }, true);
    vp.addEventListener('dragstart', function(e){ e.preventDefault(); });
    window.addEventListener('resize', function(){ clampPan(); apply(); });

    function targetsFor(b){ var data=b.data,bLeft=b.bLeft,pTop=b.planeTop;
      function cr(p){var el=b.planeEl.querySelector('.cv-card[data-focus="'+p.key+'"]');var h=(el&&el.offsetHeight>10)?el.offsetHeight:(p.card.h||300);return {x:bLeft+p.card.x,y:pTop+p.card.y,w:p.card.w,h:h,pad:60};}
      var t={}; t[data.subject.key]=cr(data.subject); data.comps.forEach(function(c){t[c.key]=cr(c);});
      t.field={x:bLeft+110,y:pTop+230,w:2760,h:PH-190,pad:80};
      b.targets=t; b.order=['field',data.subject.key].concat(data.comps.map(function(c){return c.key;})); if(b.idx==null)b.idx=1;
      var home=rectOf(b.door.closest('.player')||b.door); home.pad=110; b.homeRect=home; }
    function onBtn(cmd){ var b=active; if(!b)return;
      if(cmd==='field')focusRect(b.targets.field);
      else if(cmd==='subject')focusRect(b.targets[b.data.subject.key]);
      else if(cmd==='prev'){b.idx=(b.idx-1+b.order.length)%b.order.length;focusRect(b.targets[b.order[b.idx]]);}
      else if(cmd==='next'){b.idx=(b.idx+1)%b.order.length;focusRect(b.targets[b.order[b.idx]]);}
      else if(cmd==='close'){focusRect(b.homeRect);var bb=b;setTimeout(function(){closeBranch(bb);},560);}
      else if(cmd==='toggle'){b.mode=b.mode==='pg'?'p40':'pg';renderPlane(b.planeEl,b.data,b.mode);relayout(b.planeEl,b.data,b.mode);wireFocus(b);targetsFor(b);
        var tg=D.getElementById('cvTog');if(tg){tg.textContent=b.mode==='pg'?'Per 40':'Per game';tg.classList.toggle('on',b.mode==='p40');}}
    }
    function wireFocus(b){ b.planeEl.querySelectorAll('[data-focus]').forEach(function(el){ el.onclick=function(e){e.stopPropagation();focusRect(b.targets[el.getAttribute('data-focus')]);}; }); }
    function closeBranch(b){ if(!b)return; if(b.wrap)b.wrap.remove(); if(b.connPath)b.connPath.remove(); if(b.connPath2)b.connPath2.remove(); if(active===b){active=null;tools.classList.remove('on');} apply(); }
    function openBranch(door){ var id=door.getAttribute('data-branch');
      if(active&&active.id===id){ focusRect(active.targets[active.data.subject.key]); return; }
      if(active) closeBranch(active);
      var b={id:id,door:door,mode:'pg'};
      loadBranch(id,function(data){ b.data=data;
        var dr=rectOf(door), mr=rectOf(cv.querySelector('main.wrap'));
        b.bLeft=mr.x+mr.w+130; b.titleY=dr.y; b.planeTop=b.titleY-PH;
        var wrap=D.createElement('div'); wrap.className='cv-branch'; wrap.style.left=b.bLeft+'px'; wrap.style.top=b.planeTop+'px';
        wrap.innerHTML='<div class="cv-plane"></div><div class="cv-titlebox" data-focus="__field" style="left:0;top:'+(PH+18)+'px;width:520px"><span class="k">'+data.title+'</span><span class="s">'+(data.subtitle||'')+'</span></div>';
        cv.appendChild(wrap); b.wrap=wrap; b.planeEl=wrap.querySelector('.cv-plane');
        renderPlane(b.planeEl,data,b.mode); relayout(b.planeEl,data,b.mode); targetsFor(b); wireFocus(b);
        wrap.querySelector('.cv-titlebox').onclick=function(e){e.stopPropagation();focusRect(b.targets.field);};
        function mkLeader(dd){ var p=D.createElementNS(NS,'path'); p.setAttribute('d',dd); p.setAttribute('stroke','#d0021b');p.setAttribute('stroke-width','1.7');p.setAttribute('fill','none');p.setAttribute('stroke-dasharray','2 7');p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-opacity','.85'); conn.appendChild(p); return p; }
        b.connPath=mkLeader(sagPath(dr.x+dr.w,dr.y+dr.h/2,b.bLeft-8,b.titleY+50));
        b.connPath2=mkLeader(sagPath(b.bLeft+520,b.titleY+48,b.bLeft+850,b.planeTop+1500));
        active=b;
        D.getElementById('cvTL').textContent=data.title.replace(/ — THE DATA BRANCH/,'');
        D.getElementById('cvSubj').innerHTML='&#9670; '+data.subject.name.split(' ').pop();
        var tg=D.getElementById('cvTog'); tg.hidden=!data.axis.x.per40; tg.textContent='Per 40'; tg.classList.remove('on');
        tools.classList.add('on');
        uMoved=false; focusRect(b.targets[data.subject.key]);
        b.planeEl.querySelectorAll('.cv-photo img').forEach(function(img){ var f=function(){ relayout(b.planeEl,b.data,b.mode); targetsFor(b); if(!uMoved&&active===b) focusRect(b.targets[b.data.subject.key]); }; if(img.complete&&img.naturalHeight){ setTimeout(f,30); } else { img.addEventListener('load',f); } });
      });
    }
    D.addEventListener('click', function(e){ var d=e.target.closest('[data-branch]'); if(!d)return; e.preventDefault(); openBranch(d); });
    tools.querySelectorAll('[data-cv]').forEach(function(btn){ btn.addEventListener('click', function(e){ e.stopPropagation(); onBtn(btn.getAttribute('data-cv')); }); });

    function addTopNav(){ var rt=cv.querySelector('.revtable');
      var box=D.createElement('div'); box.className='cv-navtop';
      box.innerHTML='<div class="h">Navigation</div><div class="bd">'+HAND+' <b>drag</b> to pan &middot; <b>scroll</b> &darr; the page &middot; <b>&#8984;/Ctrl + scroll</b> to zoom</div>';
      // Keep the instructions directly below the revisions, even in a narrow window.
      var key=D.createElement('div'); key.className='cv-key';
      var main=cv.querySelector('main.wrap');
      main.prepend(key);
      if(rt) key.appendChild(rt);
      key.appendChild(box);
      function measureKey(){ var r=rectOf(box); navTopBottom=r.y+r.h; }
      measureKey();
      window.addEventListener('resize',measureKey);
    }
    addTopNav();
    apply();
  }
})();
