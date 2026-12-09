// src/exercise3d/upper.js
// Spalla e braccio: rotazione esterna e interna con elastico, isometrie in rotazione, sollevamenti laterali, scapole,
// pendolo di Codman, push-up plus al muro, flessioni sulle nocche, curl del bicipite (eccentrico e isometrico), allungamento della capsula posteriore.
import { DEG, lerp, sm, v3 } from './rig.js';
import { kf, prone, measure } from './anim.js';
import { stInit, plant, side, armsRelaxed } from './standing.js';

const REINOLD = 'Reinold et al., JOSPT 2004';

// in piedi, piedi alla larghezza delle anche, ginocchia morbide
function standBase(r, ctx, lean = 0, dx = 0, dz = 0) {
  const st = stInit(r, ctx); r.HOLD.position.set(dx, st.base - 0.015, dz); r.spineTo(r.LV(0, Math.cos(lean), Math.sin(lean)));
  for (const S of ['Left', 'Right']) { const o = side(S); plant(r, ctx, S, { x: 0.12 * o, z: st.z0, dir: v3(0.06 * o, 0, 1), pole: v3(0.05 * o, 0, 1) }); }
  return st;
}
// braccio destro: gomito al fianco piegato a 90°, avambraccio ruotato di phi (gradi, + verso l'esterno)
function elbowAtSide(r, phi) {
  const a = phi * DEG, f = r.LV(-Math.sin(a), 0, Math.cos(a)), m = r.LV(Math.cos(a), 0, Math.sin(a));
  r.aim('RightArm', 'RightForeArm', r.LV(-0.07, -1, 0.06)); r.aim('RightForeArm', 'RightHand', f); r.palm('Right', m, f); r.fingers('Right', 'grip');
}
const makeRot = (dir) => ({   // dir: 'ext' | 'int' | 'extint'
  id: dir === 'int' ? 'ir_band' : dir === 'extint' ? 'er_ir_band' : 'er_band', dur: 4.8,
  title: { it: dir === 'int' ? 'Rotazione interna con elastico' : 'Rotazione esterna con elastico', en: dir === 'int' ? 'Banded internal rotation' : 'Banded external rotation' },
  phases: [
    { a: 0, b: 0.6, it: 'Gomito piegato a 90°, fermo contro il fianco', en: 'Elbow bent at 90°, tucked against your side' },
    { a: 0.6, b: 1.8, it: dir === 'int' ? 'Ruota l\'avambraccio verso la pancia' : 'Ruota l\'avambraccio verso l\'esterno', en: dir === 'int' ? 'Rotate your forearm in toward your stomach' : 'Rotate your forearm outward' },
    { a: 1.8, b: 2.3, it: 'Il gomito resta bloccato', en: 'Keep your elbow locked in place' },
    { a: 2.3, b: 3.8, it: 'Torna piano', en: 'Come back slowly' },
    { a: 3.8, b: 4.8, it: dir === 'extint' ? 'Poi verso l\'interno, con l\'elastico dall\'altro lato' : 'Poi cambia braccio', en: dir === 'extint' ? 'Then inward, with the band on the other side' : 'Then switch arms' },
  ],
  muscles: { a: ['cuff_R'], b: ['delt_R'] },
  label: { it: 'Cuffia dei rotatori', en: 'Rotator cuff' },
  effort(t) { return [0.25 + 0.7 * kf(t, [[0.6, 0], [1.8, 1], [2.3, 1], [3.8, 0]]), 0.15]; },
  props: ['band', 'post'], cam: { yaw: dir === 'int' ? -20 : 18, pitch: 16, target: [-0.05, 1.12, 0.1], fov: 30 }, fit: [1.15, 1.15],
  source: REINOLD,
  pose(r, t, ctx) {
    standBase(r, ctx); const k = kf(t, [[0.6, 0], [1.8, 1], [2.3, 1], [3.8, 0]]), phi = dir === 'int' ? lerp(40, -45, k) : lerp(-5, 60, k);
    elbowAtSide(r, phi); armsRelaxed(r, 0.12, 0.04); elbowAtSide(r, phi);
    const hand = r.P('RightHand'), anchor = dir === 'int' ? v3(-0.75, hand.y, 0.32) : v3(0.62, hand.y, 0.38);
    ctx.props.band.set([hand.clone().add(r.LP(0, 0, 0.03)), hand.clone().lerp(anchor, 0.5), anchor], 0.008); ctx.props.post.set(anchor.x, anchor.z, anchor.y + 0.05);
  },
});
// isometria: avambraccio fermo che spinge contro uno stipite, prima verso l'esterno poi verso l'interno
const isoRotation = {
  id: 'iso_rotation', dur: 6.0,
  title: { it: 'Isometria in rotazione', en: 'Isometric rotation holds' },
  phases: [
    { a: 0, b: 0.6, it: 'Gomito a 90°, avambraccio contro uno stipite', en: 'Elbow at 90°, forearm against a door frame' },
    { a: 0.6, b: 3.0, it: 'Spingi verso l\'esterno, senza muoverti', en: 'Push outward, without moving' },
    { a: 3.0, b: 5.4, it: 'Ora spingi verso l\'interno', en: 'Now push inward' },
    { a: 5.4, b: 6.0, it: 'Rilascia piano', en: 'Release slowly' },
  ],
  muscles: { a: ['cuff_R'], b: ['delt_R'] },
  label: { it: 'Cuffia dei rotatori', en: 'Rotator cuff' },
  effort(t) { const k = kf(t, [[0.6, 0], [1.2, 1], [2.6, 1], [3.0, 0.2], [3.5, 1], [5.0, 1], [5.6, 0]]); return [0.2 + 0.75 * k, 0.15]; },
  props: ['post', 'arrow'], cam: { yaw: 22, pitch: 18, target: [-0.05, 1.12, 0.1], fov: 30 }, fit: [1.15, 1.15],
  source: REINOLD,
  pose(r, t, ctx) {
    standBase(r, ctx); elbowAtSide(r, 0); armsRelaxed(r, 0.12, 0.04); elbowAtSide(r, 0);
    const hand = r.P('RightHand'), outPh = t < 3.0, k = kf(t, [[0.6, 0], [1.0, 1], [2.7, 1], [3.0, 0], [3.3, 1], [5.1, 1], [5.5, 0]]);
    ctx.props.post.set(hand.x + (outPh ? -0.075 : 0.075), hand.z, 2.0);
    ctx.props.arrow.set(hand.clone().add(v3(outPh ? -0.13 : 0.13, 0.1, 0)), v3(outPh ? -1 : 1, 0, 0), k * (0.75 + 0.25 * Math.sin(t * 9)));
  },
};
const lateralRaise = {
  id: 'lateral_raise', dur: 4.8,
  title: { it: 'Sollevamento laterale', en: 'Lateral raise' },
  phases: [
    { a: 0, b: 0.6, it: 'Braccio lungo il fianco', en: 'Arm by your side' },
    { a: 0.6, b: 2.0, it: 'Solleva di lato fino appena sotto la spalla', en: 'Raise it sideways to just below shoulder height' },
    { a: 2.0, b: 2.4, it: 'Non oltre l\'altezza della spalla', en: 'Not above shoulder height' },
    { a: 2.4, b: 4.2, it: 'Scendi controllando', en: 'Lower under control' },
    { a: 4.2, b: 4.8, it: 'Poi cambia braccio', en: 'Then switch arms' },
  ],
  muscles: { a: ['delt_R'], b: ['cuff_R'] },
  label: { it: 'Deltoide', en: 'Deltoid' },
  effort(t) { const k = kf(t, [[0.6, 0], [2.0, 1], [2.4, 1], [4.2, 0]]); return [0.2 + 0.75 * k, 0.1 + 0.4 * k]; },
  props: [], cam: { yaw: 12, pitch: 10, target: [-0.1, 1.15, 0], fov: 30 }, fit: [1.3, 1.25],
  pose(r, t, ctx) {
    standBase(r, ctx); armsRelaxed(r, 0.12, 0.04);
    const th = lerp(6, 78, kf(t, [[0.6, 0], [2.0, 1], [2.4, 1], [4.2, 0]])) * DEG, a = r.LV(-Math.sin(th), -Math.cos(th), 0.1), n = r.LV(Math.cos(th), -Math.sin(th), 0);
    r.aim('RightArm', 'RightForeArm', a); r.aim('RightForeArm', 'RightHand', a.clone().add(r.LV(0, 0.04, 0.06))); r.palm('Right', n, a); r.fingers('Right', 'relax');
  },
};
// scapole: gomiti piegati al fianco, si stringono le scapole (i gomiti vanno un po' indietro)
const scapSqueeze = {
  id: 'scap_squeeze', dur: 5.0,
  title: { it: 'Scapole strette', en: 'Shoulder blade squeeze' },
  phases: [
    { a: 0, b: 0.6, it: 'In piedi, spalle rilassate', en: 'Standing, shoulders relaxed' },
    { a: 0.6, b: 1.4, it: 'Stringi le scapole, come per tenere una matita', en: 'Squeeze your shoulder blades, as if holding a pencil' },
    { a: 1.4, b: 4.0, it: 'Tieni 5 secondi', en: 'Hold for 5 seconds' },
    { a: 4.0, b: 5.0, it: 'Rilascia', en: 'Release' },
  ],
  muscles: { a: ['scap_L', 'scap_R'], b: [] },
  label: { it: 'Muscoli tra le scapole', en: 'Muscles between the shoulder blades' },
  effort(t) { return [0.15 + 0.8 * kf(t, [[0.6, 0], [1.4, 1], [4.0, 1], [4.7, 0]]), 0]; },
  props: [], cam: { yaw: 152, pitch: 14, target: [0, 1.18, 0], fov: 30 }, fit: [1.0, 1.05],
  pose(r, t, ctx) {
    standBase(r, ctx); const k = kf(t, [[0.6, 0], [1.4, 1], [4.0, 1], [4.7, 0]]);
    for (const S of ['Left', 'Right']) { const o = side(S), d0 = r.P(S + 'Arm').sub(r.P(S + 'Shoulder')).normalize();
      r.aim(S + 'Shoulder', S + 'Arm', d0.add(r.LV(0, -0.04 * k, -0.42 * k)));
      r.aim(S + 'Arm', S + 'ForeArm', r.LV(0.1 * o, -1, -0.18 * k + 0.02)); r.aim(S + 'ForeArm', S + 'Hand', r.LV(0.18 * o + 0.12 * o * k, 0.02, 1)); r.palm(S, r.LV(-o, 0, 0), r.LV(0.15 * o, 0, 1)); r.fingers(S, 'relax'); }
  },
};
// pendolo di Codman: busto in avanti, una mano sul tavolo, braccio rilassato che disegna piccoli cerchi
const pendulum = {
  id: 'pendulum', dur: 6.0,
  title: { it: 'Pendolo di Codman', en: 'Codman pendulum' },
  phases: [
    { a: 0, b: 0.8, it: 'Piegati in avanti, una mano sul tavolo', en: 'Lean forward, one hand on a table' },
    { a: 0.8, b: 4.6, it: 'Braccio rilassato: piccoli cerchi', en: 'Relaxed arm: small circles' },
    { a: 4.6, b: 6.0, it: 'Lascia lavorare il peso del braccio', en: 'Let the weight of your arm do the work' },
  ],
  muscles: { a: ['delt_R'], b: [] }, tone: 'stretch',
  label: { it: 'Spalla rilassata', en: 'Relaxed shoulder' },
  effort() { return [0.25, 0]; },
  props: ['table'], cam: { yaw: -42, pitch: 14, target: [0.05, 0.85, 0.25], fov: 30 }, fit: [1.5, 1.6],
  pose(r, t, ctx) {
    const st = stInit(r, ctx), lean = 62 * DEG;
    r.HOLD.position.set(0, st.base - 0.07, -0.16); r.spineTo(r.LV(0, Math.cos(lean), Math.sin(lean)), r.LV(0, Math.cos(lean * 1.15), Math.sin(lean * 1.15)));
    plant(r, ctx, 'Left', { x: 0.12, z: st.z0 + 0.12, dir: v3(0.05, 0, 1), pole: v3(0.05, 0, 1) }); plant(r, ctx, 'Right', { x: -0.13, z: st.z0 - 0.2, dir: v3(-0.08, 0, 1), pole: v3(-0.05, 0, 1) });
    r.ik2('LeftArm', 'LeftForeArm', 'LeftHand', v3(0.3, 0.785, 0.62), r.LV(0.6, -0.3, -0.6)); r.palm('Left', v3(0, -1, 0), v3(0.1, 0, 1)); r.fingers('Left', 'flat');
    const a = (t - 0.8) * 2.4, amp = kf(t, [[0.8, 0], [1.6, 1], [5.4, 1], [6.0, 0]]) * 0.2, d = v3(Math.cos(a) * amp, -1, Math.sin(a) * amp);
    r.aim('RightArm', 'RightForeArm', d); r.aim('RightForeArm', 'RightHand', d.clone().add(v3(0, 0, 0.05))); r.fingers('Right', 'relax');
    ctx.props.table.set(0.35, 0.82);
  },
};
// push-up plus al muro: piccola flessione, poi in alto si spingono avanti le scapole
const wallPushupPlus = {
  id: 'wall_pushup_plus', dur: 5.0,
  title: { it: 'Push-up plus al muro', en: 'Wall push-up plus' },
  phases: [
    { a: 0, b: 0.6, it: 'Mani al muro all\'altezza delle spalle', en: 'Hands on the wall at shoulder height' },
    { a: 0.6, b: 1.8, it: 'Piccola flessione verso il muro', en: 'A small push-up toward the wall' },
    { a: 1.8, b: 2.8, it: 'Torna su', en: 'Push back up' },
    { a: 2.8, b: 3.9, it: 'E spingi ancora: le scapole si allontanano', en: 'Then push further: shoulder blades spread apart' },
    { a: 3.9, b: 5.0, it: 'Rilascia e ripeti', en: 'Release and repeat' },
  ],
  muscles: { a: ['serr_L', 'serr_R'], b: ['pec_L', 'pec_R'] },
  label: { it: 'Dentato anteriore', en: 'Serratus anterior' },
  effort(t) { return [0.2 + 0.75 * kf(t, [[2.8, 0], [3.5, 1], [3.9, 1], [4.4, 0]]) + 0.3 * kf(t, [[0.6, 0], [1.8, 1], [2.8, 0]]), 0.15 + 0.5 * kf(t, [[0.6, 0], [1.8, 1], [2.8, 0]])]; },
  props: ['wall'], cam: { yaw: -72, pitch: 10, target: [0, 1.0, 0.25], fov: 30 }, fit: [1.4, 1.95],
  pose(r, t, ctx) {
    const st = stInit(r, ctx), L = ctx.L, bend = kf(t, [[0.6, 0], [1.8, 1], [2.8, 0]]), plus = kf(t, [[2.8, 0], [3.5, 1], [3.9, 1], [4.4, 0]]);
    const zW = 0.78, a = (12 + 9 * bend) * DEG, legL = L.thigh + L.shin + st.ankY;
    r.HOLD.position.set(0, 0, 0); const hj = r.P('LeftUpLeg'), hp = r.P('Hips');
    const H = v3(0, st.ankY + (legL - st.ankY) * Math.cos(a) + (hp.y - hj.y), st.z0 + (legL - st.ankY) * Math.sin(a)); r.place('Hips', H);
    r.spineTo(r.LV(0, Math.cos(a), Math.sin(a)));
    for (const S of ['Left', 'Right']) { const o = side(S); plant(r, ctx, S, { x: 0.12 * o, z: st.z0, dir: v3(0.05 * o, 0, 1), pole: v3(0.05 * o, 0, 1) }); }
    for (const S of ['Left', 'Right']) { const o = side(S), d0 = r.P(S + 'Arm').sub(r.P(S + 'Shoulder')).normalize(); r.aim(S + 'Shoulder', S + 'Arm', d0.add(r.LV(0, 0, 0.35 * plus)));
      r.ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', v3(0.2 * o, 1.36, zW - 0.04), r.LV(0.55 * o, -1, -0.2)); r.palm(S, v3(0, 0, 1), v3(0, 1, 0)); r.fingers(S, 'flat'); }
    ctx.props.wall.set(0, zW + 0.04);
  },
};
// flessioni sulle nocche: pugni a terra, polsi dritti, corpo dritto
const pushupKnuckles = {
  id: 'pushup_knuckles', dur: 4.6,
  title: { it: 'Flessioni sulle nocche', en: 'Knuckle push-ups' },
  phases: [
    { a: 0, b: 0.6, it: 'Pugni a terra, polsi dritti', en: 'Fists on the floor, wrists straight' },
    { a: 0.6, b: 2.0, it: 'Scendi con il corpo dritto', en: 'Lower with your body straight' },
    { a: 2.0, b: 3.4, it: 'Spingi e torna su', en: 'Push back up' },
    { a: 3.4, b: 4.6, it: 'Se fa male al polso, appoggiati su una superficie morbida', en: 'If your wrist hurts, use a soft surface' },
  ],
  muscles: { a: ['pec_L', 'pec_R'], b: ['delt_L', 'delt_R'] },
  label: { it: 'Pettorali e spalle', en: 'Chest and shoulders' },
  effort(t) { const d = kf(t, [[0.6, 0], [2.0, 1], [3.4, 0]]); return [0.3 + 0.65 * d, 0.2 + 0.5 * d]; },
  props: ['mat'], cam: { yaw: 24, pitch: 13, target: [0.0, 0.3, 0], fov: 30 }, fit: [1.95, 0.8],
  pose(r, t, ctx) {
    measure(r, ctx); const d = kf(t, [[0.6, 0], [2.0, 1], [3.4, 0]]), a = lerp(18, 6, d) * DEG;
    prone(r, a); const head = v3(-Math.cos(a), Math.sin(a), 0); r.spineTo(head);
    for (const S of ['Left', 'Right']) { const o = side(S); r.aim(S + 'UpLeg', S + 'Leg', head.clone().negate().add(v3(0, 0, 0.03 * o))); r.aim(S + 'Leg', S + 'Foot', head.clone().negate()); r.aim(S + 'Foot', S + 'ToeBase', v3(-0.25, -1, 0)); }
    const toes = Math.min(r.P('LeftToeBase').y, r.P('RightToeBase').y); r.place('Hips', r.P('Hips').add(v3(0.5 - r.P('LeftToeBase').x + 0.0, 0.03 - toes, 0)));
    for (const S of ['Left', 'Right']) { const o = side(S), sh = r.P(S + 'Arm'); if (!ctx.hands) ctx.hands = {}; if (!ctx.hands[S] || d < 0.001) ctx.hands[S] = v3(sh.x, 0.075, sh.z * 1.25);
      r.ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', ctx.hands[S], v3(0.5, 0.4, 0.8 * o)); r.aim(S + 'Hand', S + 'HandMiddle1', v3(-0.25, -1, 0)); r.fingers(S, 'fist'); }
    ctx.props.mat.set(-0.05, 0, 2.1, Math.PI / 2, 0.9);
  },
};
// curl del bicipite: su normale, giù in 3-4 secondi
const bicepsCurl = {
  id: 'biceps_curl', dur: 5.4,
  title: { it: 'Curl del bicipite, discesa lenta', en: 'Biceps curl, slow lowering' },
  phases: [
    { a: 0, b: 0.5, it: 'Gomito fermo al fianco', en: 'Elbow still at your side' },
    { a: 0.5, b: 1.3, it: 'Solleva il peso normalmente', en: 'Lift the weight normally' },
    { a: 1.3, b: 4.8, it: 'Scendi in 3-4 secondi, controllando', en: 'Lower over 3-4 seconds, under control' },
    { a: 4.8, b: 5.4, it: 'E ripeti', en: 'And repeat' },
  ],
  muscles: { a: ['bic_R'], b: ['farm_R'] },
  label: { it: 'Bicipite', en: 'Biceps' },
  effort(t) { const k = kf(t, [[0.5, 0], [1.3, 1], [4.8, 0]]); return [0.3 + 0.65 * k, 0.15 + 0.3 * k]; },
  props: ['dumbbell'], cam: { yaw: -30, pitch: 10, target: [-0.05, 1.08, 0.08], fov: 30 }, fit: [1.2, 1.25],
  pose(r, t, ctx) {
    standBase(r, ctx); armsRelaxed(r, 0.12, 0.04);
    const e = lerp(8, 138, kf(t, [[0.5, 0], [1.3, 1], [4.8, 0]])) * DEG, f = r.LV(-0.06, -Math.cos(e), Math.sin(e));
    r.aim('RightArm', 'RightForeArm', r.LV(-0.08, -1, 0.04)); r.aim('RightForeArm', 'RightHand', f); r.palm('Right', r.LV(0, Math.sin(e), Math.cos(e)).negate().multiplyScalar(-1), f); r.fingers('Right', 'grip');
    const h = r.P('RightHand'), m = r.P('RightHandMiddle1'); ctx.props.dumbbell.set(h.lerp(m, 0.9), r.P('RightHandIndex1').sub(r.P('RightHandPinky1')));
  },
};
// isometria del bicipite: gomito a 90°, palmo sotto il bordo del tavolo che spinge in su
const bicepsIso = {
  id: 'biceps_iso', dur: 5.0,
  title: { it: 'Isometria del bicipite', en: 'Isometric biceps hold' },
  phases: [
    { a: 0, b: 0.6, it: 'Gomito piegato a circa 90°, palmo sotto il bordo', en: 'Elbow bent at about 90°, palm under the edge' },
    { a: 0.6, b: 4.2, it: 'Spingi in su contro la resistenza e tieni', en: 'Push up against the resistance and hold' },
    { a: 4.2, b: 5.0, it: 'Rilascia piano', en: 'Release slowly' },
  ],
  muscles: { a: ['bic_R'], b: ['farm_R'] },
  label: { it: 'Bicipite', en: 'Biceps' },
  effort(t) { const k = kf(t, [[0.6, 0], [1.2, 1], [4.0, 1], [4.6, 0]]); return [0.2 + 0.75 * k, 0.1 + 0.3 * k]; },
  props: ['table', 'arrow'], cam: { yaw: -40, pitch: 14, target: [-0.05, 0.95, 0.2], fov: 30 }, fit: [1.3, 1.3],
  pose(r, t, ctx) {
    standBase(r, ctx); armsRelaxed(r, 0.12, 0.04);
    const f = r.LV(-0.04, 0.02, 1); r.aim('RightArm', 'RightForeArm', r.LV(-0.08, -1, 0.05)); r.aim('RightForeArm', 'RightHand', f); r.palm('Right', r.LV(0, 1, 0), f); r.fingers('Right', 'flat');
    const h = r.P('RightHand'), k = kf(t, [[0.6, 0], [1.0, 1], [4.1, 1], [4.5, 0]]);
    ctx.props.table.set(h.x + 0.02, h.z + 0.36, 0); r.HOLD.position.y += 0; ctx.props.arrow.set(h.clone().add(v3(0, -0.2, 0.05)), v3(0, 1, 0), k * (0.75 + 0.25 * Math.sin(t * 9)));
  },
};
// allungamento della capsula posteriore: braccio di traverso davanti al petto, l'altra mano aiuta
const crossBody = {
  id: 'cross_body_stretch', dur: 5.0,
  title: { it: 'Allungamento dietro la spalla', en: 'Cross-body shoulder stretch' },
  phases: [
    { a: 0, b: 0.8, it: 'Porta il braccio di traverso davanti al petto', en: 'Bring your arm across your chest' },
    { a: 0.8, b: 4.0, it: 'L\'altra mano aiuta: leggero allungamento dietro la spalla', en: 'Your other hand helps: a gentle stretch behind the shoulder' },
    { a: 4.0, b: 5.0, it: 'Senza forzare', en: 'Don\'t force it' },
  ],
  muscles: { a: ['cuff_R', 'delt_R'], b: [] }, tone: 'stretch',
  label: { it: 'Si allunga: dietro la spalla', en: 'Stretching: back of the shoulder' },
  effort(t) { return [0.2 + 0.7 * kf(t, [[0.4, 0], [1.4, 1], [4.0, 1], [4.8, 0]]), 0]; },
  props: [], cam: { yaw: 35, pitch: 12, target: [0, 1.15, 0.05], fov: 30 }, fit: [1.15, 1.1],
  pose(r, t, ctx) {
    const k = kf(t, [[0.0, 0], [0.8, 1], [4.2, 1], [5.0, 0]]);
    r.mix(() => { standBase(r, ctx); armsRelaxed(r, 0.12, 0.04); }, () => {
      standBase(r, ctx); armsRelaxed(r, 0.12, 0.04);
      const d = r.LV(0.93, 0.0, 0.36).normalize(); r.aim('RightArm', 'RightForeArm', d); r.aim('RightForeArm', 'RightHand', d); r.fingers('Right', 'relax');   // braccio orizzontale di traverso
      const el = r.P('RightForeArm'); r.ik2('LeftArm', 'LeftForeArm', 'LeftHand', el.add(r.LP(-0.02, 0.0, 0.06)), r.LV(0.6, -1, 0)); r.fingers('Left', 'grip');
    }, k);
  },
};

export const UPPER = { er_band: makeRot('ext'), ir_band: makeRot('int'), er_ir_band: makeRot('extint'), iso_rotation: isoRotation, lateral_raise: lateralRaise, scap_squeeze: scapSqueeze,
  pendulum, wall_pushup_plus: wallPushupPlus, pushup_knuckles: pushupKnuckles, biceps_curl: bicepsCurl, biceps_iso: bicepsIso, cross_body_stretch: crossBody };
