import * as T from 'three';
export const PITCH=.0235, KEYLEN=.15, FRONT=.052, BLEN=.095, REAR=.025-KEYLEN;
const W=[0,2,4,5,7,9,11], OFF={1:-.003,3:.003,6:-.004,8:0,10:.004};
export const isBlack=m=>!W.includes(m%12);
export function keyX(m){
  const wi=n=>Math.floor(n/12)*7+W.indexOf(n%12)-12; // A0 = 0
  return isBlack(m)?(wi(m-1)+.5-25.5)*PITCH+OFF[m%12]:(wi(m)-25.5)*PITCH;
}
export const COL={L:new T.Color('#36bdfa').convertLinearToSRGB(),R:new T.Color('#ff9a2e').convertLinearToSRGB()};

// Tek çizimde çok sayıda yuvarlak köşeli dikdörtgen
export class Rects{
  constructor(n){
    const g=new T.InstancedBufferGeometry(),pl=new T.PlaneGeometry(1,1);
    g.index=pl.index;g.setAttribute('position',pl.attributes.position);
    this.pos=new Float32Array(n*3);this.size=new Float32Array(n*4);this.col=new Float32Array(n*4);
    const at=(k,a,s)=>{const b=new T.InstancedBufferAttribute(a,s);b.setUsage(T.DynamicDrawUsage);g.setAttribute(k,b);return b;};
    this.a=[at('iPos',this.pos,3),at('iSize',this.size,4),at('iCol',this.col,4)];
    this.max=n;this.n=0;
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide,
      vertexShader:`attribute vec3 iPos;attribute vec4 iSize;attribute vec4 iCol;varying vec2 q;varying vec4 s;varying vec4 c;
        void main(){q=position.xy*iSize.xy;s=iSize;c=iCol;gl_Position=projectionMatrix*modelViewMatrix*vec4(iPos+vec3(q,0.),1.);}`,
      fragmentShader:`varying vec2 q;varying vec4 s;varying vec4 c;
        void main(){float r=min(s.z,min(s.x,s.y)*.5);vec2 d=abs(q)-s.xy*.5+r;
        float e=length(max(d,0.))+min(max(d.x,d.y),0.)-r;float w=max(fwidth(e),1e-5);
        float a=1.-smoothstep(-w,0.,e);float b=smoothstep(-.0016-w,-.0016,e);
        vec3 k=mix(c.rgb,min(c.rgb*1.15+.18,1.),b*step(.5,s.w));
        float al=s.w<.5?c.a*a*b:c.a*a;if(al<.004)discard;gl_FragColor=vec4(k,al);}`}));
    this.mesh.frustumCulled=false;
  }
  begin(){this.n=0;}
  add(x,y,z,w,h,r,c,a,fill=1){const i=this.n;if(i>=this.max)return;this.n++;
    this.pos.set([x,y,z],i*3);this.size.set([w,h,r,fill],i*4);this.col.set([c.r,c.g,c.b,a],i*4);}
  end(){this.a.forEach(b=>b.needsUpdate=true);this.mesh.geometry.instanceCount=this.n;}
}
const NAMES=['1','2','3','4','5','Do','Do♯','Re','Re♯','Mi','Fa','Fa♯','Sol','Sol♯','La','La♯','Si'];
export class Labels{
  constructor(n){
    const c=document.createElement('canvas');c.width=1024;c.height=640;const x=c.getContext('2d');
    x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fff';
    NAMES.forEach((s,i)=>{x.font=`700 ${i<5?112:s.length>3?66:s.length>2?74:88}px system-ui,sans-serif`;x.fillText(s,(i%5)*200+100,Math.floor(i/5)*160+84);});
    const tex=new T.CanvasTexture(c);tex.generateMipmaps=true;tex.anisotropy=4;
    const g=new T.InstancedBufferGeometry(),pl=new T.PlaneGeometry(1,1);
    g.index=pl.index;g.setAttribute('position',pl.attributes.position);g.setAttribute('uv',pl.attributes.uv);
    this.pos=new Float32Array(n*3);this.d=new Float32Array(n*2);
    this.a=[new T.InstancedBufferAttribute(this.pos,3),new T.InstancedBufferAttribute(this.d,2)];
    g.setAttribute('iPos',this.a[0]);g.setAttribute('iD',this.a[1]);this.max=n;this.n=0;
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms:{t:{value:tex}},transparent:true,depthWrite:false,depthTest:false,
      vertexShader:`attribute vec3 iPos;attribute vec2 iD;varying vec2 u;void main(){float k=floor(iD.x+.5);
        u=vec2((mod(k,5.)+uv.x)*200./1024.,1.-(floor(k/5.)+1.-uv.y)*160./640.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(iPos+vec3(position.x*iD.y*1.25,position.y*iD.y,0.),1.);}`,
      fragmentShader:`uniform sampler2D t;varying vec2 u;void main(){float a=texture2D(t,u).a;if(a<.02)discard;gl_FragColor=vec4(.03,.05,.09,a);}`}));
    this.mesh.frustumCulled=false;
  }
  begin(){this.n=0;}
  add(x,y,z,k,s){const i=this.n;if(i>=this.max)return;this.n++;this.pos.set([x,y,z],i*3);this.d.set([k,s],i*2);}
  end(){this.a.forEach(b=>b.needsUpdate=true);this.mesh.geometry.instanceCount=this.n;}
}
export function previewPiano(){
  const g=new T.Group(),m=new T.Object3D();
  const mk=(geo,col,list)=>{const im=new T.InstancedMesh(geo,new T.MeshStandardMaterial({color:col,roughness:.45}),list.length);
    list.forEach((k,i)=>{m.position.set(keyX(k),isBlack(k)?.001:-.011,isBlack(k)?REAR+BLEN/2:REAR+KEYLEN/2);m.updateMatrix();im.setMatrixAt(i,m.matrix);});g.add(im);};
  const all=[...Array(88)].map((_,i)=>i+21);
  mk(new T.BoxGeometry(.0225,.02,KEYLEN),'#ece8df',all.filter(k=>!isBlack(k)));
  mk(new T.BoxGeometry(.0105,.022,BLEN),'#15161a',all.filter(isBlack));
  const box=(w,h,d,x,y,z)=>{const b=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:'#231d1b',roughness:.6}));b.position.set(x,y,z);g.add(b);};
  box(1.34,.05,.2,0,-.047,REAR+.09);box(1.34,.06,.12,0,-.012,REAR-.062);
  box(.055,.06,.2,-.642,-.012,REAR+.09);box(.055,.06,.2,.642,-.012,REAR+.09);
  return g;
}
