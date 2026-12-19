// 3D Fredrick v2 (gold glasses, walking). Grew out of the <script type="module"> in reference/index.html:
// same renderer, lights and fabric shader. Loads three.js + Fredrick-v2.glb only when a slot is on screen.
// Falls back to the SVG Fredrick already in the slot for reduced motion, no WebGL, or a load error.
//
// Markup: <div class="fred3d" data-anim="Wave" data-key="hero" [data-frame="1.3"]>…svg…</div>
// API:    window.SF3D.hydrate()            attach to any new .fred3d slots
//         window.SF3D.play(key, clip)      switch a slot's clip (crossfades)
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ONE_SHOT = new Set(['WalkIn', 'Peek', 'Celebrate']); // play once, then settle into Idle
const FADE = 0.18; // seconds
let T, gltfP, running = false, failed = false;
const inst = new Map();
const visible = new WeakMap();

function webglOk() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) {
    return false;
  }
}

async function load() {
  if (!gltfP)
    gltfP = (async () => {
      T = await import('three');
      const { GLTFLoader } = await import('/vendor/addons/loaders/GLTFLoader.js');
      return await new GLTFLoader().loadAsync('/fredrick/Fredrick-v2.glb');
    })();
  return gltfP;
}

function fabric(m) {
  const name = m.name;
  if (!['Knit', 'Velvet', 'Fleece', 'Cloud'].includes(name)) return;
  m.customProgramCacheKey = () => name;
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 surface;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsurface=position;');
    s.fragmentShader = 'varying vec3 surface;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
float fluff=fract(sin(dot(floor(surface*420.),vec3(12.9898,78.233,41.22)))*43758.545);
float edgeGlow=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
outgoingLight*=.94+.12*fluff;
outgoingLight+=edgeGlow*.095*sqrt(diffuseColor.rgb);
${name == 'Knit' ? 'outgoingLight*=.94+.06*sin(192.*surface.x+1.25*sin(surface.y*182.));' : ''}
#include <opaque_fragment>`);
  };
}

function create(g) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(),
    root = g.scene.clone(true);
  root.traverse((o) => {
    if (o.isMesh) {
      o.material = o.material.clone();
      fabric(o.material);
    }
  });
  const glasses = root.getObjectByName('Glasses');
  if (glasses) glasses.visible = true; // keep the gold glasses on
  const mover = new T.Group(); // the "parent" we slide along the bottom edge for Walk
  mover.add(root);
  scene.add(mover);
  scene.add(new T.HemisphereLight(0xfffafa, 0xffdbc8, 1.4));
  for (const [x, y, z, i, c] of [[-4, 6, 4, 2.04, 0xfff4ea], [4, 3, 3, 0.82, 0xfffaff], [2, 4, -4, 3.3, 0xfff0dd]]) {
    const l = new T.DirectionalLight(c, i);
    l.position.set(x, y, z);
    scene.add(l);
  }
  // Frame him from his posed Idle stance (the v2 bind pose is not how he stands in the clips).
  const mixer = new T.AnimationMixer(root);
  const idle = T.AnimationClip.findByName(g.animations, 'Idle');
  if (idle) {
    const a = mixer.clipAction(idle);
    a.play();
    mixer.update(0);
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (o.isSkinnedMesh) o.computeBoundingBox();
    });
    a.stop();
  }
  const box = new T.Box3().setFromObject(root),
    ctr = box.getCenter(new T.Vector3()),
    h = box.max.y - box.min.y;
  const sc = document.createElement('canvas');
  sc.width = sc.height = 128;
  const cx = sc.getContext('2d'),
    gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, '#16090288');
  gr.addColorStop(1, '#16090200');
  cx.fillStyle = gr;
  cx.fillRect(0, 0, 128, 128);
  const shadow = new T.Mesh(new T.PlaneGeometry(h * 0.9, h * 0.46), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(ctr.x, box.min.y + 0.01, ctr.z);
  mover.add(shadow);
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const it = { canvas, renderer, scene, root, mover, cam, ctr, h, mixer, clips: g.animations, angle: 0.16, tilt: 0.095, cur: null, action: null, w: 0, hh: 0, walk: false, dir: 1, halfW: 1 };
  mixer.addEventListener('finished', (e) => {
    if (e.action === it.action && ONE_SHOT.has(it.cur)) {
      setAnim(it, 'Idle');
      const el = it.canvas.parentNode;
      if (el && el.dataset) el.dataset.anim = 'Idle'; // so a later re-render doesn't replay the one-shot
    }
  });
  let start = null;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    start = [e.clientX, e.clientY, it.angle, it.tilt];
  });
  canvas.addEventListener('pointermove', (e) => {
    if (start && !it.walk) {
      it.angle = start[2] - (e.clientX - start[0]) * 0.011;
      it.tilt = Math.max(-0.35, Math.min(0.5, start[3] + (e.clientY - start[1]) * 0.006));
    }
  });
  canvas.addEventListener('lostpointercapture', () => {
    start = null;
  });
  return it;
}

