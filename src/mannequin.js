// src/mannequin.js
// Il manichino dei video di Offside, condiviso da Scudo 3D e dimostrazioni degli esercizi:
// fisico da uomo (masculinize), maglia con bandiera, stemma e numero (addKit), lettura degli attributi compressi.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';   // il modello è compresso (EXT_meshopt_compression)
import { prefetchShieldModel } from './shieldModel.js';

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
export function badgeCanvas(kind, kit) {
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
export const GET = ['getX', 'getY', 'getZ', 'getW'];
export const comp = (a, i, k) => a[GET[k]](i);
export function toFloat(geo, name) { const a = geo.attributes[name]; if (!a || (a.isBufferAttribute && a.array instanceof Float32Array && !a.normalized)) return;
  const n = a.count, s = a.itemSize, f = new Float32Array(n * s); for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) f[i * s + k] = comp(a, i, k);
  geo.setAttribute(name, new THREE.BufferAttribute(f, s)); }
export function masculinize(SURF, JOINTS, BN) {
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
export function addKit(SURF, BN, frame, kit) {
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

// legge il modello dalla cache condivisa (scaricato una volta sola) e lo analizza da capo a ogni apertura
export function loadMannequin() {
  return prefetchShieldModel().then((ab) => new Promise((res, rej) => {
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    loader.parse(ab.slice(0), '', (gl) => {
      const B = {}; let SURF = null, JOINTS = null;
      gl.scene.traverse((o) => { if (o.isBone) B[o.name.replace(/^mixamorig:?/, '')] = o;
        if (o.isMesh) { o.frustumCulled = false; if (o.name === 'Beta_Surface') SURF = o; if (o.name === 'Beta_Joints') JOINTS = o; } });
      res({ gl, root: gl.scene, B, SURF, JOINTS });
    }, rej);
  }));
}
