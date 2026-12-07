// src/Shield3D.jsx
// Scudo 3D: il manichino a raggi X dei video di Offside, con la maglia dell'utente (numero, bandiera,
// colori) e le zone da proteggere che si accendono (verde / giallo / rosso). Caricato solo quando serve
// (React.lazy), così three.js non pesa sul resto dell'app. Gira tutto sul telefono.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';   // il modello è compresso (EXT_meshopt_compression)

const MODEL_URL = `${import.meta.env.BASE_URL || '/'}models/xbot.glb`;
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
const FLAGS = {
  it: (g, x, y, w, h) => ['#009246', '#f4f6f8', '#ce2b37'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x + i * w / 3, y, w / 3 + 1, h); }),
  fr: (g, x, y, w, h) => ['#0b3ea8', '#f4f6f8', '#e2232f'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x + i * w / 3, y, w / 3 + 1, h); }),
  ro: (g, x, y, w, h) => ['#002b7f', '#fcd116', '#ce1126'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x + i * w / 3, y, w / 3 + 1, h); }),
  be: (g, x, y, w, h) => ['#111111', '#fdda24', '#ef3340'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x + i * w / 3, y, w / 3 + 1, h); }),
  de: (g, x, y, w, h) => ['#111111', '#dd0000', '#ffce00'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x, y + i * h / 3, w, h / 3 + 1); }),
  nl: (g, x, y, w, h) => ['#ae1c28', '#f4f6f8', '#21468b'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x, y + i * h / 3, w, h / 3 + 1); }),
  es: (g, x, y, w, h) => { g.fillStyle = '#c60b1e'; g.fillRect(x, y, w, h); g.fillStyle = '#ffc400'; g.fillRect(x, y + h / 4, w, h / 2); },
  pt: (g, x, y, w, h) => { g.fillStyle = '#046a38'; g.fillRect(x, y, w * 0.4, h); g.fillStyle = '#da291c'; g.fillRect(x + w * 0.4, y, w * 0.6, h); g.fillStyle = '#ffe900'; g.beginPath(); g.arc(x + w * 0.4, y + h / 2, w * 0.13, 0, 7); g.fill(); },
  en: (g, x, y, w, h) => { g.fillStyle = '#f4f6f8'; g.fillRect(x, y, w, h); g.fillStyle = '#ce1124'; g.fillRect(x + w * 0.4, y, w * 0.2, h); g.fillRect(x, y + h * 0.42, w, h * 0.16); },
  ch: (g, x, y, w, h) => { g.fillStyle = '#da291c'; g.fillRect(x, y, w, h); g.fillStyle = '#fff'; g.fillRect(x + w * 0.4, y + h * 0.2, w * 0.2, h * 0.5); g.fillRect(x + w * 0.22, y + h * 0.36, w * 0.56, h * 0.18); },
  br: (g, x, y, w, h) => { g.fillStyle = '#009c3b'; g.fillRect(x, y, w, h); g.fillStyle = '#ffdf00'; g.beginPath(); g.moveTo(x + w / 2, y + h * 0.12); g.lineTo(x + w * 0.94, y + h * 0.45); g.lineTo(x + w / 2, y + h * 0.78); g.lineTo(x + w * 0.06, y + h * 0.45); g.closePath(); g.fill(); g.fillStyle = '#002776'; g.beginPath(); g.arc(x + w / 2, y + h * 0.45, w * 0.19, 0, 7); g.fill(); },
  ar: (g, x, y, w, h) => { ['#74acdf', '#f4f6f8', '#74acdf'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x, y + i * h / 3, w, h / 3 + 1); }); g.fillStyle = '#f6b40e'; g.beginPath(); g.arc(x + w / 2, y + h / 2, w * 0.1, 0, 7); g.fill(); },
  ma: (g, x, y, w, h) => { g.fillStyle = '#c1272d'; g.fillRect(x, y, w, h); star(g, x + w / 2, y + h * 0.45, w * 0.22, '#006233', true); },
  sn: (g, x, y, w, h) => { ['#00853f', '#fdef42', '#e31b23'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x + i * w / 3, y, w / 3 + 1, h); }); star(g, x + w / 2, y + h * 0.45, w * 0.12, '#00853f', false); },
  hr: (g, x, y, w, h) => { const n = 5, s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < Math.ceil(h / s); j++) { g.fillStyle = (i + j) % 2 ? '#f4f6f8' : '#ff0000'; g.fillRect(x + i * s, y + j * s, s + 1, s + 1); } },
};
function star(g, cx, cy, r, col, outline) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath();
  if (outline) { g.strokeStyle = col; g.lineWidth = r * 0.16; g.stroke(); } else { g.fillStyle = col; g.fill(); } }
