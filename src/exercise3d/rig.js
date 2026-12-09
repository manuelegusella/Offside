// src/exercise3d/rig.js
// Strumenti di posa del manichino (presi dal kit dei video): punta un osso verso una direzione, ruota un osso
// sul suo asse, cinematica inversa a due ossa (anca-ginocchio-caviglia, spalla-gomito-polso).
// Direzioni "del modello": X = sinistra del giocatore, Y = su, Z = avanti.
import * as THREE from 'three';

export const DEG = Math.PI / 180;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const sm = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
export const sine = (u) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(u));
export const seg = (t, a, b) => clamp((t - a) / (b - a));   // avanzamento di t dentro [a, b]
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// posa di riposo: primo fotogramma dell'animazione "idle", da ripristinare prima di ogni posa
export function captureRest(root, clip, B) {
  const mixer = new THREE.AnimationMixer(root); if (clip) { mixer.clipAction(clip).play(); mixer.setTime(0); }
  const rest = Object.values(B).map((b) => [b, b.position.clone(), b.quaternion.clone(), b.scale.clone()]);
  mixer.stopAllAction(); mixer.uncacheRoot(root);
  return () => { for (const [b, p, q, s] of rest) { b.position.copy(p); b.quaternion.copy(q); b.scale.copy(s); } };
}

