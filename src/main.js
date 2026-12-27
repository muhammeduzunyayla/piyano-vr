import * as T from 'three';
import {canon,parseMidi} from './song.js';
import {Rects,Labels,previewPiano,keyX,isBlack,COL,REAR,KEYLEN,FRONT,BLEN,PITCH} from './scene.js';
const $=i=>document.getElementById(i);
const store={get(k,d){try{const v=localStorage.getItem('pf-'+k);return v==null?d:JSON.parse(v);}catch{return d;}},
  set(k,v){try{localStorage.setItem('pf-'+k,JSON.stringify(v));return true;}catch{return false;}}};
const BEAT=.075,LANE=.6,LEAD=4;
const ZERO={x:0,y:0,z:0,r:0,w:0,tilt:14};
const st={songs:[canon(),...store.get('songs',[])],si:0,sec:-1,loop:true,speed:store.get('speed',40),hand:'B',snd:'all',lab:store.get('lab','f'),
  keys:true,play:false,now:-LEAD,tune:{...ZERO,...store.get('tune',{})},page:'main',cal:-1,placed:false};
const song=()=>st.songs[st.si];
const range=()=>st.sec<0?{a:0,b:song().end,name:'Parçanın tamamı'}:song().sections[st.sec];

/* ---------- ses ---------- */
let ac,master;
function audio(){if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)();master=ac.createDynamicsCompressor();const g=ac.createGain();g.gain.value=.5;master.connect(g).connect(ac.destination);}catch{ac=null;}}if(ac&&ac.state==='suspended')ac.resume();}
const voices=new Set();
function tone(m,sec){if(!ac)return;const t=ac.currentTime,f=440*2**((m-69)/12),o=ac.createGain(),len=Math.min(Math.max(sec,.15),5);
  const dec=Math.max(.5,3.2-(m-36)*.035);o.gain.setValueAtTime(0,t);o.gain.linearRampToValueAtTime(.32,t+.005);o.gain.setTargetAtTime(.0,t+.006,dec/2);o.gain.setTargetAtTime(0,t+len,.09);o.connect(master);
  [[1,1],[2,.35],[3,.14],[4,.07]].forEach(([k,a])=>{const s=ac.createOscillator(),g=ac.createGain();s.frequency.value=f*k*(1+.0003*k*k);g.gain.setValueAtTime(a,t);g.gain.setTargetAtTime(a*.15,t,dec/(k*2));s.connect(g).connect(o);s.start(t);s.stop(t+len+.6);});
  voices.add(o);setTimeout(()=>{voices.delete(o);o.disconnect();},(len+.8)*1000);}
function tick(hi){if(!ac)return;const t=ac.currentTime,s=ac.createOscillator(),g=ac.createGain();s.frequency.value=hi?1500:1050;g.gain.setValueAtTime(.14,t);g.gain.exponentialRampToValueAtTime(.001,t+.06);s.connect(g).connect(master);s.start(t);s.stop(t+.07);}
function hush(){if(ac)voices.forEach(o=>{o.gain.cancelScheduledValues(ac.currentTime);o.gain.setTargetAtTime(0,ac.currentTime,.03);});}