function shieldPath(g, x, y, w, h) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h * 0.55); g.quadraticCurveTo(x + w, y + h * 0.86, x + w / 2, y + h); g.quadraticCurveTo(x, y + h * 0.86, x, y + h * 0.55); g.closePath(); }
function badgeCanvas(kind, kit) {
  const c = document.createElement('canvas'); c.width = 256; c.height = kind === 'num' ? 256 : 300; const g = c.getContext('2d'), x = 18, y = 14, w = 220, h = 270;
  if (kind === 'num') { const n = String(kit.number || 10); g.font = `900 ${n.length > 1 ? 196 : 220}px Arial Black, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 22; g.strokeStyle = kit.colors?.[1] || '#0b0b0b'; g.strokeText(n, 128, 138); g.fillStyle = kit.colors?.[0] || '#e8141c'; g.fillText(n, 128, 138); return c; }
  g.save(); shieldPath(g, x, y, w, h); g.clip();
  if (kind === 'flag') { (FLAGS[kit.flag] || FLAGS.it)(g, x, y, w, h); }
  else { const [a, b] = kit.colors || ['#e8141c', '#0b0b0b']; for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(x + i * w / 5, y, w / 5 + 1, h); } }
  g.restore(); shieldPath(g, x, y, w, h); g.lineWidth = 14; g.strokeStyle = kind === 'flag' ? '#d9b85c' : '#f4f6f8'; g.stroke(); return c;
}

// ------------------------------------------------------------------ manichino da uomo (come nei video, kit ep35)
// (gli attributi del modello sono interlacciati e in parte quantizzati: si leggono con getX/Y/Z/W, che li riportano a float)
const GET = ['getX', 'getY', 'getZ', 'getW'];
const comp = (a, i, k) => a[GET[k]](i);
function toFloat(geo, name) { const a = geo.attributes[name]; if (!a || (a.isBufferAttribute && a.array instanceof Float32Array && !a.normalized)) return;
  const n = a.count, s = a.itemSize, f = new Float32Array(n * s); for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) f[i * s + k] = comp(a, i, k);
  geo.setAttribute(name, new THREE.BufferAttribute(f, s)); }
function masculinize(SURF, JOINTS, BN) {
  const sk = SURF.skeleton, nm = (b) => b.name.replace(/^mixamorig:?/, ''), idx = (n) => sk.bones.indexOf(BN[n]);
  const BW = sk.bones.map((b, i) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(sk.boneInverses[i]).invert()));
  const P = (n) => BW[idx(n)];
  const Lx = P('LeftUpLeg').clone().sub(P('RightUpLeg')).normalize(), Up = P('Neck').clone().sub(P('Hips')).normalize();
  const Fw = new THREE.Vector3().crossVectors(Lx, Up).normalize(); if (P('LeftToeBase').clone().sub(P('LeftFoot')).dot(Fw) < 0) Fw.negate();
  const SP = P('Hips'), HS = P('Spine2').clone().sub(SP).dot(Up) || 0.3;
  const TR = { Hips: [0.84, 1.0, 0.7], Spine: [1.22, 1.02, 1.0], Spine1: [1.24, 0.96, 1.0], Spine2: [1.24, 1.02, 1.04], Neck: [1.5, 1.35, 1.35] };
  const LB = { LeftShoulder: [1.32, 1, 1], RightShoulder: [1.32, 1, 1], LeftArm: [1.2, 1, 1], RightArm: [1.2, 1, 1], LeftForeArm: [1.1, 1, 1], RightForeArm: [1.1, 1, 1], LeftUpLeg: [0.95, 0.78, 0.72], RightUpLeg: [0.95, 0.78, 0.72] };
  const CH = {}; sk.bones.forEach((b, i) => { const c = b.children.find((k) => k.isBone); if (c) CH[i] = sk.bones.indexOf(c); });
  const v = new THREE.Vector3(), o = new THREE.Vector3(), d = new THREE.Vector3(), tmp = new THREE.Vector3();
  for (const mesh of [SURF, JOINTS]) { if (!mesh) continue; const g = mesh.geometry; toFloat(g, 'position');
    const pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, msk = mesh.skeleton, inv = new THREE.Matrix4().copy(mesh.bindMatrix).invert();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mesh.bindMatrix); o.set(0, 0, 0); let ws = 0;
      for (let k = 0; k < 4; k++) { const w = comp(sw, i, k); if (w <= 0) continue; const bone = msk.bones[comp(si, i, k)], bi = sk.bones.indexOf(bone), n = nm(bone); ws += w; let r = v.clone();
        if (TR[n]) { const [sx, sf, sb] = TR[n]; d.copy(v).sub(SP); const du = d.dot(Up), dl = d.dot(Lx), df = d.dot(Fw); r = SP.clone().addScaledVector(Up, du).addScaledVector(Lx, dl * sx).addScaledVector(Fw, df * (df >= 0 ? sf : sb)); }
        else if (LB[n] && bi >= 0 && CH[bi] !== undefined) { const [rr, so, sb] = LB[n], a = BW[bi], b = BW[CH[bi]], ax = tmp.copy(b).sub(a), L = ax.length(); ax.normalize();
          const tt = Math.max(0, Math.min(1, v.clone().sub(a).dot(ax) / L)), c = a.clone().addScaledVector(ax, tt * L); d.copy(v).sub(c);
          const out = n.startsWith('Left') ? 1 : -1, dl = d.dot(Lx), df = d.dot(Fw), top = 1 - Math.min(1, tt / 0.55), kl = (dl * out > 0 ? 1 + (so - 1) * top : 1), kb = (df < 0 ? 1 + (sb - 1) * top : 1);
          r = c.clone().add(d.clone().multiplyScalar(rr)); r.addScaledVector(Lx, dl * rr * (kl - 1)).addScaledVector(Fw, df * rr * (kb - 1)); }
        o.addScaledVector(r, w); }
      if (ws > 0) { o.multiplyScalar(1 / ws);
        if (mesh === JOINTS) { d.copy(o).sub(SP); const hn = d.dot(Up) / HS, dl = d.dot(Lx), df = d.dot(Fw), bump = Math.exp(-Math.pow((hn - 0.32) / 0.42, 2)) * (Math.abs(dl) < 0.22 ? 1 : 0); if (bump > 0.01) o.addScaledVector(Lx, dl * 0.55 * bump).addScaledVector(Fw, df * 0.18 * bump); }
        o.applyMatrix4(inv); pos.setXYZ(i, o.x, o.y, o.z); } }
    pos.needsUpdate = true; g.computeBoundingSphere(); }
  return { SP, Lx, Up, Fw, HS, P };
}
function addKit(SURF, BN, frame, kit) {
  const { SP, Lx, Up, Fw, P } = frame, sk = SURF.skeleton, ib = sk.bones.indexOf(BN.Spine2), BI = sk.boneInverses[ib], hS2 = P('Spine2').clone().sub(SP).dot(Up), pos = SURF.geometry.attributes.position, v = new THREE.Vector3(), out = [];
  const surfPt = (lat, hgt, dir) => { let best = null, bd = -1e9; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(SURF.bindMatrix); const d = v.clone().sub(SP);
    if (Math.abs(d.dot(Lx) - lat) > 0.02 || Math.abs(d.dot(Up) - hgt) > 0.025) continue; const f = d.dot(Fw) * dir; if (f > bd) { bd = f; best = v.clone(); } } return best; };
  const place = (kind, lat, hgt, dir, size, aspect) => { const p0 = surfPt(lat, hgt, dir); if (!p0) return; const nrm = Fw.clone().multiplyScalar(dir), pB = p0.clone().addScaledVector(nrm, 0.014);
    const zA = nrm.clone(), yA = Up.clone().sub(zA.clone().multiplyScalar(Up.dot(zA))).normalize(), xA = new THREE.Vector3().crossVectors(yA, zA);
    const Mb = new THREE.Matrix4().makeBasis(xA, yA, zA).setPosition(pB); Mb.premultiply(SURF.bindMatrix); const L = new THREE.Matrix4().copy(BI).multiply(Mb);
    const tex = new THREE.CanvasTexture(badgeCanvas(kind, kit)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * aspect), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    m.matrixAutoUpdate = false; m.matrix.copy(L); m.renderOrder = 12; m.frustumCulled = false; m.userData.kind = kind; m.visible = !(kind === 'flag' && kit.flag === 'none'); BN.Spine2.add(m); out.push(m); };
  place('flag', 0.075, hS2 + 0.06, 1, 0.085, 300 / 256); place('club', -0.075, hS2 + 0.06, 1, 0.07, 300 / 256); place('num', 0, hS2 + 0.02, -1, 0.19, 1);
  return out;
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
    loader.load(MODEL_URL, (gl) => {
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
    }, undefined, () => { if (!dead) { dead = true; cancelAnimationFrame(raf); setFailed(true); } });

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
