// src/exercise3d/anim.js
// Aiuti comuni alle dimostrazioni: chiavi nel tempo, corpo sdraiato (supino, prono, sul fianco), misure del manichino.
import { lerp, sine, v3 } from './rig.js';

// valore nel tempo da chiavi [[t, v], ...]: fra una chiave e l'altra il passaggio è morbido
export function kf(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) { const [t1, v1] = keys[i], [t0, v0] = keys[i - 1]; if (t <= t1) return lerp(v0, v1, sine((t - t0) / Math.max(1e-6, t1 - t0))); }
  return keys[keys.length - 1][1];
}
// a terra il corpo sta lungo l'asse X, testa verso -X; la telecamera guarda da +Z
export const supine = (r) => r.orient(v3(-1, 0, 0), v3(0, 1, 0));      // pancia in su (fianco destro verso la telecamera)
export const prone = (r, a = 0) => r.orient(v3(-Math.cos(a), Math.sin(a), 0), v3(-Math.sin(a), -Math.cos(a), 0));   // pancia in giù, a = testa più alta
export const sideR = (r, a = 0) => r.orient(v3(-Math.cos(a), Math.sin(a), 0), v3(0, 0, 1));   // sul fianco destro, petto verso la telecamera
// lunghezze delle ossa (misurate una volta, nella posa di riposo)
export function measure(r, ctx) {
  if (ctx.L) return ctx.L; const d = (a, b) => r.P(a).distanceTo(r.P(b));
  ctx.L = { sp: d('Hips', 'Neck'), thigh: d('LeftUpLeg', 'LeftLeg'), shin: d('LeftLeg', 'LeftFoot'), arm: d('LeftArm', 'LeftForeArm'), farm: d('LeftForeArm', 'LeftHand'), hipW: d('LeftUpLeg', 'RightUpLeg'), shW: d('LeftArm', 'RightArm') };
  return ctx.L;
}
// braccia distese a terra lungo i fianchi (corpo supino), palmi giù
export function armsOnFloor(r) {
  for (const S of ['Left', 'Right']) { const o = S === 'Left' ? -1 : 1;
    r.aim(S + 'Arm', S + 'ForeArm', v3(0.95, -0.25, 0.2 * o)); r.aim(S + 'ForeArm', S + 'Hand', v3(1, -0.06, 0.06 * o));
    r.palm(S, v3(0, -1, 0), v3(1, 0, 0.05 * o)); r.fingers(S, 'flat'); }
}
