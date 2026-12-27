// Parça verisi: zaman birimi "vuruş" (dörtlük nota)
const S = {C:0,D:2,E:4,F:5,G:7,A:9,B:11};
export const midi = n => { const m=/^([A-G])(#?)(\d)$/.exec(n); return 12*(+m[3]+1)+S[m[1]]+(m[2]?1:0); };

export function canon() {
  const notes=[], add=(h,n,t,d,f)=>notes.push({m:midi(n),t,d,h,f});
  const bas=[['D3',1],['A2',3],['B2',2],['F#2',4],['G2',3],['D2',5],['G2',3],['A2',2]];
  const names=['Sol el tek başına','Ana melodi','İkinci melodi','İkişer nota','Arpej','Bitiş'];
  const start=i=>i*16;
  for(let s=0;s<5;s++) bas.forEach(([n,f],i)=>add('L',n,start(s)+i*2,1.9,f));
  const half=(s,a)=>a.forEach(([n,f],i)=>add('R',n,start(s)+i*2,1.9,f));
  half(1,[['F#5',5],['E5',4],['D5',3],['C#5',2],['B4',1],['A4',2],['B4',1],['C#5',2]]);
  half(2,[['D5',5],['C#5',4],['B4',3],['A4',2],['G4',1],['F#4',2],['G4',1],['E4',3]]);
  [['F#5',3],['D5',1],['E5',3],['C#5',1],['D5',3],['B4',1],['C#5',3],['A4',1],['B4',3],['G4',1],['A4',3],['F#4',1],['B4',3],['G4',1],['C#5',3],['E5',5]]
    .forEach(([n,f],i)=>add('R',n,start(3)+i,.92,f));
  [['D5','F#5','A5',3],['C#5','E5','A5',2],['B4','D5','F#5',3],['A4','C#5','F#5',2],['G4','B4','D5',3],['F#4','A4','D5',2],['G4','B4','D5',3],['A4','C#5','E5',3]]
    .forEach(([a,b,c,f],i)=>{const t=start(4)+i*2;add('R',a,t,.46,1);add('R',b,t+.5,.46,f);add('R',c,t+1,.46,5);add('R',b,t+1.5,.46,f);});
  add('L','D2',80,4,5);add('L','D3',80,4,1);add('R','F#4',80,4,1);add('R','A4',80,4,2);add('R','D5',80,4,5);
  notes.sort((a,b)=>a.t-b.t||a.m-b.m);
  return {id:'canon',name:'Canon in D',by:'Pachelbel, sadeleştirilmiş',notes,tempos:[{b:0,bpm:100}],bar:4,end:84,
    sections:names.map((name,i)=>({name,a:start(i),b:i<5?start(i+1):84}))};
}

export function parseMidi(buf,name) {
  const d=new DataView(buf); let p=0;
  const str=()=>{let s='';for(let i=0;i<4;i++)s+=String.fromCharCode(d.getUint8(p++));return s;};
  if(d.byteLength<14||str()!=='MThd') throw Error('Bu bir MIDI dosyası değil.');
  const hl=d.getUint32(p);p+=4; const nt=d.getUint16(p+2),div=d.getUint16(p+4);p+=hl;
  if(div&0x8000||!div) throw Error('Bu MIDI türü desteklenmiyor.');
  const raw=[],tempos=[];let bar=0;
  for(let k=0;k<nt&&p+8<=d.byteLength;k++){
    const id=str(),len=d.getUint32(p);p+=4;const end=Math.min(p+len,d.byteLength);
    if(id!=='MTrk'){p=end;k--;continue;}
    let t=0,st=0;const on=new Map();
    const v=()=>{let x=0,c;do{c=d.getUint8(p++);x=x*128+(c&127);}while(c&128);return x;};
    while(p<end){
      t+=v();let c=d.getUint8(p);
      if(c&0x80)p++;else c=st;
      if(c===0xff){const ty=d.getUint8(p++),l=v();
        if(ty===0x51)tempos.push({b:t/div,bpm:6e7/((d.getUint8(p)<<16)|(d.getUint8(p+1)<<8)|d.getUint8(p+2))});
        if(ty===0x58&&!bar)bar=d.getUint8(p)*4/2**d.getUint8(p+1);
        p+=l;if(ty===0x2f)break;continue;}
      if(c===0xf0||c===0xf7){p+=v();continue;}
      if(!(c&0x80))throw Error('MIDI dosyası bozuk görünüyor.');
      st=c;const ty=c>>4,ch=c&15,a=d.getUint8(p++);
      if(ty===12||ty===13)continue;
      const b=d.getUint8(p++),key=ch*128+a;
      if(ty===9&&b||ty===8||ty===9){
        const q=on.get(key);
        if(ty===9&&b){if(!q)on.set(key,[t]);else q.push(t);}
        else if(q&&q.length){const s=q.shift();if(ch!==9&&a>=21&&a<=108)raw.push({m:a,t:s/div,d:Math.max((t-s)/div,.05),k,ch});}
      }
    }
    p=end;
  }
  if(!raw.length) throw Error('Dosyada piyano notası bulunamadı.');
  const grp=f=>{const g=new Map();raw.forEach(n=>{const k=f(n);if(!g.has(k))g.set(k,[]);g.get(k).push(n);});return[...g.values()];};
  let g=grp(n=>n.k); if(g.length===1) g=grp(n=>n.ch);
  const mean=a=>a.reduce((s,n)=>s+n.m,0)/a.length;
  let split=false;
  if(g.length===1){split=true;raw.forEach(n=>n.h=n.m<60?'L':'R');}
  else{g.sort((a,b)=>mean(a)-mean(b));g.forEach((a,i)=>{const h=g.length===2?(i?'R':'L'):(mean(a)<60?'L':'R');a.forEach(n=>n.h=h);});}
  const notes=raw.map(({m,t,d,h})=>({m,t,d,h,f:0})).sort((a,b)=>a.t-b.t||a.m-b.m);
  bar=bar||4; tempos.sort((a,b)=>a.b-b.b); if(!tempos.length||tempos[0].b>0)tempos.unshift({b:0,bpm:120});
  const last=notes.reduce((s,n)=>Math.max(s,n.t+n.d),0),end=Math.ceil(last/bar-1e-6)*bar,sections=[];
  for(let a=0,L=bar*8;a<end;a+=L){const b=Math.min(a+L,end);sections.push({name:`Ölçü ${a/bar+1}-${Math.round(b/bar)}`,a,b});}
  return {name,by:split?'Eller orta Do’dan ayrıldı':'Yüklediğin parça',notes,tempos,bar,end,sections};
}