/* ---------- çalma ---------- */
function rewind(){hush();st.now=range().a-LEAD;}
function setPlay(v){audio();if(v&&st.now>=range().b)rewind();st.play=v;if(!v)hush();ui();}
const bpmAt=b=>{let r=song().tempos[0].bpm;for(const x of song().tempos){if(x.b<=b)r=x.bpm;else break;}return r;};
const shown=n=>st.hand==='B'||n.h===st.hand;
const inRange=n=>{const r=range();return n.t>=r.a-1e-4&&n.t<r.b-1e-4;};
function heard(n){return st.snd==='all'||st.snd==='other'&&!shown(n);}
function advance(dt){
  if(!st.play)return;const r=range(),bps=bpmAt(Math.max(st.now,0))/60*st.speed/100,p=st.now,q=p+dt*bps;
  if(p<r.a)for(let b=Math.ceil(p-1e-6);b<r.a&&b<q;b++)if(b>=p&&st.snd!=='off')tick(b===r.a-LEAD);
  for(const n of song().notes){if(n.t>=q)break;if(n.t>=p&&inRange(n)&&heard(n))tone(n.m,n.d/bps);}
  st.now=q;
  if(q>=r.b+.5){if(st.loop)st.now=r.a-LEAD;else{st.play=false;st.now=r.a-LEAD;ui();}}
}
function act(id){
  const t=st.tune,wrap=(v,n)=>(v+n)%n,S=song();
  switch(id){
    case'play':setPlay(!st.play);return;
    case'restart':rewind();break;
    case'slower':st.speed=Math.max(20,st.speed-10);break;
    case'faster':st.speed=Math.min(150,st.speed+10);break;
    case'songP':case'songN':st.si=wrap(st.si+(id==='songN'?1:-1),st.songs.length);st.sec=-1;st.play=false;rewind();break;
    case'secP':case'secN':st.sec=wrap(st.sec+1+(id==='secN'?1:-1),S.sections.length+1)-1;rewind();break;
    case'loop':st.loop=!st.loop;break;
    case'hB':case'hL':case'hR':st.hand=id[1];hush();break;
    case'sOff':st.snd='off';hush();break;case'sOther':st.snd='other';hush();break;case'sAll':st.snd='all';break;
    case'lF':st.lab='f';break;case'lN':st.lab='n';break;case'lO':st.lab='o';break;
    case'cal':startCal();break;
    case'tune':st.page='tune';break;case'back':st.page='main';break;
    case'keys':st.keys=!st.keys;break;
    case'xm':t.x-=.002;break;case'xp':t.x+=.002;break;case'zm':t.z-=.005;break;case'zp':t.z+=.005;break;
    case'ym':t.y-=.003;break;case'yp':t.y+=.003;break;case'rm':t.r-=.25;break;case'rp':t.r+=.25;break;
    case'wm':t.w-=.002;break;case'wp':t.w+=.002;break;case'tm':t.tilt=Math.max(0,t.tilt-4);break;case'tp':t.tilt=Math.min(70,t.tilt+4);break;
    case'zero':st.tune={...ZERO};break;
  }
  store.set('tune',st.tune);store.set('speed',st.speed);store.set('lab',st.lab);ui();
}

/* ---------- sahne ---------- */
const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,1,.05,20);
const ren=new T.WebGLRenderer({canvas:$('c'),antialias:true,alpha:true});
ren.setClearColor(0,0);ren.xr.enabled=true;ren.xr.setReferenceSpaceType('local-floor');
scene.add(new T.HemisphereLight('#fff4e4','#30303c',2.2));const sun=new T.DirectionalLight('#fff',1.6);sun.position.set(-.6,1.5,.8);scene.add(sun);
const base=new T.Group(),fine=new T.Group(),sheet=new T.Group(),flat=new T.Group();
scene.add(base);base.add(fine);fine.add(sheet,flat);flat.rotation.x=-Math.PI/2;
const prev=previewPiano();fine.add(prev);
const back=new Rects(200),bars=new Rects(900),labs=new Labels(500),keys=new Rects(260);
sheet.add(back.mesh,bars.mesh,labs.mesh);flat.add(keys.mesh);
back.mesh.renderOrder=1;keys.mesh.renderOrder=2;bars.mesh.renderOrder=3;labs.mesh.renderOrder=4;
const white=new T.Color(1,1,1),ink=new T.Color(.03,.04,.08);

