// 3D Fredrick, ported unchanged from the <script type="module"> in reference/index.html (fabric shader included).
// Only paths changed: absolute, because pages live at /, /g/... and /join/...  Needs the 'three' import map in <head>.
/* 3D Fredrick: loads three.js and Fredrick.glb only when a page shows him; falls back to the SVG Fredrick */
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
let T,gltfP,running=false;const inst=new Map();
async function load(){
  if(!gltfP) gltfP=(async()=>{
    T=await import('three');
    const {GLTFLoader}=await import('/vendor/addons/loaders/GLTFLoader.js');
    return await new GLTFLoader().loadAsync('/fredrick/Fredrick.glb');
  })();
  return gltfP;
}
function fabric(m){
  const name=m.name; if(!['Knit','Velvet','Fleece','Cloud'].includes(name)) return;
  m.customProgramCacheKey=()=>name;
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 surface;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsurface=position;');
    s.fragmentShader='varying vec3 surface;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
float fluff=fract(sin(dot(floor(surface*420.),vec3(12.9898,78.233,41.22)))*43758.545);
float edgeGlow=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
outgoingLight*=.94+.12*fluff;
outgoingLight+=edgeGlow*.095*sqrt(diffuseColor.rgb);
${name=='Knit'?'outgoingLight*=.94+.06*sin(192.*surface.x+1.25*sin(surface.y*182.));':''}
#include <opaque_fragment>`);
  };
}
function create(g){
  const canvas=document.createElement('canvas'); canvas.setAttribute('aria-hidden','true');
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio)); renderer.outputColorSpace=T.SRGBColorSpace;
  const scene=new T.Scene(), root=g.scene.clone(true);
  root.traverse(o=>{ if(o.isMesh){ o.material=o.material.clone(); fabric(o.material); } });
  scene.add(root);
  scene.add(new T.HemisphereLight(0xfffafa,0xffdbc8,1.4));
  for(const [x,y,z,i,c] of [[-4,6,4,2.04,0xfff4ea],[4,3,3,.82,0xfffaff],[2,4,-4,3.3,0xfff0dd]]){const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l);}
  const box=new T.Box3().setFromObject(root), ctr=box.getCenter(new T.Vector3()), h=box.max.y-box.min.y;
  const sc=document.createElement('canvas'); sc.width=sc.height=128; const cx=sc.getContext('2d'), gr=cx.createRadialGradient(64,64,0,64,64,64); gr.addColorStop(0,'#16090288'); gr.addColorStop(1,'#16090200'); cx.fillStyle=gr; cx.fillRect(0,0,128,128);
  const shadow=new T.Mesh(new T.PlaneGeometry(h*.9,h*.46),new T.MeshBasicMaterial({map:new T.CanvasTexture(sc),transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2; shadow.position.set(ctr.x,box.min.y+.01,ctr.z); scene.add(shadow);
  const cam=new T.OrthographicCamera(-1,1,1,-1,.1,100);
  const it={canvas,renderer,scene,root,cam,ctr,h,mixer:new T.AnimationMixer(root),clips:g.animations,angle:.16,tilt:.095,cur:null,w:0,hh:0};
  let start=null;
  canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY,it.angle,it.tilt];});
  canvas.addEventListener('pointermove',e=>{if(start){it.angle=start[2]-(e.clientX-start[0])*.011;it.tilt=Math.max(-.35,Math.min(.5,start[3]+(e.clientY-start[1])*.006));if(RM)draw(it);}});
  canvas.addEventListener('lostpointercapture',()=>{start=null;});
  return it;
}
function setAnim(it,name){
  if(it.cur===name) return; it.cur=name;
  const clip=T.AnimationClip.findByName(it.clips,name)||T.AnimationClip.findByName(it.clips,'Idle')||it.clips[0];
  it.mixer.stopAllAction(); if(clip){ it.mixer.clipAction(clip).reset().play(); it.mixer.update(RM?0.6:0); }
}
function fit(it,el){
  const w=el.clientWidth,h=el.clientHeight; if(!w||!h) return; if(w===it.w&&h===it.hh) return; it.w=w; it.hh=h;
  it.renderer.setSize(w,h,false);
  const half=it.h*.6, aspect=w/h; it.cam.top=half; it.cam.bottom=-half; it.cam.left=-half*aspect; it.cam.right=half*aspect; it.cam.updateProjectionMatrix();
}
function draw(it){
  const c=it.ctr, d=12; it.cam.position.set(c.x+d*Math.sin(it.angle)*Math.cos(it.tilt), c.y+d*Math.sin(it.tilt), c.z+d*Math.cos(it.angle)*Math.cos(it.tilt));
  it.cam.lookAt(c.x,c.y,c.z); it.renderer.render(it.scene,it.cam);
}
const clock={t:performance.now()};
function loop(now){
  const dt=Math.min((now-clock.t)/1000,.08); clock.t=now; let any=false;
  for(const it of inst.values()){ if(!it.canvas.isConnected) continue; any=true; const el=it.canvas.parentNode; fit(it,el); if(!RM) it.mixer.update(dt); if(!RM||it.dirty){ draw(it); it.dirty=false; } }
  if(any) requestAnimationFrame(loop); else running=false;
}
async function hydrate(){
  const els=[...document.querySelectorAll('.fred3d')];
  if(els.length){
    let g; try{ g=await load(); }catch(e){ console.warn('3D Fredrick unavailable, keeping the SVG Fredrick.',e); return; }
    for(const el of els){
      if(!el.isConnected) continue;
      let it=inst.get(el.dataset.key); if(!it){ try{ it=create(g); }catch(e){ console.warn(e); return; } inst.set(el.dataset.key,it); }
      if(it.canvas.parentNode!==el) el.appendChild(it.canvas);
      setAnim(it,el.dataset.anim); it.w=0; fit(it,el); draw(it); it.dirty=true;
      el.classList.add('ready');
    }
  }
  for(const [k,it] of inst) if(!it.canvas.isConnected && !document.querySelector(`.fred3d[data-key="${k}"]`)){ it.renderer.dispose(); inst.delete(k); }
  if(!running && inst.size){ running=true; clock.t=performance.now(); requestAnimationFrame(loop); }
}
window.SF3D={hydrate};
if(window.__sf3dPending) hydrate();
