// src/exercise3d/regions.js
// Zone dei muscoli dipinte sulla pelle del manichino (calcolate una volta, nella posa di legame, dopo masculinize):
// ogni vertice riceve un peso 0..1 per i muscoli che lavorano.
import * as THREE from 'three';
import { comp } from '../mannequin.js';

const sm = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const win = (x, a, b, s) => sm((x - a + s) / s) * sm((b + s - x) / s);   // 1 dentro [a, b], sfuma fuori

export function makeRegions(SURF, frame) {
  const g = SURF.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, sk = SURF.skeleton;
  const names = sk.bones.map((b) => b.name.replace(/^mixamorig:?/, ''));
  const n = pos.count, V = [], DOM = new Array(n), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(SURF.bindMatrix); V.push(v.clone());
    let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = comp(sw, i, k); if (w > bw) { bw = w; best = comp(si, i, k); } } DOM[i] = names[best] || ''; }
  const { SP, Lx, Up, Fw, P } = frame;
  // settore di un segmento A -> B: t lungo l'asse, peso per la direzione radiale rispetto a dir
  const limb = (p, A, B, t0, t1, ts, dir, c0, cs, rmax) => {
    const ab = B.clone().sub(A), L = ab.length(); ab.divideScalar(L); const t = p.clone().sub(A).dot(ab) / L;
    const r = p.clone().sub(A).addScaledVector(ab, -t * L), d = r.length(); if (d > rmax || d < 1e-5) return 0;
    const dd = dir.clone().addScaledVector(ab, -dir.dot(ab)).normalize(), c = r.divideScalar(d).dot(dd);
    return win(t, t0, t1, ts) * sm((c - c0 + cs / 2) / cs);
  };
  const REG = {};
  for (const S of ['Left', 'Right']) {
    const s = S[0], out = S === 'Left' ? 1 : -1, hip = P(S + 'UpLeg'), knee = P(S + 'Leg'), ank = P(S + 'Foot');
    const thighBones = [S + 'UpLeg', 'Hips'], shinBones = [S + 'Leg'];
    REG['ham_' + s] = (p, bn) => (thighBones.includes(bn) ? limb(p, hip, knee, 0.1, 0.9, 0.08, Fw.clone().negate(), -0.05, 0.7, 0.16) : 0);
    REG['quad_' + s] = (p, bn) => (thighBones.includes(bn) || bn === S + 'Leg' ? limb(p, hip, knee, 0.1, 0.93, 0.08, Fw, -0.2, 0.7, 0.16) : 0);
    REG['add_' + s] = (p, bn) => (thighBones.includes(bn) ? limb(p, hip, knee, 0.0, 0.6, 0.12, Lx.clone().multiplyScalar(-out).addScaledVector(Fw, 0.25), 0.2, 0.6, 0.16) : 0);
    REG['calf_' + s] = (p, bn) => (shinBones.includes(bn) ? limb(p, knee, ank, 0.04, 0.55, 0.1, Fw.clone().negate(), -0.1, 0.7, 0.13) : 0);
    REG['glute_' + s] = (p, bn) => { if (!thighBones.includes(bn)) return 0; const d = p.clone().sub(hip), du = d.dot(Up), dl = d.dot(Lx) * out, df = -d.dot(Fw);
      if (df < 0) return 0; return Math.exp(-Math.pow((du - 0.03) / 0.1, 2) - Math.pow((dl - 0.0) / 0.11, 2)) * sm(df / 0.07); };
  }
  // altre zone: gluteo medio, addome, obliqui, lombari, flessori dell'anca, tibiale, spalla, cuffia, scapole, bicipite, avambraccio
  const H = (p) => p.clone().sub(SP).dot(Up), LAT = (p) => p.clone().sub(SP).dot(Lx), FWD = (p) => p.clone().sub(SP).dot(Fw);
  const hipY = H(P('LeftUpLeg')), chestY = H(P('Spine2')), trunk = ['Hips', 'Spine', 'Spine1', 'Spine2'];
  const band = (x, a, b, s) => win(x, a, b, s);
  REG.abs = (p, bn) => (trunk.includes(bn) ? band(H(p), hipY + 0.04, chestY - 0.02, 0.04) * band(LAT(p), -0.1, 0.1, 0.03) * sm((FWD(p) - 0.0) / 0.05) : 0);
  REG.erector = (p, bn) => (trunk.includes(bn) ? band(H(p), hipY + 0.02, chestY + 0.06, 0.05) * band(LAT(p), -0.075, 0.075, 0.03) * sm((-FWD(p) - 0.02) / 0.04) : 0);
  for (const S of ['Left', 'Right']) {
    const s = S[0], out = S === 'Left' ? 1 : -1, hip = P(S + 'UpLeg'), knee = P(S + 'Leg'), ank = P(S + 'Foot'), sh = P(S + 'Arm'), el = P(S + 'ForeArm'), wr = P(S + 'Hand');
    REG['gmed_' + s] = (p, bn) => { if (!(bn === 'Hips' || bn === S + 'UpLeg')) return 0; const d = p.clone().sub(hip), dl = d.dot(Lx) * out, du = d.dot(Up), df = d.dot(Fw);
      return sm((dl - 0.02) / 0.05) * Math.exp(-Math.pow((du - 0.07) / 0.08, 2) - Math.pow((df + 0.01) / 0.08, 2)); };
    REG['obl_' + s] = (p, bn) => (trunk.includes(bn) ? band(H(p), hipY + 0.06, chestY - 0.02, 0.05) * sm((LAT(p) * out - 0.07) / 0.04) * sm((FWD(p) + 0.03) / 0.06) : 0);
    REG['hipflex_' + s] = (p, bn) => (bn === S + 'UpLeg' || bn === 'Hips' ? limb(p, hip, knee, -0.05, 0.28, 0.08, Fw, 0.1, 0.6, 0.16) : 0);
    REG['tib_' + s] = (p, bn) => (bn === S + 'Leg' ? limb(p, knee, ank, 0.1, 0.75, 0.1, Fw.clone().addScaledVector(Lx, out * 0.5), 0.1, 0.6, 0.12) : 0);
    REG['delt_' + s] = (p, bn) => (bn === S + 'Arm' || bn === S + 'Shoulder' ? limb(p, sh.clone().addScaledVector(Lx, -out * 0.06), el, -0.05, 0.38, 0.1, Up, -0.5, 0.8, 0.14) : 0);
    REG['cuff_' + s] = (p, bn) => { if (!(bn === 'Spine2' || bn === S + 'Shoulder' || bn === S + 'Arm')) return 0; const d = p.clone().sub(sh), dl = -d.dot(Lx) * out, du = d.dot(Up);
      return sm((-FWD(p) - 0.03) / 0.04) * band(dl, 0.0, 0.14, 0.04) * band(du, -0.14, 0.02, 0.04); };
    REG['scap_' + s] = (p, bn) => (bn === 'Spine2' || bn === 'Spine1' || bn === S + 'Shoulder' ? sm((-FWD(p) - 0.04) / 0.04) * band(LAT(p) * out, 0.0, 0.12, 0.03) * band(H(p), chestY - 0.06, chestY + 0.16, 0.04) : 0);
    REG['itb_' + s] = (p, bn) => (bn === S + 'UpLeg' || bn === 'Hips' ? limb(p, hip, knee, 0.05, 0.95, 0.08, Lx.clone().multiplyScalar(out), 0.35, 0.5, 0.16) : 0);
    REG['pec_' + s] = (p, bn) => (bn === 'Spine2' || bn === S + 'Shoulder' ? sm((FWD(p) - 0.05) / 0.04) * band(LAT(p) * out, 0.03, 0.16, 0.03) * band(H(p), chestY - 0.04, chestY + 0.14, 0.04) : 0);
    REG['serr_' + s] = (p, bn) => (bn === 'Spine1' || bn === 'Spine2' ? sm((LAT(p) * out - 0.1) / 0.04) * band(H(p), chestY - 0.16, chestY + 0.04, 0.04) * sm((FWD(p) + 0.04) / 0.06) : 0);
    REG['bic_' + s] = (p, bn) => (bn === S + 'Arm' ? limb(p, sh, el, 0.2, 0.92, 0.08, Fw, 0.0, 0.7, 0.1) : 0);
    REG['farm_' + s] = (p, bn) => (bn === S + 'ForeArm' ? limb(p, el, wr, 0.1, 0.9, 0.1, Fw, -1.2, 0.5, 0.1) : 0);
  }
  // muscoli che lavorano: due gruppi (principale, secondario) in un attributo vec2
  function glow(a = [], b = []) {
    const out = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const p = V[i], bn = DOM[i]; let wa = 0, wb = 0;
      for (const k of a) if (REG[k]) wa = Math.max(wa, REG[k](p, bn));
      for (const k of b) if (REG[k]) wb = Math.max(wb, REG[k](p, bn));
      out[i * 2] = wa; out[i * 2 + 1] = wb * (1 - wa); }
    return out;
  }
  return { glow, count: n };
}