function draw(){
  const t=st.tune,S=song(),now=st.now,r=range(),far=LANE/BEAT;
  fine.position.set(t.x,t.y,t.z);fine.rotation.y=t.r*Math.PI/180;fine.scale.x=1+t.w;
  sheet.position.set(0,.014,REAR);sheet.rotation.x=-t.tilt*Math.PI/180;
  back.begin();
  back.add(0,LANE/2,0,1.23,LANE,.01,ink,ren.xr.isPresenting?.42:.6);
  for(let m=24;m<=108;m+=12)back.add(keyX(m)-PITCH/2,LANE/2,0,.0012,LANE,0,white,.16);
  for(let b=Math.ceil(Math.max(now,r.a)/S.bar-1e-6)*S.bar;b<=r.b&&b<now+far;b+=S.bar)back.add(0,(b-now)*BEAT,0,1.22,.0014,0,white,.24);
  back.add(0,0,0,1.23,.004,.002,white,.85);back.end();
  bars.begin();labs.begin();const live=new Map();
  for(const n of S.notes){
    if(n.t>now+far)break;if(n.t+n.d<now||!shown(n)||!inRange(n))continue;
    const a=Math.max(n.t-now,0),b=Math.min(n.t+n.d-now,far),h=(b-a)*BEAT,on=n.t<=now,w=isBlack(n.m)?.0125:.0205,x=keyX(n.m);
    if(h>.001)bars.add(x,a*BEAT+h/2,.001,w,h,.004,COL[n.h],on?1:.9);
    const k=st.lab==='o'?-1:st.lab==='f'&&n.f?n.f-1:5+n.m%12;
    if(k>=0&&h>.012)labs.add(x,a*BEAT+Math.min(.0105,h/2),.002,k,isBlack(n.m)?.0125:.0175);
    const g=on?1:Math.max(0,1-(n.t-now))*.4;if(g>(live.get(n.m)?.g||0))live.set(n.m,{g,h:n.h});
  }
  bars.end();labs.end();keys.begin();
  const kr=(m,c,a,f)=>isBlack(m)?keys.add(keyX(m),-(REAR+BLEN/2),.0125,.0105,BLEN,.002,c,a,f):keys.add(keyX(m),-(REAR+KEYLEN-FRONT/2),.0005,.0215,FRONT,.003,c,a,f);
  if(st.keys&&ren.xr.isPresenting)for(let m=21;m<109;m++)kr(m,white,.3,0);
  live.forEach((v,m)=>kr(m,COL[v.h],v.g*.75,1));keys.end();
}

