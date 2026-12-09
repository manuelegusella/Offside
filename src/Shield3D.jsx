// src/Shield3D.jsx
// Scudo 3D: il manichino a raggi X dei video di Offside, con la maglia dell'utente (numero, bandiera,
// colori) e le zone da proteggere che si accendono (verde / giallo / rosso). Caricato solo quando serve
// (React.lazy), così three.js non pesa sul resto dell'app. Gira tutto sul telefono.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';   // il modello è compresso (EXT_meshopt_compression)
import { prefetchShieldModel } from './shieldModel.js';
import { badgeCanvas, masculinize, addKit } from './mannequin.js';   // manichino condiviso con le dimostrazioni degli esercizi

const LEVEL_COL = { verde: 0x34c97a, giallo: 0xffb25c, rosso: 0xff6b5e, lock: 0x6f8579 };
// rotazione del corpo (gradi) che mostra meglio ogni zona, e altezza del punto da inquadrare
const FACING = { thigh: 180, calf_region: 180, lower_back: 180, hip_groin: 0, knee: 0, ankle_foot: 20, shoulder_arm: 25, hand_wrist: 15 };
const FOCUS_Y = { thigh: 0.72, hip_groin: 0.88, knee: 0.52, calf_region: 0.34, ankle_foot: 0.18, lower_back: 1.02, shoulder_arm: 1.32, hand_wrist: 0.9 };
const SIDED = { thigh: 1, hip_groin: 1, knee: 1, calf_region: 1, ankle_foot: 1, lower_back: 0, shoulder_arm: 1, hand_wrist: 1 };

