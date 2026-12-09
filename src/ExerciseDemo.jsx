// src/ExerciseDemo.jsx
// Dimostrazione 3D di un esercizio: il manichino dei video (con la maglia dell'utente) esegue il movimento in loop,
// i muscoli che lavorano si accendono e il consiglio giusto compare in ogni fase. Caricata solo quando serve (React.lazy).
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Play, Pause } from '@phosphor-icons/react';
import { loadMannequin, masculinize, addKit, badgeCanvas } from './mannequin.js';
import { makeRig, captureRest } from './exercise3d/rig.js';
import { makeRegions } from './exercise3d/regions.js';
import { getDemo } from './exercise3d/library.js';

const FONT = "'Bricolage Grotesque Variable', 'Bricolage Grotesque', sans-serif";
const GLOW_A = 0xff4d1f, GLOW_B = 0xffa040, GLOW_STRETCH = 0x39c6ff, RIM = 0x7dffa8, RIM_BAD = 0xff3b3b;

// corpo opaco con contorno verde e muscoli che si accendono (attributo aGlow: principale, secondario)
function bodyMaterial(U, joints) {
  const m = new THREE.MeshStandardMaterial(joints ? { color: 0x2b3137, roughness: 0.5, metalness: 0.25 } : { color: 0xdfe3e8, roughness: 0.46, metalness: 0.04 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uRim: U.rim, uRimC: U.rimC, uGA: U.ga, uGB: U.gb, uGI: U.gi });
    sh.vertexShader = 'attribute vec2 aGlow;\nvarying vec2 vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGlow = aGlow;');
    sh.fragmentShader = 'uniform float uRim; uniform vec3 uRimC; uniform vec3 uGA; uniform vec3 uGB; uniform vec2 uGI;\nvarying vec2 vGlow;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
  { float fr = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.5);
    float a = vGlow.x * uGI.x, b = vGlow.y * uGI.y; vec3 g = uGA * a + uGB * b;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, g * 0.95, clamp(a + b, 0.0, 1.0) * 0.92) + g * (0.3 + 0.8 * fr) + uRimC * fr * uRim; }`);
  };
  m.customProgramCacheKey = () => (joints ? 'exd-j' : 'exd-b');
  return m;
}
function radialTex(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 4, 128, 128, 128);
  for (const [o, col] of stops) r.addColorStop(o, col); g.fillStyle = r; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// attrezzi: tappetino, barra per le caviglie (con i montanti), panca
function makeProps(scene, list) {
  const P = {}, dark = new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.6, metalness: 0.35 }), pad = new THREE.MeshStandardMaterial({ color: 0x1b2a23, roughness: 0.85 });
  const mesh = (geo, mat, parent) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  if (list.includes('mat')) { const m = mesh(new THREE.BoxGeometry(0.8, 0.02, 1), new THREE.MeshStandardMaterial({ color: 0x173a2b, roughness: 0.95 }), scene); m.castShadow = false;
    P.mat = { set: (x, z, len, rot = 0, w = 0.8) => { m.position.set(x, 0.01, z); m.scale.set(w / 0.8, 1, len); m.rotation.y = rot; } }; }
  if (list.includes('step')) { const m = mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x24302a, roughness: 0.8 }), scene);
    const edge = mesh(new THREE.BoxGeometry(1, 0.012, 1), new THREE.MeshBasicMaterial({ color: 0x7dffa8, transparent: true, opacity: 0.55 }), scene); edge.castShadow = false;
    P.step = { set: (x, z, h, w = 0.55, d = 0.36, rot = 0) => { m.scale.set(w, h, d); m.position.set(x, h / 2, z); m.rotation.y = rot; edge.scale.set(w + 0.004, 1, d + 0.004); edge.position.set(x, h + 0.001, z); edge.rotation.y = rot; } }; }
  if (list.includes('ball')) { const m = mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshStandardMaterial({ color: 0xf2f4f5, roughness: 0.55 }), scene);
    P.ball = { set: (pos, r = 0.1, show = true) => { m.visible = show; m.position.copy(pos); m.scale.setScalar(r); } }; }
  if (list.includes('band')) { const mat = new THREE.MeshStandardMaterial({ color: 0x3fc7d9, roughness: 0.6, emissive: 0x0b3540 }), m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.castShadow = true; scene.add(m);
    P.band = { set: (pts, r = 0.009, closed = false) => { if (pts.length < 2) return; const c = new THREE.CatmullRomCurve3(pts, closed); m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(c, 32, r, 8, closed); } }; }
  if (list.includes('wall')) { const m = mesh(new THREE.BoxGeometry(1.6, 1.8, 0.08), new THREE.MeshStandardMaterial({ color: 0x1c2621, roughness: 0.9 }), scene); m.castShadow = false;
    P.wall = { set: (x, z, rot = 0) => { m.position.set(x, 0.9, z); m.rotation.y = rot; } }; }
  if (list.includes('table')) { const g = new THREE.Group(); scene.add(g); const top = mesh(new THREE.BoxGeometry(0.7, 0.04, 0.6), new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.7 }), g); top.position.y = 0.74;
    for (const [lx, lz] of [[-0.31, -0.26], [0.31, -0.26], [-0.31, 0.26], [0.31, 0.26]]) { const l = mesh(new THREE.BoxGeometry(0.04, 0.72, 0.04), dark, g); l.position.set(lx, 0.36, lz); }
    P.table = { set: (x, z, rot = 0) => { g.position.set(x, 0, z); g.rotation.y = rot; } }; }
  if (list.includes('arrow')) { const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x7dffa8, transparent: true, opacity: 0.9, depthTest: false, toneMapped: false });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.1, 10), mat), head = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.05, 14), mat); shaft.position.y = 0.05; head.position.y = 0.125; g.add(shaft, head); g.renderOrder = 40; shaft.renderOrder = head.renderOrder = 40; scene.add(g);
    P.arrow = { set: (pos, dir, k = 1) => { g.visible = k > 0.02; mat.opacity = 0.9 * k; g.position.copy(pos); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()); } }; }
  if (list.includes('dumbbell')) { const g = new THREE.Group(); const bar = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 10), dark, g); bar.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) { const d = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.035, 18), dark, g); d.rotation.z = Math.PI / 2; d.position.x = s * 0.07; } scene.add(g);
    P.dumbbell = { set: (pos, axis) => { g.position.copy(pos); g.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), axis.clone().normalize()); } }; }
  if (list.includes('post')) { const m = mesh(new THREE.CylinderGeometry(0.035, 0.045, 1, 14), dark, scene);
    P.post = { set: (x, z, h = 0.3) => { m.scale.set(1, h, 1); m.position.set(x, h / 2, z); } }; }
  if (list.includes('roll')) { const m = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 18), new THREE.MeshStandardMaterial({ color: 0x3a6d7c, roughness: 0.9 }), scene); m.rotation.z = Math.PI / 2;
    P.roll = { set: (pos, axis) => { m.position.copy(pos); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize()); } }; }
  if (list.includes('pad')) { const m = mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.07, 32), new THREE.MeshStandardMaterial({ color: 0x2f6f8a, roughness: 0.85 }), scene);
    P.pad = { set: (x, z) => { m.position.set(x, 0.035, z); } }; }
  if (list.includes('bar')) { const g = new THREE.Group(); scene.add(g);
    const bar = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.6, 24), pad, g); bar.rotation.z = Math.PI / 2;
    const posts = [-1, 1].map((s) => { const p = mesh(new THREE.BoxGeometry(0.045, 1, 0.045), dark, g); p.userData.s = s; return p; });
    const feet = [-1, 1].map((s) => { const f = mesh(new THREE.BoxGeometry(0.1, 0.02, 0.22), dark, g); f.position.set(s * 0.33, 0.01, 0); return f; });
    P.bar = { set: (x, y, z) => { g.position.set(x, 0, z); bar.position.y = y; for (const p of posts) { p.scale.y = y; p.position.set(p.userData.s * 0.33, y / 2, 0); } void feet; } }; }
  if (list.includes('bench')) { const g = new THREE.Group(); scene.add(g);
    const top = mesh(new THREE.BoxGeometry(0.3, 0.06, 1.0), pad, g), legs = [-1, 1].map((s) => { const l = mesh(new THREE.BoxGeometry(0.24, 1, 0.05), dark, g); l.userData.s = s; return l; });
    P.bench = { set: (x, topY, z, rot = 0) => { g.position.set(x, 0, z); g.rotation.y = rot; top.position.y = topY - 0.03; for (const l of legs) { const h = topY - 0.06; l.scale.y = h; l.position.set(0, h / 2, l.userData.s * 0.4); } } }; }
  return P;
}
// linee guida: ginocchio sopra la punta del piede
function makeGuides(scene) {
  const mat = new THREE.MeshBasicMaterial({ color: RIM, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const G = {};
  for (const S of ['Left', 'Right']) { const line = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1, 8), mat), dot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 16, 12), mat);
    line.renderOrder = 30; dot.renderOrder = 30; scene.add(line, dot); G[S] = { line, dot }; }
  return { mat, set: (S, toe, knee, k) => { const { line, dot } = G[S]; mat.opacity = 0.85 * k; line.visible = dot.visible = k > 0.01;
    const top = knee.y + 0.1; line.scale.y = top; line.position.set(toe.x, top / 2, toe.z + 0.06); dot.position.set(knee.x, knee.y, knee.z + 0.07); } };
}

export default function ExerciseDemo({ demo, isEN = false, kit, height = 300, onFail }) {
  const wrapRef = useRef(null), cueRef = useRef(null), badRef = useRef(null), fillRefs = useRef([]), stateRef = useRef({});
  const failRef = useRef(onFail); failRef.current = onFail;
  const D = demo ? getDemo(demo.id, demo) : null;
  const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(reduced);
  const [slow, setSlow] = useState(false);
  const [hint, setHint] = useState(true);
  useEffect(() => { const id = setTimeout(() => setHint(false), 6000); return () => clearTimeout(id); }, []);
  const props = useRef({}); props.current = { kit, isEN, paused, slow };

  useEffect(() => {
    const wrap = wrapRef.current; if (!wrap || !D) return undefined;
    const fail = () => { setFailed(true); if (failRef.current) failRef.current(); };
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'display:block;width:100%;height:100%;cursor:grab;touch-action:pan-y';
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', (props.current.isEN ? '3D demonstration: ' : 'Dimostrazione 3D: ') + (props.current.isEN ? D.title.en : D.title.it));
    wrap.prepend(canvas);
    const S = stateRef.current; let dead = false, raf = 0, R;
    try { R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
    catch (err) { canvas.remove(); fail(); return undefined; }
    R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.setClearColor(0x000000, 0);
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(D.cam.fov, 1, 0.05, 40);
    scene.add(new THREE.HemisphereLight(0xbcd6ff, 0x16261c, 0.95));
    const key = new THREE.DirectionalLight(0xfff1e2, 2.3); key.position.set(1.6, 4.2, 2.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 10 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; scene.add(key, key.target);
    const rim = new THREE.DirectionalLight(0x9fffd0, 2.2); rim.position.set(-3, 2.6, -3.5); scene.add(rim);
    // pavimento: alone verde + ombra
    const disk = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: radialTex([[0, 'rgba(125,255,168,0.16)'], [0.5, 'rgba(125,255,168,0.05)'], [1, 'rgba(125,255,168,0)']]), transparent: true, depthWrite: false }));
    disk.rotation.x = -Math.PI / 2; disk.position.y = 0.001; scene.add(disk);
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShadowMaterial({ opacity: 0.42 })); shadowPlane.rotation.x = -Math.PI / 2; shadowPlane.position.y = 0.002; shadowPlane.receiveShadow = true; scene.add(shadowPlane);
    const holder = new THREE.Group(); scene.add(holder);
    const U = { rim: { value: 0.55 }, rimC: { value: new THREE.Color(RIM) }, ga: { value: new THREE.Color(D.tone === 'stretch' ? GLOW_STRETCH : GLOW_A) }, gb: { value: new THREE.Color(D.tone === 'stretch' ? GLOW_STRETCH : D.sameColor ? GLOW_A : GLOW_B) }, gi: { value: new THREE.Vector2(0, 0) } };
    const ctx = { props: makeProps(scene, D.props || []), guides: D.guides ? makeGuides(scene) : null };
    let rig = null, SURF = null, regions = null, decals = [], kitSig = '';
    const view = { yaw: D.cam.yaw * Math.PI / 180, pitch: D.cam.pitch * Math.PI / 180 };
    S.view = view; S.t0 = performance.now(); S.acc = 0; S.last = performance.now(); S.phase = -1; S.manual = null; S.bad = 0;
    const rimG = new THREE.Color(RIM), rimR = new THREE.Color(RIM_BAD);

    loadMannequin().then(({ gl, root, B, SURF: surf, JOINTS }) => {
      if (dead) return; holder.add(root); SURF = surf;
      if (!SURF || !B.Hips) throw new Error('modello senza corpo');
      const frame = masculinize(SURF, JOINTS, B);
      regions = makeRegions(SURF, frame);
      SURF.material = bodyMaterial(U, false);
      SURF.geometry.setAttribute('aGlow', new THREE.BufferAttribute(regions.glow(D.muscles.a, D.muscles.b), 2));
      if (JOINTS) { JOINTS.material = bodyMaterial(U, true); JOINTS.geometry.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(JOINTS.geometry.attributes.position.count * 2), 2)); JOINTS.castShadow = true; }
      SURF.castShadow = true;
      decals = addKit(SURF, B, frame, props.current.kit || {}); kitSig = JSON.stringify(props.current.kit || {});
      const restoreBones = captureRest(root, gl.animations.find((a) => a.name === 'idle') || gl.animations[0], B);
      rig = makeRig(B, holder);
      rig.restore = () => { restoreBones(); holder.position.set(0, 0, 0); holder.rotation.set(0, 0, 0); holder.updateMatrixWorld(true); };
      S.ready = true; setReady(true);
      if (import.meta.env.DEV) window.__exdemo = { S, B, rig, holder, cam, scene, D, render: () => frame1(true) };
    }).catch(() => { if (!dead) { dead = true; cancelAnimationFrame(raf); fail(); } });

    const resize = () => { const w = wrap.clientWidth || 360, h = wrap.clientHeight || height; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    resize(); const ro = new ResizeObserver(resize); ro.observe(wrap);
    S.visible = true; const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((en) => { S.visible = en[0] ? en[0].isIntersecting : true; }) : null; if (io) io.observe(wrap);

    // trascina per girare; un tocco mette in pausa / riprende
    const down = (e) => { S.drag = { x: e.clientX, y: e.clientY, yaw: view.yaw, moved: 0 }; canvas.setPointerCapture?.(e.pointerId); canvas.style.cursor = 'grabbing'; };
    const move = (e) => { const d = S.drag; if (!d) return; const dx = e.clientX - d.x; d.moved = Math.max(d.moved, Math.abs(dx) + Math.abs(e.clientY - d.y)); view.yaw = d.yaw - dx * 0.011; };
    const up = () => { const d = S.drag; S.drag = null; canvas.style.cursor = 'grab'; if (d && d.moved < 6 && S.onTap) S.onTap(); };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); window.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { S.drag = null; });

    const tgt = new THREE.Vector3(...D.cam.target);
    function frame1(force) {
      const now = performance.now(), P = props.current, dt = Math.min(0.1, (now - S.last) / 1000); S.last = now;
      if (!P.paused) S.acc += dt * (P.slow ? 0.5 : 1);
      const t = S.manual != null ? S.manual : S.acc, tl = ((t % D.dur) + D.dur) % D.dur;
      // camera: inquadra tutto l'esercizio qualunque sia la forma del riquadro
      const f = Math.tan((D.cam.fov * Math.PI / 180) / 2), [fw, fh] = D.fit || [1.6, 1.6], dist = Math.max(fh / 2 / (f * 0.72), fw / 2 / (f * cam.aspect * 0.94));
      const vw = R.domElement.width, vh = R.domElement.height; cam.setViewOffset(vw, vh, 0, vh * 0.07, vw, vh);   // soggetto un po' più in alto: sotto ci sono i consigli
      cam.position.set(tgt.x + dist * Math.sin(view.yaw) * Math.cos(view.pitch), tgt.y + dist * Math.sin(view.pitch), tgt.z + dist * Math.cos(view.yaw) * Math.cos(view.pitch)); cam.lookAt(tgt);
      if (S.ready && rig) {
        const sig = JSON.stringify(P.kit || {});
        if (sig !== kitSig) { kitSig = sig;
          for (const m of decals) { const c = badgeCanvas(m.userData.kind, P.kit || {}); m.material.map.dispose(); m.material.map = new THREE.CanvasTexture(c); m.material.map.colorSpace = THREE.SRGBColorSpace; m.material.needsUpdate = true; m.visible = !(m.userData.kind === 'flag' && P.kit?.flag === 'none'); } }
        rig.restore(); D.pose(rig, tl, ctx); holder.updateMatrixWorld(true);
        const [ea, eb] = D.effort(tl), pulse = 0.9 + 0.1 * Math.sin(t * 6.5); U.gi.value.set(ea * pulse, eb * pulse);
        // fase e consiglio
        let ph = D.phases.findIndex((p) => tl >= p.a && tl < p.b); if (ph < 0) ph = D.phases.length - 1;
        if (ph !== S.phase || force) { S.phase = ph; const el = cueRef.current, bd = badRef.current, isBad = !!D.phases[ph].bad;
          if (el) { el.textContent = P.isEN ? D.phases[ph].en : D.phases[ph].it; el.style.color = isBad ? '#ffb3ad' : '#f2fff7'; if (!force && el.animate) el.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'ease-out' }); }
          if (bd) bd.style.display = isBad ? 'inline-flex' : 'none'; }
        // errore mostrato: contorno che diventa rosso (e torna verde)
        const badT = D.phases[ph].bad ? 1 : 0; S.bad = S.manual != null ? badT : S.bad + (badT - S.bad) * Math.min(1, dt * 6); U.rimC.value.copy(rimG).lerp(rimR, S.bad); U.rim.value = 0.55 + 0.35 * S.bad;
        D.phases.forEach((p, i) => { const el = fillRefs.current[i]; if (el) el.style.transform = `scaleX(${i < ph ? 1 : i > ph ? 0 : (tl - p.a) / (p.b - p.a)})`; });
      }
      R.render(scene, cam);
    }
    // 30 immagini al secondo bastano per un movimento lento e consumano metà batteria
    let lastDraw = 0;
    const loop = (now) => { if (dead) return; raf = requestAnimationFrame(loop); if (document.hidden || !S.visible) { S.last = performance.now(); return; } if (now - lastDraw < 30) return; lastDraw = now; frame1(false); };
    raf = requestAnimationFrame(loop);
    return () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); if (io) io.disconnect(); window.removeEventListener('pointerup', up);
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); } } });
      R.dispose(); R.forceContextLoss?.(); canvas.remove(); if (import.meta.env.DEV && window.__exdemo && window.__exdemo.S === S) delete window.__exdemo; };
  }, [demo && demo.id, demo && demo.slow]);   // eslint-disable-line react-hooks/exhaustive-deps

  stateRef.current.onTap = () => setPaused((p) => !p);
  if (!D || failed) return null;
  const btn = { width: 34, height: 34, borderRadius: 12, border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(10,16,13,0.62)', color: '#eafff2', display: 'grid', placeItems: 'center', cursor: 'pointer', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', fontFamily: FONT, fontSize: 11, fontWeight: 700, padding: 0 };
  const label = isEN ? D.label.en : D.label.it;
  return (
    <div ref={wrapRef} style={{ position: 'relative', height, borderRadius: 20, overflow: 'hidden', background: 'radial-gradient(120% 90% at 50% 70%, rgba(52,201,122,0.10), rgba(8,13,11,0) 60%), linear-gradient(180deg, #0d1512 0%, #08100c 100%)', border: '1px solid rgba(125,255,168,0.14)', userSelect: 'none', WebkitUserSelect: 'none' }}>
      <div style={{ position: 'absolute', top: 10, left: 10, display: 'flex', alignItems: 'center', gap: 7, padding: '6px 10px 6px 8px', borderRadius: 999, background: 'rgba(10,16,13,0.62)', border: '1px solid rgba(255,255,255,0.10)', fontFamily: FONT, fontSize: 12, fontWeight: 600, color: '#eafff2', pointerEvents: 'none', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' }}>
        <span style={{ width: 8, height: 8, borderRadius: 99, background: D.tone === 'stretch' ? '#39c6ff' : '#ff6a3d', boxShadow: `0 0 10px ${D.tone === 'stretch' ? '#39c6ff' : '#ff6a3d'}` }} />{label}
      </div>
      <div style={{ position: 'absolute', top: 10, right: 10, display: 'flex', gap: 6 }}>
        <button type="button" style={{ ...btn, width: 'auto', padding: '0 10px', color: slow ? '#0b1410' : '#eafff2', background: slow ? '#7DFFA8' : btn.background }} onClick={() => setSlow((s) => !s)} aria-pressed={slow} aria-label={isEN ? 'Slow motion' : 'Rallenta'}>0.5×</button>
        <button type="button" style={btn} onClick={() => setPaused((p) => !p)} aria-label={paused ? (isEN ? 'Play' : 'Riproduci') : (isEN ? 'Pause' : 'Pausa')}>
          {paused ? <Play size={15} weight="fill" /> : <Pause size={15} weight="fill" />}
        </button>
      </div>
      {!ready && <img src={`${import.meta.env.BASE_URL || '/'}demos/${D.id}.webp`} alt="" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.9, pointerEvents: 'none' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
      {!ready && <div role="status" style={{ position: 'absolute', left: 0, right: 0, bottom: 16, textAlign: 'center', fontFamily: FONT, fontSize: 12.5, color: 'rgba(234,255,242,0.7)', pointerEvents: 'none' }}>{isEN ? 'Loading the demo…' : 'Carico la dimostrazione…'}</div>}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '26px 12px 9px', background: 'linear-gradient(180deg, rgba(8,13,11,0) 0%, rgba(8,13,11,0.82) 55%)', pointerEvents: 'none' }}>
        <div aria-hidden="true" style={{ minHeight: 37, display: 'flex', alignItems: 'flex-end', gap: 7, flexWrap: 'wrap' }}>
          <span ref={badRef} style={{ display: 'none', alignItems: 'center', gap: 4, padding: '2px 7px', borderRadius: 6, background: 'rgba(255,59,59,0.18)', border: '1px solid rgba(255,90,90,0.55)', color: '#ff8f87', fontFamily: FONT, fontSize: 11, fontWeight: 800, letterSpacing: '0.06em' }}>{isEN ? 'MISTAKE' : 'ERRORE'}</span>
          <span ref={cueRef} style={{ fontFamily: FONT, fontSize: 15, lineHeight: 1.25, fontWeight: 650, color: '#f2fff7', textShadow: '0 1px 8px rgba(0,0,0,0.6)' }} />
        </div>
        <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
          {D.phases.map((p, i) => (
            <div key={i} style={{ flex: p.b - p.a, height: 3, borderRadius: 3, background: 'rgba(255,255,255,0.14)', overflow: 'hidden' }}>
              <div ref={(el) => { fillRefs.current[i] = el; }} style={{ height: '100%', background: '#7DFFA8', transformOrigin: 'left', transform: 'scaleX(0)' }} />
            </div>
          ))}
        </div>
        <div style={{ marginTop: 6, fontFamily: FONT, fontSize: 10.5, color: 'rgba(234,255,242,0.5)', display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ opacity: hint ? 1 : 0, transition: 'opacity 600ms' }}>{isEN ? 'Drag to rotate' : 'Trascina per girare'}</span><span style={{ whiteSpace: 'nowrap', marginLeft: 8 }}>{D.source}</span>
        </div>
      </div>
    </div>
  );
}