/* ---------- gözlük içi panel ---------- */
const pc=document.createElement('canvas');pc.width=900;pc.height=1060;const px=pc.getContext('2d'),ptex=new T.CanvasTexture(pc);ptex.colorSpace=T.SRGBColorSpace;ptex.anisotropy=4;
const panel=new T.Mesh(new T.PlaneGeometry(.4,.4*1060/900),new T.MeshBasicMaterial({map:ptex,transparent:true,depthTest:false,toneMapped:false}));
panel.position.set(-.84,.32,-.02);panel.rotation.y=.62;panel.renderOrder=6;panel.visible=false;base.add(panel);
let btns=[],hot=null;
function paint(){
  btns=[];const x=px;x.clearRect(0,0,900,1060);
  const rr=(a,b,w,h,r,c)=>{x.fillStyle=c;x.beginPath();x.roundRect(a,b,w,h,r);x.fill();};
  const tx=(s,a,b,z,c='#f4f1ea',al='left',wt=600,mw=820)=>{x.font=`${wt} ${z}px system-ui,sans-serif`;x.fillStyle=c;x.textAlign=al;x.textBaseline='middle';x.fillText(s,a,b,mw);};
  const bt=(id,s,a,b,w,on,h=92)=>{btns.push({id,a,b,w,h});rr(a,b,w,h,20,on?'#f4f1ea':hot===id?'#4b5468':'#2b3140');tx(s,a+w/2,b+h/2+2,36,on?'#171b25':'#f4f1ea','center',650,w-16);};
  rr(0,0,900,1060,44,'rgba(18,21,30,.94)');
  if(st.page==='tune'){
    tx('İnce ayar',44,70,48);tx('Çizgiler tuşlara tam oturana kadar oynat.',44,128,30,'#aeb4c2','left',450);
    [['Sola / sağa','xm','xp','◀','▶'],['İleri / geri','zm','zp','İleri','Geri'],['Aşağı / yukarı','ym','yp','▼','▲'],['Döndür','rp','rm','↺','↻'],['Genişlik','wm','wp','−','+'],['Nota eğimi','tm','tp','Dik','Yatık']]
      .forEach(([n,a,b,s,q],i)=>{const y=170+i*112;tx(n,44,y+46,36);bt(a,s,460,y,190);bt(b,q,664,y,190);});
    bt('keys',st.keys?'Tuş çizgileri açık':'Tuş çizgileri kapalı',44,850,400,st.keys);bt('zero','Ayarı sıfırla',460,850,394);bt('back','Geri dön',44,952,810,true,80);
  }else{
    const S=song(),r=range();
    bt('songP','◀',44,36,92);bt('songN','▶',762,36,92);tx(S.name,450,66,42,'#f4f1ea','center',650,590);tx(S.by,450,108,27,'#aeb4c2','center',450,590);
    bt('play',st.play?'Durdur':'Başlat',44,152,530,true,116);bt('restart','Başa al',592,152,262,false,116);
    tx('Hız',44,336,34);bt('slower','−',250,290,120);tx('%'+st.speed,460,338,46,'#f4f1ea','center');bt('faster','+',552,290,120);bt('loop','Tekrar',690,290,164,st.loop);
    tx('Bölüm',44,448,34);bt('secP','◀',250,402,92);tx(r.name,552,450,34,'#f4f1ea','center',600,390);bt('secN','▶',762,402,92);
    const row=(y,n,a)=>{tx(n,44,y+46,34);a.forEach(([id,s,on],i)=>bt(id,s,250+i*204,y,196,on));};
    row(514,'Eller',[['hB','İkisi',st.hand==='B'],['hL','Sol',st.hand==='L'],['hR','Sağ',st.hand==='R']]);
    row(626,'Ses',[['sAll','Hepsi',st.snd==='all'],['sOther','Diğer el',st.snd==='other'],['sOff','Kapalı',st.snd==='off']]);
    row(738,'Yazı',[['lF','Parmak',st.lab==='f'],['lN','Nota adı',st.lab==='n'],['lO','Yok',st.lab==='o']]);
    bt('cal','Yeniden hizala',44,850,396);bt('tune','İnce ayar',458,850,396);
    tx('Elini tuşlardan kaldırıp parmaklarını birleştir:',450,980,29,'#aeb4c2','center',450);tx('durdurur, tekrar yaparsan başlatır.',450,1018,29,'#aeb4c2','center',450);
  }
  ptex.needsUpdate=true;
}
/* ---------- yönlendirme yazısı ---------- */
const hc=document.createElement('canvas');hc.width=1100;hc.height=400;const hx=hc.getContext('2d'),htex=new T.CanvasTexture(hc);htex.colorSpace=T.SRGBColorSpace;
const hint=new T.Mesh(new T.PlaneGeometry(.55,.2),new T.MeshBasicMaterial({map:htex,transparent:true,depthTest:false,toneMapped:false}));hint.renderOrder=9;hint.visible=false;scene.add(hint);
function say(title,a,b=''){hx.clearRect(0,0,1100,400);hx.fillStyle='rgba(18,21,30,.94)';hx.beginPath();hx.roundRect(0,0,1100,400,40);hx.fill();hx.textAlign='center';hx.textBaseline='middle';
  [[title,90,54,'#fff',650],[a,205,40,'#e6e3dc',500],[b,275,40,'#e6e3dc',500]].forEach(([s,y,z,c,w])=>{hx.font=`${w} ${z}px system-ui,sans-serif`;hx.fillStyle=c;hx.fillText(s,550,y,1030);});htex.needsUpdate=true;hint.visible=true;}