function setAnim(it, name) {
  if (it.cur === name) return;
  const clip = T.AnimationClip.findByName(it.clips, name) || T.AnimationClip.findByName(it.clips, 'Idle') || it.clips[0];
  if (!clip) return;
  const next = it.mixer.clipAction(clip);
  next.reset();
  if (ONE_SHOT.has(name)) {
    next.setLoop(T.LoopOnce, 1);
    next.clampWhenFinished = true;
  } else next.setLoop(T.LoopRepeat, Infinity);
  next.enabled = true;
  next.setEffectiveWeight(1);
  if (it.action && it.action !== next) next.crossFadeFrom(it.action, it.cur ? FADE : 0, false);
  next.play();
  it.action = next;
  it.cur = name;
  // Walk is an in-place cycle: the parent moves. Everything else stands at the centre facing us.
  it.walk = name === 'Walk';
  if (!it.walk) {
    it.mover.position.x = 0;
    it.mover.rotation.y = 0;
  }
}

function fit(it, el) {
  const w = el.clientWidth,
    h = el.clientHeight;
  if (!w || !h) return;
  if (w === it.w && h === it.hh) return;
  it.w = w;
  it.hh = h;
  it.renderer.setSize(w, h, false);
  const half = it.h * 0.6 * (it.frame || 1),
    aspect = w / h;
  it.cam.top = half;
  it.cam.bottom = -half;
  it.cam.left = -half * aspect;
  it.cam.right = half * aspect;
  it.halfW = half * aspect;
  it.cam.updateProjectionMatrix();
}

function draw(it) {
  const c = it.ctr,
    d = 12;
  const angle = it.walk ? 0 : it.angle;
  it.cam.position.set(c.x + d * Math.sin(angle) * Math.cos(it.tilt), c.y + d * Math.sin(it.tilt), c.z + d * Math.cos(angle) * Math.cos(it.tilt));
  it.cam.lookAt(c.x, c.y, c.z);
  it.renderer.render(it.scene, it.cam);
}

function stepWalk(it, dt) {
  // stroll along the bottom edge and turn round at each end
  const limit = Math.max(0, it.halfW - it.h * 0.28);
  const speed = it.h * 0.32; // units per second, matched to the 1 s Walk cycle
  let x = it.mover.position.x + it.dir * speed * dt;
  if (x > limit) {
    x = limit;
    it.dir = -1;
  } else if (x < -limit) {
    x = -limit;
    it.dir = 1;
  }
  it.mover.position.x = x;
  const target = (it.dir * Math.PI) / 2;
  it.mover.rotation.y += (target - it.mover.rotation.y) * Math.min(1, dt * 10);
}

const clock = { t: performance.now() };
function loop(now) {
  const dt = Math.min((now - clock.t) / 1000, 0.08);
  clock.t = now;
  let any = false;
  if (!document.hidden)
    for (const it of inst.values()) {
      if (!it.canvas.isConnected) continue;
      any = true;
      const el = it.canvas.parentNode;
      if (visible.get(el) === false) continue; // paused while offscreen
      fit(it, el);
      it.mixer.update(dt);
      if (it.walk) stepWalk(it, dt);
      draw(it);
    }
  else any = inst.size > 0;
  if (any && !document.hidden) requestAnimationFrame(loop);
  else running = false;
}
function kick() {
  if (!running && inst.size && !document.hidden) {
    running = true;
    clock.t = performance.now();
    requestAnimationFrame(loop);
  }
}
document.addEventListener('visibilitychange', kick);

const io =
  'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
        for (const e of entries) {
          visible.set(e.target, e.isIntersecting);
          if (e.isIntersecting) attach(e.target);
        }
        kick();
      }, { rootMargin: '120px' })
    : null;

async function attach(el) {
  if (failed || !el.isConnected) return;
  let g;
  try {
    g = await load();
  } catch (e) {
    failed = true;
    console.warn('3D Fredrick unavailable, keeping the SVG Fredrick.', e);
    return;
  }
  if (!el.isConnected) return;
  const key = el.dataset.key;
  let it = inst.get(key);
  if (!it) {
    try {
      it = create(g);
    } catch (e) {
      failed = true;
      console.warn(e);
      return;
    }
    inst.set(key, it);
  }
  if (it.canvas.parentNode !== el) el.appendChild(it.canvas);
  it.frame = +el.dataset.frame || 1; // >1 leaves more room around him
  setAnim(it, el.dataset.anim || 'Idle');
  it.w = 0;
  fit(it, el);
  draw(it);
  el.classList.add('ready');
  kick();
}

function hydrate() {
  if (RM || failed || !webglOk()) return; // the SVG Fredrick stays
  for (const el of document.querySelectorAll('.fred3d')) {
    if (el.dataset.sfObserved) {
      const it = inst.get(el.dataset.key);
      if (it && el.classList.contains('ready')) setAnim(it, el.dataset.anim || 'Idle');
      continue;
    }
    el.dataset.sfObserved = '1';
    if (io) io.observe(el);
    else attach(el);
  }
  for (const [k, it] of inst)
    if (!it.canvas.isConnected && !document.querySelector(`.fred3d[data-key="${k}"]`)) {
      it.renderer.dispose();
      inst.delete(k);
    }
}

function play(key, clip) {
  const el = document.querySelector(`.fred3d[data-key="${key}"]`);
  if (el) el.dataset.anim = clip;
  const it = inst.get(key);
  if (it) {
    setAnim(it, clip);
    kick();
  }
}

window.SF3D = { hydrate, play };
if (window.__sf3dPending) hydrate();
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hydrate);
else hydrate();