// ------------------------------------------------------------------ texture disegnate a mano
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.16, 'rgba(255,255,255,0.95)'); r.addColorStop(0.34, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function ringTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 7;
  g.setLineDash([18, 10]); g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// punti delle zone, nello spazio del corpo (x verso la sinistra del giocatore, y su, z avanti)
function zonePoints(B, holder) {
  const w = (n) => { const p = new THREE.Vector3(); B[n].getWorldPosition(p); return holder.worldToLocal(p); };
  const mid = (a, b, t) => a.clone().lerp(b, t), pts = {};
  for (const s of ['L', 'R']) { const S = s === 'L' ? 'Left' : 'Right', sg = s === 'L' ? 1 : -1, up = w(`${S}UpLeg`), kn = w(`${S}Leg`), ft = w(`${S}Foot`);
    pts[`thigh_${s}`] = mid(up, kn, 0.45).add(new THREE.Vector3(0, 0, -0.07));
    pts[`hip_groin_${s}`] = mid(up, kn, 0.14).add(new THREE.Vector3(-0.045 * sg, 0, 0.05));
    pts[`knee_${s}`] = kn.clone().add(new THREE.Vector3(0, 0.01, 0.06));
    pts[`calf_region_${s}`] = mid(kn, ft, 0.32).add(new THREE.Vector3(0, 0, -0.06));
    pts[`ankle_foot_${s}`] = ft.clone().add(new THREE.Vector3(0, 0.02, 0.02));
    pts[`shoulder_arm_${s}`] = w(`${S}Arm`).add(new THREE.Vector3(0, 0.03, 0));
    pts[`hand_wrist_${s}`] = w(`${S}Hand`).add(new THREE.Vector3(0.035 * sg, 0, 0)); }
  pts.lower_back = w('Spine').add(new THREE.Vector3(0, 0.02, -0.12));
  return pts;
}

export default function Shield3D({ zones, locked = false, kit, selected = null, onSelect, onFail, height = 440, labels = {}, isEN = false, scanKey = 0 }) {
  const wrapRef = useRef(null), calloutRef = useRef(null), stateRef = useRef({});
  const [failed, setFailedRaw] = useState(false);
  const failRef = useRef(onFail); failRef.current = onFail;
  const setFailed = (v) => { setFailedRaw(v); if (v && failRef.current) failRef.current(); };
  const props = useRef({}); props.current = { zones, locked, kit, selected, onSelect, labels, isEN };

  useEffect(() => {
    const wrap = wrapRef.current; if (!wrap) return undefined;
    // tela nuova a ogni avvio: una tela già usata e chiusa (contesto WebGL rilasciato) non si può riusare
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'display:block;width:100%;height:100%;cursor:grab;touch-action:pan-y';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', props.current.isEN ? '3D body: drag to rotate, tap an area' : 'Corpo in 3D: trascina per ruotare, tocca una zona');
    wrap.prepend(canvas);
    const S = stateRef.current; let dead = false, raf = 0;
    let R;
    try { R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
    catch (err) { canvas.remove(); setFailed(true); return undefined; }   // telefono senza WebGL: la pagina mostra l'elenco delle zone
    R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1; R.setClearColor(0x000000, 0);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
    scene.add(new THREE.HemisphereLight(0xa8c8ff, 0x16261c, 0.9)); const key = new THREE.DirectionalLight(0xfff2e0, 2.4); key.position.set(3, 6, 4); scene.add(key); const rim = new THREE.DirectionalLight(0x9fe0ff, 3); rim.position.set(-4, 3, -5); scene.add(rim);
    const holder = new THREE.Group(); scene.add(holder);
    const UX = { value: 0.9 }, UXA = { value: 1 }, UXC = { value: new THREE.Color(0x8dffc6) };
    const xray = (m) => { m.onBeforeCompile = (sh) => { sh.uniforms.uX = UX; sh.uniforms.uXA = UXA; sh.uniforms.uXC = UXC;
      sh.fragmentShader = 'uniform float uX; uniform float uXA; uniform vec3 uXC;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
        { float fr = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.2); vec3 xr = uXC * (0.10 + 1.35 * fr);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, xr, uX); gl_FragColor.a = mix(gl_FragColor.a, (0.04 + 0.85 * fr) * uXA, uX); }`); }; m.customProgramCacheKey = () => 'xr'; };
    // pavimento: disco luminoso
    const fc = document.createElement('canvas'); fc.width = fc.height = 256; { const g = fc.getContext('2d'), r = g.createRadialGradient(128, 128, 10, 128, 128, 128); r.addColorStop(0, 'rgba(125,255,168,0.55)'); r.addColorStop(0.55, 'rgba(125,255,168,0.12)'); r.addColorStop(1, 'rgba(125,255,168,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }
    const floorTex = new THREE.CanvasTexture(fc); const floor = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.005; scene.add(floor);
    // anello di scansione
    const scan = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.42, 64), new THREE.MeshBasicMaterial({ color: 0x7dffa8, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    scan.rotation.x = -Math.PI / 2; scene.add(scan);
    const GLOW = glowTex(), RING = ringTex(), spots = [], rings = [];
    const B = {}; let SURF = null, JOINTS = null, mixer = null, decals = [], kitSig = '';
    S.yaw = 0.35; S.yawV = 0; S.drag = null; S.t0 = performance.now(); S.camY = 0.93; S.camD = 3.7;

    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const onModel = (gl) => {
      if (dead) return; const root = gl.scene; holder.add(root);
      root.traverse((o) => { if (o.isBone) B[o.name.replace(/^mixamorig:?/, '')] = o;
        if (o.isMesh) { o.frustumCulled = false;
          if (o.name === 'Beta_Surface') { SURF = o; o.material = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.38, metalness: 0.06, transparent: true }); xray(o.material); o.renderOrder = 10; }
          if (o.name === 'Beta_Joints') { JOINTS = o; o.material = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.5, metalness: 0.2, transparent: true }); xray(o.material); o.renderOrder = 11; } } });
      root.updateMatrixWorld(true);
      if (SURF && B.Hips) { const frame = masculinize(SURF, JOINTS, B); S.frame = frame; decals = addKit(SURF, B, frame, props.current.kit || {}); kitSig = JSON.stringify(props.current.kit || {}); }
      const clip = gl.animations.find((a) => a.name === 'idle') || gl.animations[0]; if (clip) { mixer = new THREE.AnimationMixer(root); mixer.clipAction(clip).play(); }
      for (const z of Object.keys(FACING)) for (const s of (SIDED[z] ? ['L', 'R'] : [''])) {
        const id = s ? `${z}_${s}` : z, sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0xffffff, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
        sp.userData = { zone: z, side: s, id, ph: Math.random() * 6 }; sp.renderOrder = 20; scene.add(sp); spots.push(sp);
        const rg = new THREE.Sprite(new THREE.SpriteMaterial({ map: RING, color: 0xffffff, transparent: true, depthTest: false, depthWrite: false, opacity: 0 })); rg.userData = { id, zone: z }; rg.renderOrder = 21; scene.add(rg); rings.push(rg); }
      S.ready = true; S.t0 = performance.now();
      if (import.meta.env.DEV) window.__shield = { S, B, spots, mixer, SURF, holder, cam };
    };
    const onModelError = () => { if (!dead) { dead = true; cancelAnimationFrame(raf); setFailed(true); } };
    // il file arriva dalla cache condivisa (scaricato una volta sola), poi si legge da capo a ogni apertura
    prefetchShieldModel().then((ab) => { if (!dead) loader.parse(ab.slice(0), '', onModel, onModelError); }).catch(onModelError);

    const resize = () => { const w = wrap.clientWidth || 360, h = wrap.clientHeight || height; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    resize(); const ro = new ResizeObserver(resize); ro.observe(wrap);
    // fuori dallo schermo (pagina scorsa più giù) non disegna: risparmia batteria
    S.visible = true; const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((en) => { S.visible = en[0] ? en[0].isIntersecting : true; }) : null; if (io) io.observe(wrap);

    // trascina per ruotare, tocca una zona per aprirla
    const pick = (cx, cy) => { const r = canvas.getBoundingClientRect(), nd = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), rc = new THREE.Raycaster(); rc.setFromCamera(nd, cam);
      const hit = rc.intersectObjects(spots.filter((s) => s.visible), false)[0]; const fn = props.current.onSelect; if (fn) fn(hit ? hit.object.userData.zone : null); };
    const down = (e) => { S.drag = { x: e.clientX, y: e.clientY, yaw: S.yaw, moved: 0, t: performance.now() }; S.lastX = e.clientX; S.lastT = performance.now(); canvas.setPointerCapture?.(e.pointerId); };
    const move = (e) => { const d = S.drag; if (!d) return; const dx = e.clientX - d.x; d.moved = Math.max(d.moved, Math.abs(dx) + Math.abs(e.clientY - d.y)); S.yaw = d.yaw + dx * 0.012; const now = performance.now(); S.yawV = (e.clientX - S.lastX) * 0.012 / Math.max(1, now - S.lastT) * 16; S.lastX = e.clientX; S.lastT = now; S.userT = now; };
    const up = (e) => { const d = S.drag; S.drag = null; if (d && d.moved < 7) pick(e.clientX, e.clientY); };
    const cancel = () => { S.drag = null; };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); window.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', cancel);

    const clock = new THREE.Clock(); const tmp = new THREE.Vector3(), proj = new THREE.Vector3();
    const loop = () => { if (dead) return; raf = requestAnimationFrame(loop); if (document.hidden || !S.visible) { clock.getDelta(); return; }
      const dt = Math.min(0.05, clock.getDelta()), now = performance.now(), P = props.current, t = (now - S.t0) / 1000;
      if (mixer) mixer.update(dt);
      // maglia aggiornata se cambia
      const sig = JSON.stringify(P.kit || {}); if (S.ready && sig !== kitSig) { kitSig = sig; for (const m of decals) { const c = badgeCanvas(m.userData.kind, P.kit || {}); m.material.map.dispose(); m.material.map = new THREE.CanvasTexture(c); m.material.map.colorSpace = THREE.SRGBColorSpace; m.material.needsUpdate = true; m.visible = !(m.userData.kind === 'flag' && P.kit?.flag === 'none'); } }
      UXC.value.setHex(P.locked ? 0x9aa3a8 : 0x8dffc6);
      // rotazione: libera, automatica, o verso la zona scelta
      const sel = P.selected;
      if (!S.drag) { if (sel && FACING[sel] !== undefined) { const zs = P.zones?.[sel], sideOff = zs && zs.side ? (zs.side === 'L' ? -0.5 : 0.5) * (FACING[sel] === 180 ? -1 : 1) : 0; let target = FACING[sel] * Math.PI / 180 + sideOff;
          let dy = ((target - S.yaw) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; S.yaw += dy * Math.min(1, dt * 4); S.yawV = 0; }
        else { S.yaw += S.yawV; S.yawV *= 0.93; if (!S.userT || now - S.userT > 2500) S.yaw += dt * 0.22; } }
      holder.rotation.y = S.yaw;
      const fy = sel ? FOCUS_Y[sel] ?? 0.93 : 0.93, fd = sel ? 2.4 : 3.7; S.camY += (fy - S.camY) * Math.min(1, dt * 3); S.camD += (fd - S.camD) * Math.min(1, dt * 3);
      cam.position.set(0, S.camY + 0.12, S.camD); cam.lookAt(0, S.camY, 0);
      // scansione all'apertura
      const su = Math.min(1, t / 1.7), sy = 0.02 + 1.85 * su; scan.position.y = sy; scan.material.opacity = su < 1 ? 0.9 * Math.sin(su * Math.PI) : 0; scan.scale.setScalar(1 + 0.15 * Math.sin(su * Math.PI));
      if (S.ready) { holder.updateMatrixWorld(true); const pts = zonePoints(B, holder), fwd = cam.getWorldDirection(new THREE.Vector3());
        for (let i = 0; i < spots.length; i++) { const sp = spots[i], rg = rings[i], { zone, side, id, ph } = sp.userData, z = P.zones?.[zone];
          const p = pts[id]; if (!p) { sp.visible = false; rg.visible = false; continue; } tmp.copy(p); holder.localToWorld(tmp); sp.position.copy(tmp); rg.position.copy(tmp);
          const lvl = P.locked || !z ? 'lock' : (side ? (side === 'L' ? z.levelL : z.levelR) : z.level), score = P.locked || !z ? 30 : (side ? (side === 'L' ? z.L : z.R) : z.score);
          const shown = Math.max(0, Math.min(1, (sy - p.y) / 0.25 + (su >= 1 ? 1 : 0)));
          const pulse = lvl === 'rosso' ? 1 + 0.22 * Math.sin(t * 5 + ph) : lvl === 'giallo' ? 1 + 0.1 * Math.sin(t * 3 + ph) : 1, isSel = sel === zone;
          const behind = tmp.x * fwd.x + tmp.z * fwd.z > 0.015;   // zona dall'altra parte del corpo: più piccola e più tenue
          const size = (P.locked ? 0.11 : 0.095 + 0.0016 * score) * pulse * (isSel ? 1.25 : 1) * (sel && !isSel ? 0.75 : 1) * (behind && !isSel ? 0.8 : 1);
          sp.scale.setScalar(size * shown + 0.0001); sp.material.color.setHex(LEVEL_COL[lvl]); sp.material.opacity = (P.locked ? 0.55 : lvl === 'verde' ? 0.55 : 0.95) * (sel && !isSel ? 0.45 : 1) * (behind && !isSel ? 0.4 : 1); sp.visible = shown > 0.02;
          rg.visible = isSel && !P.locked && (!side || !z?.side || side === z.side); rg.material.opacity = isSel ? 0.9 : 0; rg.material.color.setHex(LEVEL_COL[lvl]); rg.material.rotation = t * 1.2; rg.scale.setScalar(size * 1.6); }
        // etichetta della zona scelta
        const co = calloutRef.current; if (co) { const sp = sel && spots.find((s) => s.userData.zone === sel && (!s.userData.side || !P.zones?.[sel]?.side || s.userData.side === P.zones[sel].side));
          if (sp && sp.visible) { proj.copy(sp.position).project(cam); const w = canvas.clientWidth, h = canvas.clientHeight, x = (proj.x * 0.5 + 0.5) * w, y = (-proj.y * 0.5 + 0.5) * h;
            co.style.opacity = '1'; co.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
            // etichetta dal lato dove c'è spazio (a destra del punto se è nella metà sinistra, altrimenti a sinistra)
            if (co.firstChild) { const lw = co.firstChild.offsetWidth || 180, pad = 8;
              co.firstChild.style.transform = x + 16 + lw <= w - pad ? 'translate(16px, -50%)' : x - 16 - lw >= pad ? 'translate(calc(-100% - 16px), -50%)'
                : `translate(${Math.round(Math.max(pad, Math.min(w - pad - lw, x - lw / 2)) - x)}px, calc(-100% - 26px))`; } } else co.style.opacity = '0'; } }
      R.render(scene, cam);
    };
    loop();
    return () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); if (io) io.disconnect(); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', cancel);
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); } });
      GLOW.dispose(); RING.dispose(); floorTex.dispose(); R.dispose(); R.forceContextLoss(); canvas.remove(); };
  }, [height]);

  useEffect(() => { stateRef.current.t0 = performance.now(); }, [scanKey]);

  if (failed) return null;
  const sel = selected && zones?.[selected];
  const lvlTxt = (l) => (isEN ? { rosso: 'Protect now', giallo: 'Keep an eye on it', verde: 'OK' } : { rosso: 'Da blindare', giallo: 'Da curare', verde: 'Ok' })[l] || '';
  const col = (l) => ({ rosso: '#FF6B5E', giallo: '#FFB25C', verde: '#34C97A' })[l] || '#9DB3A7';
  return (
    <div ref={wrapRef} className="relative w-full select-none" style={{ position: 'relative', width: '100%', height, touchAction: 'pan-y' }}>
      <div ref={calloutRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-0" style={{ opacity: 0, transition: 'opacity 160ms ease' }}>
        {sel && !locked && (
          <div style={{ transform: 'translate(16px, -50%)', whiteSpace: 'nowrap' }} className="text-[12px] font-bold">
            <span style={{ background: 'rgba(4,10,7,0.86)', border: `1.5px solid ${col(sel.level)}`, color: '#ECF5EF', boxShadow: `0 0 18px ${col(sel.level)}66` }} className="rounded-full px-3 py-1.5 inline-flex items-center gap-2">
              <span style={{ width: 8, height: 8, borderRadius: 8, background: col(sel.level), display: 'inline-block' }} />{labels[selected] || selected} · {lvlTxt(sel.level)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