/* ---------- gözlük: hizalama ve eller ---------- */
const marks=[];let anchor=null,anchorGen=0,samples={left:[],right:[]};
function ring(c){const m=new T.Mesh(new T.RingGeometry(.007,.01,32),new T.MeshBasicMaterial({color:c,side:T.DoubleSide,depthTest:false,transparent:true}));m.rotation.x=-Math.PI/2;m.renderOrder=8;m.visible=false;scene.add(m);return m;}
const dots={left:ring('#36bdfa'),right:ring('#ff9a2e')};
const rays=[0,1].map(()=>{const l=new T.Mesh(new T.CylinderGeometry(.0012,.0012,1,6),new T.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.6,depthTest:false}));l.renderOrder=7;l.visible=false;scene.add(l);return l;});
const CAL=[['Hizalama 1/2: en soldaki tuş','Sol işaret parmağını en soldaki beyaz tuşun önüne koy.','Sağ elinle baş ve işaret parmağını birleştir.'],
           ['Hizalama 2/2: en sağdaki tuş','Sağ işaret parmağını en sağdaki beyaz tuşun önüne koy.','Sol elinle baş ve işaret parmağını birleştir.']];
function startCal(){if(!ren.xr.isPresenting)return;st.play=false;hush();st.cal=0;st.placed=false;marks.length=0;samples={left:[],right:[]};
  anchorGen++;anchor?.delete?.();anchor=null;const id=store.get('anchor',null);if(id){try{ren.xr.getSession().deletePersistentAnchor?.(id)?.catch?.(()=>{});}catch{}store.set('anchor',null);}
  say(...CAL[0]);}
function place(A,B){
  const mid=A.clone().add(B).multiplyScalar(.5),d=B.clone().sub(A);d.y=0;
  base.position.copy(mid);base.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),Math.atan2(-d.z,d.x));
  st.tune={...ZERO,tilt:st.tune.tilt};store.set('tune',st.tune);
}
function finish(){st.cal=-1;st.placed=true;hint.visible=false;dots.left.visible=dots.right.visible=false;st.page='main';rewind();ui();}
function onSelect(e){
  const ref=ren.xr.getReferenceSpace(),src=e.inputSource;audio();
  if(st.cal>=0){
    const side=st.cal?'right':'left';let p;
    if(src.hand){
      if(src.handedness===side)return;
      const s=samples[side];if(s.length<10||performance.now()-s.at(-1).t>300){say('Parmağını göremedim','Hizaladığın ele bak ve tekrar dene.',CAL[st.cal][2]);return;}
      p=s.reduce((a,b)=>a.add(b.p),new T.Vector3()).multiplyScalar(1/s.length);
    }else{const o=e.frame.getPose(src.targetRaySpace,ref);if(!o)return;const q=o.transform.position;p=new T.Vector3(q.x,q.y,q.z);}
    marks.push(p);
    if(st.cal===0){st.cal=1;say(...CAL[1]);return;}
    const w=Math.hypot(marks[1].x-marks[0].x,marks[1].z-marks[0].z),dy=Math.abs(marks[1].y-marks[0].y),right=marks[1].clone().sub(marks[0]);
    const cp=new T.Vector3();ren.xr.getCamera().getWorldPosition(cp);
    const n=new T.Vector3().crossVectors(right,new T.Vector3(0,1,0)),facing=n.dot(cp.sub(marks[0]));
    if(w<1.08||w>1.32||dy>.08||facing<0){st.cal=0;marks.length=0;say('Tam oturmadı, baştan alalım',CAL[0][1],CAL[0][2]);return;}
    place(marks[0],marks[1]);finish();
    const gen=++anchorGen;
    try{const P=base.position,Q=base.quaternion;e.frame.createAnchor?.(new XRRigidTransform({x:P.x,y:P.y,z:P.z},{x:Q.x,y:Q.y,z:Q.z,w:Q.w}),ref)
      ?.then(async a=>{if(gen!==anchorGen){a.delete?.();return;}anchor=a;try{const id=await a.requestPersistentHandle?.();if(id&&gen===anchorGen)store.set('anchor',id);}catch{}}).catch(()=>{});}catch{}
    return;
  }
  if(!st.placed)return;
  const hit=aim(e.frame.getPose(src.targetRaySpace,ref));
  if(hit?.id){act(hit.id);return;}
  if(hit)return;
  if(src.hand){const j=tip(e.frame,src,ref);if(j&&base.worldToLocal(j.p.clone()).y>.16)act('play');}else act('play');
}
function tip(f,src,ref){const j=src.hand?.get('index-finger-tip'),o=j&&f.getJointPose?.(j,ref);if(!o)return null;const q=o.transform.position;return{p:new T.Vector3(q.x,q.y-(o.radius||.008),q.z)};}
const rc=new T.Raycaster();
function aim(o){if(!o||!panel.visible)return null;const q=o.transform.position,m=new T.Matrix4().fromArray(o.transform.matrix);
  rc.ray.origin.set(q.x,q.y,q.z);rc.ray.direction.set(0,0,-1).transformDirection(m);
  const h=rc.intersectObject(panel)[0];if(!h)return null;const x=h.uv.x*900,y=(1-h.uv.y)*1060;
  return{id:btns.find(b=>x>=b.a&&x<=b.a+b.w&&y>=b.b&&y<=b.b+b.h)?.id,point:h.point,from:rc.ray.origin.clone()};}