export function makeRig(BN, HOLD) {
  const _a = v3(), _b = v3(), _c = v3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _hq = new THREE.Quaternion();
  const upd = () => HOLD.updateMatrixWorld(true);
  const wp = (b, out = v3()) => b.getWorldPosition(out);
  const P = (n) => { upd(); return wp(BN[n]); };   // posizione nel mondo di un osso
  // ruota l'osso perché (figlio - osso) punti lungo dir (coordinate del mondo)
  function aim(bn, child, dir) {
    const b = BN[bn], c = BN[child]; upd();
    const cur = _c.subVectors(wp(c, _b), wp(b, _a)).normalize(); _q.setFromUnitVectors(cur, dir.clone().normalize());
    b.getWorldQuaternion(_q2); _q.multiply(_q2); b.parent.getWorldQuaternion(_q3); b.quaternion.copy(_q3.invert().multiply(_q)); b.updateMatrixWorld(true);
  }
  function twist(bn, axisWorld, deg) {
    const b = BN[bn]; upd(); _q.setFromAxisAngle(axisWorld.clone().normalize(), deg * DEG); b.getWorldQuaternion(_q2); _q.multiply(_q2);
    b.parent.getWorldQuaternion(_q3); b.quaternion.copy(_q3.invert().multiply(_q)); b.updateMatrixWorld(true);
  }
  const LV = (x, y, z) => v3(x, y, z).applyQuaternion(HOLD.getWorldQuaternion(_hq)).normalize();
  const LP = (x, y, z) => v3(x, y, z).applyQuaternion(HOLD.getWorldQuaternion(_hq));
  // due ossa (b1 -> b2 -> b3): b3 sul bersaglio, il "gomito" verso pole
  function ik2(b1, b2, b3, target, pole) {
    upd(); const A = wp(BN[b1]), Bp = wp(BN[b2]), Cp = wp(BN[b3]); const l1 = A.distanceTo(Bp), l2 = Bp.distanceTo(Cp);
    const d = Math.max(0.05, Math.min(target.distanceTo(A), l1 + l2 - 1e-3)), dir = target.clone().sub(A).normalize();
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), pl = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    const E = A.clone().addScaledVector(dir, x).addScaledVector(pl, h), T2 = A.clone().addScaledVector(dir, d);
    aim(b1, b2, E.clone().sub(A)); aim(b2, b3, T2.clone().sub(E));
  }
  const spineTo = (d, head = d) => { aim('Hips', 'Spine', d); aim('Spine', 'Spine1', d); aim('Spine1', 'Spine2', d); aim('Spine2', 'Neck', d); aim('Neck', 'Head', head); };
  const lowestY = (names) => { upd(); let m = 1e9; for (const n of names) m = Math.min(m, wp(BN[n]).y); return m; };
  // palmo verso palmDir con le dita verso fingerDir: ruota l'avambraccio sul suo asse, poi orienta la mano
  function palm(side, palmDir, fingerDir, k = 1) {
    if (k <= 0.001) return; const S = side; upd();
    const fa = wp(BN[S + 'ForeArm']), hd = wp(BN[S + 'Hand']), ax = hd.clone().sub(fa).normalize();
    const across = wp(BN[S + 'HandIndex1']).sub(wp(BN[S + 'HandPinky1']));   // dal mignolo all'indice
    const want = (S === 'Left' ? palmDir.clone().cross(fingerDir) : fingerDir.clone().cross(palmDir));
    const pa = across.addScaledVector(ax, -across.dot(ax)).normalize(), pw = want.addScaledVector(ax, -want.dot(ax)).normalize();
    let ang = Math.acos(clamp(pa.dot(pw), -1, 1)) / DEG; if (pa.clone().cross(pw).dot(ax) < 0) ang = -ang;
    twist(S + 'ForeArm', ax, ang * k);
    const cur = wp(BN[S + 'HandMiddle1']).sub(wp(BN[S + 'Hand'])).normalize();
    aim(S + 'Hand', S + 'HandMiddle1', cur.lerp(fingerDir.clone().normalize(), k));
  }
  // corpo intero: testa (asse Y del modello) verso up, petto (asse Z) verso fwd
  function orient(up, fwd) {
    const y = up.clone().normalize(), z = fwd.clone().addScaledVector(y, -fwd.dot(y)).normalize(), x = new THREE.Vector3().crossVectors(y, z);
    HOLD.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); upd();
  }
  const place = (bn, pos) => { HOLD.position.add(pos.clone().sub(P(bn))); upd(); };   // sposta tutto il corpo: quell'osso in pos
  // dita: angoli di piega per falange (0 = distese)
  const CURL = { flat: [0, 0, 0], relax: [14, 22, 16], grip: [45, 65, 45], fist: [85, 100, 70] };
  function fingers(side, mode = 'relax') {
    const c = CURL[mode] || CURL.relax; upd();
    const H = wp(BN[side + 'Hand']), dir0 = wp(BN[side + 'HandMiddle1']).sub(H).normalize(), across = wp(BN[side + 'HandIndex1']).sub(wp(BN[side + 'HandPinky1'])).normalize();
    const N = side === 'Right' ? across.clone().cross(dir0) : dir0.clone().cross(across), axis = dir0.clone().cross(N).normalize();
    for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) { let a = 0; for (let j = 1; j <= 3; j++) { a += c[j - 1]; aim(`${side}Hand${f}${j}`, `${side}Hand${f}${j + 1}`, dir0.clone().applyAxisAngle(axis, a * DEG)); } }
    if (mode === 'fist' || mode === 'grip') { const t = mode === 'fist' ? 40 : 20; aim(side + 'HandThumb2', side + 'HandThumb3', wp(BN[side + 'HandThumb3']).sub(wp(BN[side + 'HandThumb2'])).normalize().applyAxisAngle(axis, t * DEG)); }
  }
  // fotografia della posa e passaggio morbido fra due pose (rotazioni delle articolazioni interpolate)
  const bones = Object.values(BN);
  const snap = () => ({ q: bones.map((b) => b.quaternion.clone()), p: bones.map((b) => b.position.clone()), hq: HOLD.quaternion.clone(), hp: HOLD.position.clone() });
  function blend(A, B, k) {
    bones.forEach((b, i) => { b.quaternion.slerpQuaternions(A.q[i], B.q[i], k); b.position.lerpVectors(A.p[i], B.p[i], k); });
    HOLD.quaternion.slerpQuaternions(A.hq, B.hq, k); HOLD.position.lerpVectors(A.hp, B.hp, k); upd();
  }
  const rig = { HOLD, BN, upd, wp, P, aim, twist, LV, LP, ik2, spineTo, lowestY, palm, orient, place, fingers, snap, blend, v3 };
  // posa A, posa B e una via di mezzo (k 0..1); restore() arriva dal componente
  rig.mix = (fa, fb, k) => {
    if (k <= 0.001) { fa(); return; } if (k >= 0.999) { fb(); return; }
    fa(); const A = snap(); rig.restore(); fb(); const B = snap(); blend(A, B, k);
  };
  return rig;
}