function xrFrame(f){
  const ref=ren.xr.getReferenceSpace(),ses=ren.xr.getSession();if(!ref)return;
  if(anchor&&st.placed){const o=f.getPose(anchor.anchorSpace,ref);if(o){const{position:p,orientation:q}=o.transform;base.position.set(p.x,p.y,p.z);base.quaternion.set(q.x,q.y,q.z,q.w);}}
  base.visible=st.placed;panel.visible=st.placed;
  rays.forEach(r=>r.visible=false);dots.left.visible=dots.right.visible=false;let h=null,i=0;
  for(const src of ses.inputSources){
    if(src.hand&&st.cal>=0){const j=tip(f,src,ref),s=samples[src.handedness];if(j&&s){const t=performance.now();s.push({p:j.p,t});while(s.length&&t-s[0].t>450)s.shift();
      if(src.handedness===(st.cal?'right':'left')){dots[src.handedness].visible=true;dots[src.handedness].position.copy(j.p);}}}
    else if(st.placed&&i<2){const a=aim(f.getPose(src.targetRaySpace,ref));if(a){const l=rays[i++];l.visible=true;const v=a.point.clone().sub(a.from),n=v.length();l.scale.y=n;l.position.copy(a.from).addScaledVector(v,.5);l.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());h=a.id||h;}}
  }
  if(h!==hot){hot=h;paint();}
  if(hint.visible){const c=ren.xr.getCamera(),p=new T.Vector3(),d=new T.Vector3();c.getWorldPosition(p);c.getWorldDirection(d);const to=p.clone().addScaledVector(d,.75);to.y+=.12;
    if(!hint.userData.ok){hint.position.copy(to);hint.userData.ok=true;}else hint.position.lerp(to,.06);hint.lookAt(p);}
}
async function enter(){
  audio();$('err').textContent='';
  try{
    const s=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking','anchors']});
    st.play=false;hint.userData.ok=false;s.addEventListener('select',onSelect);
    s.addEventListener('visibilitychange',()=>{if(s.visibilityState==='hidden')setPlay(false);});
    s.addEventListener('end',()=>{st.play=false;hush();st.cal=-1;st.placed=false;anchor=null;anchorGen++;hint.visible=panel.visible=false;rays.concat(Object.values(dots)).forEach(o=>o.visible=false);prev.visible=base.visible=true;base.position.set(0,0,0);base.quaternion.identity();size();ui();});
    await ren.xr.setSession(s);prev.visible=false;
    const id=store.get('anchor',null);
    if(id&&s.restorePersistentAnchor){st.cal=-1;st.placed=false;say('Piyanonu arıyorum','Bir saniye…');const gen=++anchorGen;
      try{const a=await Promise.race([s.restorePersistentAnchor(id),new Promise((_,n)=>setTimeout(n,4000))]);if(gen!==anchorGen)return;anchor=a;finish();return;}catch{if(gen!==anchorGen)return;}}
    startCal();ui();
  }catch(e){$('err').textContent='Gözlük modu açılamadı: '+(e.message||e);}
}

/* ---------- sayfa ---------- */
function ui(){
  paint();const S=song(),r=range();
  $('song').innerHTML='';st.songs.forEach((s,i)=>$('song').add(new Option(s.name,i,false,i===st.si)));
  $('sec').innerHTML='';$('sec').add(new Option('Parçanın tamamı',-1));S.sections.forEach((s,i)=>$('sec').add(new Option(s.name,i)));$('sec').value=st.sec;
  $('play').textContent=st.play?'Durdur':'Başlat';$('spd').textContent='%'+st.speed;
  document.querySelectorAll('[data-on]').forEach(b=>b.setAttribute('aria-pressed',({hB:st.hand==='B',hL:st.hand==='L',hR:st.hand==='R',loop:st.loop})[b.dataset.a]));
}
document.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{audio();act(b.dataset.a);});
$('song').onchange=e=>{st.si=+e.target.value;st.sec=-1;st.play=false;rewind();size();ui();};
$('sec').onchange=e=>{st.sec=+e.target.value;rewind();ui();};
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const s=parseMidi(await f.arrayBuffer(),f.name.replace(/\.midi?$/i,''));st.songs.push(s);st.si=st.songs.length-1;st.sec=-1;st.play=false;rewind();
    $('err').textContent=store.set('songs',st.songs.slice(1))?'':'Parça açıldı ama saklanamadı, sayfayı kapatınca yeniden yüklemen gerekir.';size();ui();}
  catch(x){$('err').textContent=x instanceof RangeError?'MIDI dosyası bozuk görünüyor.':x.message;}};
$('go').onclick=enter;
navigator.xr?.isSessionSupported('immersive-ar').then(ok=>{if(ok){$('go').disabled=false;$('go').textContent='Gözlükte aç';}}).catch(()=>{});
function size(){
  if(ren.xr.isPresenting)return;const w=$('stage').clientWidth,h=$('stage').clientHeight;ren.setPixelRatio(Math.min(devicePixelRatio,2));ren.setSize(w,h,false);cam.aspect=w/h;
  let a=108,b=21;song().notes.forEach(n=>{a=Math.min(a,n.m);b=Math.max(b,n.m);});const cx=(keyX(a)+keyX(b))/2,half=Math.max((keyX(b)-keyX(a))/2+.05,.25);
  const v=Math.tan(25*Math.PI/180),dist=Math.max(.72,half/(v*cam.aspect));cam.position.set(cx,.24+dist*.38,-.1+dist*.93);cam.lookAt(cx,.24,-.12);cam.updateProjectionMatrix();
}
addEventListener('resize',size);
let last=0;
function frame(t,f){const dt=Math.min((t-last)/1000,.1);last=t;advance(Math.max(dt,0));if(f&&ren.xr.isPresenting)xrFrame(f);draw();ren.render(scene,cam);}
size();rewind();ui();ren.setAnimationLoop(frame);
window.__pf={st,act,base,cam,scene,panel,song,draw,parseMidi,btns:()=>btns,keyX,ren};
