// src/exercise3d/mobility.js
// Allungamenti, mobilità e isometrie: polpaccio al muro, quadricipite, ischiocrurali, flessori dell'anca, adduttori (farfalla),
// ginocchio al petto, gluteo da seduto, tergicristallo, banda ileotibiale, bacino da supino, cat-camel, caviglia, anca in piedi,
// estensione dell'anca da prono, quadricipite con l'asciugamano, terminal knee extension, tibiale, isometrie da seduto.
// La tecnica è quella descritta nel "Come si fa" dell'app (in azzurro i muscoli che si allungano, in arancione quelli che lavorano).
import { DEG, lerp, sm, v3 } from './rig.js';
import { kf, supine, prone, measure } from './anim.js';
import { stInit, plant, side, handsOnHips, armsRelaxed } from './standing.js';

const ST = 'stretch';
// ------------------------------------------------------------------ posizioni di base
function standFeet(r, ctx, dx = 0, dz = 0, drop = 0.015) {
  const st = stInit(r, ctx); r.HOLD.position.set(dx, st.base - drop, dz);
  for (const S of ['Left', 'Right']) { const o = side(S); plant(r, ctx, S, { x: 0.12 * o, z: st.z0, dir: v3(0.06 * o, 0, 1), pole: v3(0.05 * o, 0, 1) }); }
  return st;
}
// seduto a terra, gambe tese avanti, busto un po' indietro, mani a terra dietro
function longSit(r, ctx, legs = null) {
  measure(r, ctx); const { aim, spineTo, place, ik2, P, LV, LP, palm, fingers } = r;
  spineTo(LV(0, 1, -0.2), LV(0, 1, -0.02)); place('Hips', v3(0, 0.135, 0));
  for (const S of ['Left', 'Right']) { const o = side(S); aim(S + 'UpLeg', S + 'Leg', LV(0.05 * o, -0.07, 1)); aim(S + 'Leg', S + 'Foot', LV(0.02 * o, -0.02, 1)); aim(S + 'Foot', S + 'ToeBase', LV(0.05 * o, 1, 0.3)); }
  if (legs) legs();
  for (const S of ['Left', 'Right']) { const o = side(S), h = P('Hips').add(LP(0.21 * o, 0, -0.24)); h.y = 0.035; ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', h, LV(0.4 * o, 0, -1)); palm(S, v3(0, -1, 0), LV(0.3 * o, 0, -1)); fingers(S, 'flat'); }
}
// seduto su una panca (sgabello): cosce orizzontali, piedi a terra
function benchSit(r, ctx) {
  const st = stInit(r, ctx); r.spineTo(r.LV(0, 1, 0.04)); r.place('Hips', v3(0, 0.54, -0.05));
  for (const S of ['Left', 'Right']) { const o = side(S); plant(r, ctx, S, { x: 0.15 * o, z: 0.42, dir: v3(0.08 * o, 0, 1), pole: v3(0.1 * o, 0.3, 1) }); }
  ctx.props.bench.set(0, 0.45, -0.06, Math.PI / 2); return st;
}
// supino con le ginocchia piegate e i piedi a terra (come il ponte da giù)
function supineKnees(r, ctx) {
  measure(r, ctx); supine(r); const L = ctx.L; r.spineTo(v3(-1, 0.02, 0), v3(-1, 0.08, 0)); r.place('Hips', v3(0, 0.13, 0));
  for (const S of ['Left', 'Right']) { const o = S === 'Left' ? -1 : 1; r.ik2(S + 'UpLeg', S + 'Leg', S + 'Foot', v3(0.62, 0.085, o * (L.hipW / 2 + 0.03)), v3(0, 1, 0.12 * o)); r.aim(S + 'Foot', S + 'ToeBase', v3(1, -0.32, 0.04 * o)); }
  for (const S of ['Left', 'Right']) { const o = S === 'Left' ? -1 : 1; r.aim(S + 'Arm', S + 'ForeArm', v3(0.95, -0.25, 0.2 * o)); r.aim(S + 'ForeArm', S + 'Hand', v3(1, -0.06, 0.06 * o)); r.palm(S, v3(0, -1, 0), v3(1, 0, 0.05 * o)); r.fingers(S, 'flat'); }
}
const mat = (ctx, x = 0, len = 2, rot = Math.PI / 2) => ctx.props.mat && ctx.props.mat.set(x, 0, len, rot, 0.9);
const hold = (a, b, c, d) => (t) => kf(t, [[a, 0], [b, 1], [c, 1], [d, 0]]);

// ------------------------------------------------------------------ polpaccio al muro: gamba dietro tesa, tallone a terra
const calfStretch = {
  id: 'stretch_calf', dur: 6.0, tone: ST,
  title: { it: 'Allungamento del polpaccio', en: 'Calf stretch' },
  phases: [
    { a: 0, b: 0.8, it: 'Davanti a un muro, una gamba dietro', en: 'Facing a wall, one leg back' },
    { a: 0.8, b: 1.8, it: 'Tallone a terra e ginocchio teso', en: 'Heel down and knee straight' },
    { a: 1.8, b: 4.8, it: 'Piegati in avanti fino a un leggero allungamento', en: 'Lean forward until you feel a gentle stretch' },
    { a: 4.8, b: 6.0, it: 'Tieni 20-30 secondi, poi cambia gamba', en: 'Hold 20-30 seconds, then switch legs' },
  ],
  muscles: { a: ['calf_R'], b: [] }, label: { it: 'Si allunga: polpaccio', en: 'Stretching: calf' },
  effort(t) { return [0.15 + 0.8 * hold(1.4, 2.6, 4.8, 5.8)(t), 0]; },
  props: ['wall'], cam: { yaw: -70, pitch: 9, target: [0, 0.9, 0.15], fov: 30 }, fit: [1.5, 1.95],
  pose(r, t, ctx) {
    const st = stInit(r, ctx), k = hold(1.4, 2.6, 4.8, 5.8)(t), zW = 0.66;
    r.HOLD.position.set(0, st.base - 0.05 - 0.03 * k, -0.02 + 0.13 * k); r.spineTo(r.LV(0, Math.cos((8 + 12 * k) * DEG), Math.sin((8 + 12 * k) * DEG)));
    plant(r, ctx, 'Left', { x: 0.12, z: st.z0 + 0.2, dir: v3(0.05, 0, 1), pole: v3(0.05, 0, 1) }); plant(r, ctx, 'Right', { x: -0.12, z: st.z0 - 0.42, dir: v3(-0.03, 0, 1), pole: v3(-0.03, 0.2, 1) });
    for (const S of ['Left', 'Right']) { const o = side(S); r.ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', v3(0.2 * o, 1.32, zW - 0.04), r.LV(0.6 * o, -1, -0.2)); r.palm(S, v3(0, 0, 1), v3(0, 1, 0)); r.fingers(S, 'flat'); }
    ctx.props.wall.set(0, zW + 0.04);
  },
};
// ------------------------------------------------------------------ quadricipite in piedi: tallone verso il gluteo
function quadPose(r, ctx, k) {
  const st = stInit(r, ctx); r.HOLD.position.set(-0.06, st.base - 0.02, 0); r.spineTo(r.LV(0, 1, 0.02));
  plant(r, ctx, 'Left', { x: 0.07, z: st.z0, dir: v3(0.06, 0, 1), pole: v3(0.08, 0, 1) });
  const kn = lerp(10, 150, k) * DEG; r.aim('RightUpLeg', 'RightLeg', r.LV(-0.02, -1, -0.04 * k)); r.aim('RightLeg', 'RightFoot', r.LV(-0.01, -Math.cos(kn), -Math.sin(kn))); r.aim('RightFoot', 'RightToeBase', r.LV(0, -Math.cos(kn + 1.2), -Math.sin(kn + 1.2)));
  if (k < 0.04) plant(r, ctx, 'Right', { x: -0.07, z: st.z0, dir: v3(-0.06, 0, 1) });
  armsRelaxed(r, 0.3, 0.05); if (k > 0.3) { r.ik2('RightArm', 'RightForeArm', 'RightHand', r.P('RightFoot').add(r.LP(-0.03, 0.02, -0.02)), r.LV(-0.5, 0, -1)); r.fingers('Right', 'grip'); }
}
const quadStretch = {
  id: 'stretch_quad', dur: 5.6, tone: ST,
  title: { it: 'Allungamento del quadricipite', en: 'Quad stretch' },
  phases: [
    { a: 0, b: 0.7, it: 'In piedi, afferra la caviglia dietro di te', en: 'Standing, grab your ankle behind you' },
    { a: 0.7, b: 1.8, it: 'Porta il tallone verso il gluteo', en: 'Bring your heel toward your glute' },
    { a: 1.8, b: 4.6, it: 'Leggero allungamento davanti alla coscia', en: 'A gentle stretch at the front of the thigh' },
    { a: 4.6, b: 5.6, it: 'Poi cambia gamba', en: 'Then switch legs' },
  ],
  muscles: { a: ['quad_R'], b: [] }, label: { it: 'Si allunga: quadricipite', en: 'Stretching: quads' },
  effort(t) { return [0.15 + 0.8 * hold(0.6, 1.8, 4.6, 5.4)(t), 0]; },
  props: [], cam: { yaw: -62, pitch: 9, target: [0, 0.92, 0], fov: 30 }, fit: [1.1, 1.95],
  pose(r, t, ctx) { r.mix(() => quadPose(r, ctx, 0), () => quadPose(r, ctx, 1), hold(0.6, 1.8, 4.6, 5.4)(t)); },
};
// ------------------------------------------------------------------ ischiocrurali: gamba tesa (su un rialzo basso o a terra), busto in avanti a schiena dritta
function hamPose(r, ctx, k, onStep) {
  const st = stInit(r, ctx), lean = 32 * k * DEG, y = onStep ? 0.25 : 0;
  r.HOLD.position.set(-0.05, st.base - 0.04 - 0.02 * k, -0.12 - 0.06 * k); r.spineTo(r.LV(0, Math.cos(lean), Math.sin(lean)), r.LV(0, Math.cos(lean * 1.1), Math.sin(lean * 1.1)));
  plant(r, ctx, 'Left', { x: 0.08, z: st.z0 - 0.12, dir: v3(0.08, 0, 1), pole: v3(0.08, 0, 1) });
  const hip = r.P('RightUpLeg'), heel = v3(-0.1, y + 0.06, st.z0 + (onStep ? 0.62 : 0.5)), d = heel.clone().sub(hip).normalize();
  r.aim('RightUpLeg', 'RightLeg', d); r.aim('RightLeg', 'RightFoot', d); r.aim('RightFoot', 'RightToeBase', r.LV(-0.05, 1, 0.45));
  for (const S of ['Left', 'Right']) { const o = side(S), th = r.P(S === 'Left' ? 'LeftUpLeg' : 'RightUpLeg').lerp(r.P(S === 'Left' ? 'LeftLeg' : 'RightLeg'), 0.75);
    r.ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', th.add(r.LP(0.05 * o, 0.05, 0.06)), r.LV(0.6 * o, -0.3, 0.2)); r.palm(S, r.LV(0, -1, 0), r.LV(0, 0, 1)); r.fingers(S, 'relax'); }
  if (onStep) ctx.props.step.set(-0.1, st.z0 + 0.62, 0.25, 0.4, 0.34);
}
const makeHamStretch = (onStep) => ({
  id: onStep ? 'stretch_ham_step' : 'stretch_ham', dur: 5.6, tone: ST,
  title: { it: 'Allungamento degli ischiocrurali', en: 'Hamstring stretch' },
  phases: [
    { a: 0, b: 0.8, it: onStep ? 'Tallone su un rialzo basso, gamba tesa' : 'Una gamba avanti, tesa, tallone a terra', en: onStep ? 'Heel on a low step, leg straight' : 'One leg forward, straight, heel down' },
    { a: 0.8, b: 2.2, it: 'Inclina il busto in avanti, schiena dritta', en: 'Lean your chest forward, back straight' },
    { a: 2.2, b: 4.6, it: 'Leggero allungamento dietro la coscia', en: 'A gentle stretch at the back of the thigh' },
    { a: 4.6, b: 5.6, it: 'Poi cambia gamba', en: 'Then switch legs' },
  ],
  muscles: { a: ['ham_R'], b: [] }, label: { it: 'Si allunga: ischiocrurali', en: 'Stretching: hamstrings' },
  effort(t) { return [0.15 + 0.8 * hold(0.8, 2.2, 4.6, 5.4)(t), 0]; },
  props: onStep ? ['step'] : [], cam: { yaw: -72, pitch: 9, target: [0, 0.82, 0.15], fov: 30 }, fit: [1.4, 1.9],
  pose(r, t, ctx) { hamPose(r, ctx, hold(0.8, 2.2, 4.6, 5.4)(t), onStep); },
});
// quadricipite + ischiocrurali alternati (prevenzione ginocchio)
const quadHam = {
  id: 'stretch_quad_ham', dur: 9.0, tone: ST,
  title: { it: 'Quadricipite e ischiocrurali', en: 'Quads and hamstrings' },
  phases: [
    { a: 0, b: 1.0, it: 'Quadricipite: tallone verso il gluteo', en: 'Quads: heel toward your glute' },
    { a: 1.0, b: 4.2, it: 'Leggero allungamento davanti alla coscia', en: 'A gentle stretch at the front of the thigh' },
    { a: 4.2, b: 5.4, it: 'Ischiocrurali: gamba tesa avanti, busto in avanti', en: 'Hamstrings: leg straight in front, lean forward' },
    { a: 5.4, b: 9.0, it: 'Leggero allungamento dietro la coscia', en: 'A gentle stretch at the back of the thigh' },
  ],
  muscles: { a: ['quad_R'], b: ['ham_R'] }, label: { it: 'Si allungano: quadricipite e ischiocrurali', en: 'Stretching: quads and hamstrings' },
  effort(t) { return [0.1 + 0.85 * hold(0.4, 1.4, 3.8, 4.4)(t), 0.1 + 0.85 * hold(4.6, 5.8, 8.2, 8.9)(t)]; },
  props: [], cam: { yaw: -66, pitch: 9, target: [0, 0.88, 0.08], fov: 30 }, fit: [1.35, 1.95],
  pose(r, t, ctx) { if (t < 4.4) r.mix(() => quadPose(r, ctx, 0), () => quadPose(r, ctx, 1), hold(0.4, 1.4, 3.8, 4.4)(t)); else r.mix(() => quadPose(r, ctx, 0), () => hamPose(r, ctx, 1, false), hold(4.6, 5.8, 8.2, 8.9)(t)); },
};
// flessori dell'anca in affondo: gamba dietro, bacino avanti, busto dritto
function hipFlexorLunge(r, ctx, k) {
  const st = stInit(r, ctx); r.HOLD.position.set(0, st.base - 0.07 - 0.12 * k, 0.02 + 0.07 * k); r.spineTo(r.LV(0, 1, -0.04 * k));
  plant(r, ctx, 'Left', { x: 0.1, z: st.z0 + 0.42, dir: v3(0.05, 0, 1), pole: v3(0.06, 0, 1) }); plant(r, ctx, 'Right', { x: -0.1, z: st.z0 - 0.5, dir: v3(-0.03, 0, 1), lift: 0.08, pole: v3(0, -0.15, 1) });
  handsOnHips(r);
}
const hamHipFlex = {
  id: 'stretch_ham_hipflex', dur: 9.0, tone: ST,
  title: { it: 'Ischiocrurali e flessori dell\'anca', en: 'Hamstrings and hip flexors' },
  phases: [
    { a: 0, b: 1.0, it: 'Ischiocrurali: gamba tesa su un rialzo basso', en: 'Hamstrings: leg straight on a low step' },
    { a: 1.0, b: 4.2, it: 'Busto in avanti, schiena dritta', en: 'Lean forward, back straight' },
    { a: 4.2, b: 5.4, it: 'Flessori dell\'anca: in affondo, bacino avanti', en: 'Hip flexors: in a lunge, hips forward' },
    { a: 5.4, b: 9.0, it: 'Allungamento davanti all\'anca della gamba dietro', en: 'Stretch at the front of the back leg\'s hip' },
  ],
  muscles: { a: ['ham_R'], b: ['hipflex_R'] }, label: { it: 'Si allungano: ischiocrurali e flessori', en: 'Stretching: hamstrings and hip flexors' },
  effort(t) { return [0.1 + 0.85 * hold(0.3, 1.4, 3.8, 4.4)(t), 0.1 + 0.85 * hold(4.6, 5.8, 8.2, 8.9)(t)]; },
  props: ['step'], cam: { yaw: -70, pitch: 9, target: [0, 0.85, 0.12], fov: 30 }, fit: [1.45, 1.95],
  pose(r, t, ctx) { if (t < 4.4) r.mix(() => hamPose(r, ctx, 0, true), () => hamPose(r, ctx, 1, true), hold(0.3, 1.4, 3.8, 4.4)(t)); else { r.mix(() => hipFlexorLunge(r, ctx, 0), () => hipFlexorLunge(r, ctx, 1), hold(4.6, 5.8, 8.2, 8.9)(t)); ctx.props.step.set(5, 5, 0.01); } },
};
// ------------------------------------------------------------------ adduttori a farfalla: seduto, piante dei piedi unite, ginocchia che scendono da sole
const butterfly = {
  id: 'stretch_adductor', dur: 6.0, tone: ST,
  title: { it: 'Allungamento degli adduttori', en: 'Adductor stretch' },
  phases: [
    { a: 0, b: 0.8, it: 'Seduto, piante dei piedi unite', en: 'Seated, soles of your feet together' },
    { a: 0.8, b: 2.6, it: 'Lascia scendere le ginocchia con il loro peso', en: 'Let your knees drop with their own weight' },
    { a: 2.6, b: 6.0, it: 'Senza spingere con le mani: tensione leggera', en: 'Don\'t push with your hands: gentle tension only' },
  ],
  muscles: { a: ['add_L', 'add_R'], b: [] }, label: { it: 'Si allungano: adduttori', en: 'Stretching: adductors' },
  effort(t) { return [0.15 + 0.8 * hold(0.8, 2.6, 5.2, 6.0)(t), 0]; },
  props: ['mat'], cam: { yaw: 18, pitch: 22, target: [0, 0.4, 0.2], fov: 30 }, fit: [1.2, 1.15],
  pose(r, t, ctx) {
    const k = hold(0.8, 2.6, 5.2, 6.0)(t); measure(r, ctx);
    r.spineTo(r.LV(0, 1, 0.08), r.LV(0, 1, 0.12)); r.place('Hips', v3(0, 0.135, 0));
    for (const S of ['Left', 'Right']) { const o = side(S); r.ik2(S + 'UpLeg', S + 'Leg', S + 'Foot', v3(0.045 * o, 0.07, 0.4), r.LV(o, lerp(0.95, 0.35, k), 0.2)); r.aim(S + 'Foot', S + 'ToeBase', r.LV(-0.6 * o, 0.1, 0.8)); }
    for (const S of ['Left', 'Right']) { const o = side(S); r.ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', r.P(S + 'Foot').add(r.LP(0.02 * o, 0.06, 0.02)), r.LV(0.6 * o, -0.5, 0)); r.fingers(S, 'grip'); }
    mat(ctx, 0.15, 1.1, 0, 1.1);
  },
};
// ------------------------------------------------------------------ supino: ginocchio al petto (e verso la spalla opposta, per il gluteo)
function kneeChest(r, ctx, k, cross) {
  supineKnees(r, ctx); const L = ctx.L;
  r.ik2('LeftUpLeg', 'LeftLeg', 'LeftFoot', v3(0.13 + L.thigh + L.shin * 0.98, 0.09, -0.11), v3(0, 1, 0)); r.aim('LeftFoot', 'LeftToeBase', v3(0.25, 1, 0));   // altra gamba distesa
  const hf = lerp(25, 112, k) * DEG, ad = (cross ? 22 : 0) * k * DEG, T = v3(Math.cos(hf), Math.sin(hf) * Math.cos(ad), -Math.sin(hf) * Math.sin(ad)).normalize();
  r.aim('RightUpLeg', 'RightLeg', T); const sh = lerp(-80, 4, k) * DEG; r.aim('RightLeg', 'RightFoot', v3(Math.cos(sh), Math.sin(sh), 0)); r.aim('RightFoot', 'RightToeBase', v3(0.2, 1, 0));
  if (k > 0.15) { const kn = r.P('RightLeg'), tg = kn.add(r.P('RightFoot').sub(r.P('RightLeg')).multiplyScalar(0.25));
    for (const S of ['Left', 'Right']) { const o = S === 'Left' ? -1 : 1; r.ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', tg.clone().add(v3(0, 0.03, o * 0.05)), v3(-0.3, 0.2, o)); r.fingers(S, 'grip'); } }
}
const makeKneeChest = (cross) => ({
  id: cross ? 'knee_chest_glute' : 'knee_chest', dur: 5.6, tone: ST,
  title: { it: cross ? 'Ginocchio al petto, gluteo' : 'Ginocchio al petto', en: cross ? 'Knee to chest, glute' : 'Knee to chest' },
  phases: cross ? [
    { a: 0, b: 0.8, it: 'Supino, prendi il ginocchio con le mani', en: 'On your back, hold your knee' },
    { a: 0.8, b: 2.0, it: 'Portalo verso il petto…', en: 'Bring it toward your chest…' },
    { a: 2.0, b: 4.6, it: '…e un po\' verso la spalla opposta: allungamento nel gluteo', en: '…and a little toward the opposite shoulder: stretch in the glute' },
    { a: 4.6, b: 5.6, it: 'Tieni 20-30 secondi, poi cambia', en: 'Hold 20-30 seconds, then switch' },
  ] : [
    { a: 0, b: 0.8, it: 'Supino, gamba distesa', en: 'On your back, leg straight' },
    { a: 0.8, b: 2.4, it: 'Porta lentamente il ginocchio verso il petto, aiutandoti con le mani', en: 'Slowly bring your knee toward your chest, using your hands' },
    { a: 2.4, b: 4.4, it: 'Senza forzare l\'ultimo tratto', en: 'Don\'t force the last part' },
    { a: 4.4, b: 5.6, it: 'Torna giù piano', en: 'Lower it back slowly' },
  ],
  muscles: { a: ['glute_R'], b: [] }, label: { it: cross ? 'Si allunga: gluteo' : 'Mobilità dell\'anca', en: cross ? 'Stretching: glute' : 'Hip mobility' },
  effort(t) { return [0.15 + 0.8 * hold(0.8, 2.2, 4.6, 5.5)(t), 0]; },
  props: ['mat'], cam: { yaw: 32, pitch: 20, target: [0.1, 0.3, 0], fov: 30 }, fit: [1.8, 0.95],
  pose(r, t, ctx) { kneeChest(r, ctx, hold(0.8, 2.0, 4.6, 5.5)(t), cross && t > 1.6 && t < 5.2 ? 1 : 0); mat(ctx, 0.15, 2.0); },
});
// gluteo da seduto (figura 4 su una panca): caviglia sopra il ginocchio opposto, busto in avanti a schiena dritta
const gluteSeated = {
  id: 'stretch_glute_seated', dur: 5.6, tone: ST,
  title: { it: 'Allungamento del gluteo da seduto', en: 'Seated glute stretch' },
  phases: [
    { a: 0, b: 0.8, it: 'Seduto, caviglia sopra il ginocchio opposto', en: 'Seated, ankle on the opposite knee' },
    { a: 0.8, b: 2.2, it: 'Piegati in avanti con la schiena dritta', en: 'Lean forward with a straight back' },
    { a: 2.2, b: 4.6, it: 'Allungamento nel gluteo', en: 'Stretch in the glute' },
    { a: 4.6, b: 5.6, it: 'Poi cambia lato', en: 'Then switch sides' },
  ],
  muscles: { a: ['glute_R'], b: [] }, label: { it: 'Si allunga: gluteo', en: 'Stretching: glute' },
  effort(t) { return [0.15 + 0.8 * hold(0.8, 2.2, 4.6, 5.4)(t), 0]; },
  props: ['bench'], cam: { yaw: 28, pitch: 12, target: [0, 0.75, 0.15], fov: 30 }, fit: [1.25, 1.55],
  pose(r, t, ctx) {
    benchSit(r, ctx); const k = hold(0.8, 2.2, 4.6, 5.4)(t), lean = 28 * k * DEG; r.spineTo(r.LV(0, Math.cos(lean), Math.sin(lean)), r.LV(0, Math.cos(lean * 1.1), Math.sin(lean * 1.1)));
    const kn = r.P('LeftLeg'); r.ik2('RightUpLeg', 'RightLeg', 'RightFoot', kn.clone().add(r.LP(0.02, 0.1, 0.0)), r.LV(-1, 0.3, 0.3)); r.aim('RightFoot', 'RightToeBase', r.LV(0.4, 0.1, 1));
    for (const S of ['Left', 'Right']) { const o = side(S), tg = S === 'Left' ? r.P('RightFoot').add(r.LP(0, 0.06, 0.02)) : r.P('RightLeg').add(r.LP(0, 0.07, 0)); r.ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', tg, r.LV(0.6 * o, -0.6, 0)); r.fingers(S, 'relax'); }
  },
};
// tergicristallo da seduto: ginocchia piegate a 90°, piedi a terra, gambe da un lato all'altro
const wipers = {
  id: 'hip_rotation_seated', dur: 6.0, tone: ST,
  title: { it: 'Rotazioni dell\'anca da seduto', en: 'Seated hip rotations' },
  phases: [
    { a: 0, b: 0.7, it: 'Seduto, ginocchia piegate a 90°, piedi a terra', en: 'Seated, knees bent at 90°, feet flat' },
    { a: 0.7, b: 3.4, it: 'Ruota le gambe da un lato all\'altro, come un tergicristallo', en: 'Rotate your legs side to side, like a windscreen wiper' },
    { a: 3.4, b: 6.0, it: 'Piedi sempre a terra, movimento dolce', en: 'Feet stay on the floor, gentle movement' },
  ],
  muscles: { a: ['glute_L', 'glute_R'], b: ['add_L', 'add_R'] }, label: { it: 'Mobilità dell\'anca', en: 'Hip mobility' },
  effort(t) { const s = kf(t, [[0.7, 0], [1.9, 1], [3.1, -1], [4.3, 1], [5.5, 0]]); return [0.2 + 0.4 * Math.abs(s), 0.2]; },
  props: ['mat'], cam: { yaw: 20, pitch: 24, target: [0, 0.35, 0.2], fov: 30 }, fit: [1.3, 1.1],
  pose(r, t, ctx) {
    const s = kf(t, [[0.7, 0], [1.9, 1], [3.1, -1], [4.3, 1], [5.5, 0]]), a = 42 * s * DEG;
    longSit(r, ctx, () => { for (const S of ['Left', 'Right']) { const o = side(S); r.ik2(S + 'UpLeg', S + 'Leg', S + 'Foot', v3(0.24 * o, 0.085, 0.55), r.LV(Math.sin(a) * 0.9 + 0.1 * o, Math.cos(a), 0.15)); r.aim(S + 'Foot', S + 'ToeBase', r.LV(0.05 * o, -0.3, 1)); } });
    mat(ctx, 0.1, 1.3, 0, 1.2);
  },
};
// banda ileotibiale: gamba incrociata dietro, busto inclinato dal lato opposto
const itbStretch = {
  id: 'stretch_itb', dur: 5.6, tone: ST,
  title: { it: 'Allungamento della banda ileotibiale', en: 'IT band stretch' },
  phases: [
    { a: 0, b: 0.8, it: 'In piedi, incrocia la gamba dietro l\'altra', en: 'Standing, cross one leg behind the other' },
    { a: 0.8, b: 2.2, it: 'Inclinati di lato, dalla parte opposta', en: 'Lean sideways, away from that leg' },
    { a: 2.2, b: 4.6, it: 'Allungamento lungo il fianco', en: 'Stretch along the side of the hip' },
    { a: 4.6, b: 5.6, it: 'Poi cambia lato', en: 'Then switch sides' },
  ],
  muscles: { a: ['itb_R'], b: ['obl_R'] }, label: { it: 'Si allunga: lato della coscia', en: 'Stretching: outer thigh' },
  effort(t) { const k = hold(0.8, 2.2, 4.6, 5.4)(t); return [0.15 + 0.8 * k, 0.1 + 0.4 * k]; },
  props: [], cam: { yaw: 6, pitch: 9, target: [0.05, 0.95, 0], fov: 30 }, fit: [1.1, 2.0],
  pose(r, t, ctx) {
    const st = stInit(r, ctx), k = hold(0.8, 2.2, 4.6, 5.4)(t), lat = 0.07 * k;
    r.HOLD.position.set(-0.03 - lat, st.base - 0.03, 0); r.spineTo(r.LV(0.32 * k, 1, 0.02));
    plant(r, ctx, 'Left', { x: 0.08, z: st.z0, dir: v3(0.06, 0, 1), pole: v3(0.06, 0, 1) }); plant(r, ctx, 'Right', { x: 0.2, z: st.z0 - 0.2, dir: v3(0.04, 0, 1), pole: v3(0.05, 0, 1) });
    armsRelaxed(r, 0.1, 0.04); const up = r.LV(0.55 * k, 1, 0.02); r.aim('RightArm', 'RightForeArm', up.clone().lerp(r.LV(-0.15, -1, 0.05), 1 - k)); r.aim('RightForeArm', 'RightHand', up.clone().lerp(r.LV(-0.1, -1, 0.1), 1 - k)); r.fingers('Right', 'relax');
    r.ik2('LeftArm', 'LeftForeArm', 'LeftHand', r.P('LeftUpLeg').add(r.LP(0.135, 0.12, -0.01)), r.LV(0.9, 0.05, -0.55));
  },
};
// ------------------------------------------------------------------ bacino da supino (inclinazione avanti e indietro)
const pelvicTilt = {
  id: 'pelvic_tilt', dur: 6.0, tone: ST,
  title: { it: 'Mobilità lombare da supino', en: 'Lying pelvic tilts' },
  phases: [
    { a: 0, b: 0.8, it: 'Supino, ginocchia piegate', en: 'On your back, knees bent' },
    { a: 0.8, b: 2.4, it: 'Appiattisci la zona lombare contro il pavimento', en: 'Flatten your lower back into the floor' },
    { a: 2.4, b: 4.4, it: 'Poi inarcala leggermente', en: 'Then arch it slightly' },
    { a: 4.4, b: 6.0, it: 'Movimento lento, senza dolore', en: 'Slow movement, pain-free' },
  ],
  muscles: { a: ['erector'], b: ['abs'] }, label: { it: 'Mobilità della zona lombare', en: 'Lower back mobility' },
  effort(t) { const s = kf(t, [[0.8, 0], [1.9, 1], [3.3, -1], [4.6, 1], [5.6, 0]]); return [0.2 + 0.5 * Math.max(0, -s), 0.2 + 0.5 * Math.max(0, s)]; },
  props: ['mat'], cam: { yaw: 14, pitch: 12, target: [0.0, 0.25, 0], fov: 30 }, fit: [1.7, 0.7],
  pose(r, t, ctx) {
    supineKnees(r, ctx); const s = kf(t, [[0.8, 0], [1.9, 1], [3.3, -1], [4.6, 1], [5.6, 0]]);
    const ax = v3(0, 0, 1), feet = { Left: r.P('LeftFoot'), Right: r.P('RightFoot') };
    r.twist('Hips', ax, -12 * s); r.twist('Spine', ax, 8 * s); r.twist('Spine1', ax, 4 * s);
    for (const S of ['Left', 'Right']) { const o = S === 'Left' ? -1 : 1; r.ik2(S + 'UpLeg', S + 'Leg', S + 'Foot', feet[S], v3(0, 1, 0.12 * o)); r.aim(S + 'Foot', S + 'ToeBase', v3(1, -0.32, 0.04 * o)); }
    mat(ctx, 0.0, 2.0);
  },
};
// ------------------------------------------------------------------ cat-camel a quattro zampe
const catCamel = {
  id: 'cat_camel', dur: 6.0, tone: ST,
  title: { it: 'Cat-camel', en: 'Cat-camel' },
  phases: [
    { a: 0, b: 0.7, it: 'A quattro zampe, schiena neutra', en: 'On all fours, neutral back' },
    { a: 0.7, b: 2.4, it: 'Inarca la schiena verso l\'alto, come un gatto', en: 'Round your back up, like a cat' },
    { a: 2.4, b: 4.4, it: 'Poi lasciala scendere verso il basso', en: 'Then let it sink down' },
    { a: 4.4, b: 6.0, it: 'Movimento fluido e lento', en: 'Smooth, slow movement' },
  ],
  muscles: { a: ['erector'], b: ['abs'] }, label: { it: 'Mobilità della colonna', en: 'Spine mobility' },
  effort(t) { const s = kf(t, [[0.7, 0], [2.0, 1], [3.8, -1], [5.2, 0]]); return [0.2 + 0.6 * Math.abs(s), 0.15]; },
  props: ['mat'], cam: { yaw: 28, pitch: 12, target: [0.05, 0.45, 0], fov: 30 }, fit: [1.7, 0.95],
  pose(r, t, ctx) {
    measure(r, ctx); const s = kf(t, [[0.7, 0], [2.0, 1], [3.8, -1], [5.2, 0]]), L = ctx.L;
    prone(r, 0); r.spineTo(v3(-1, 0, 0), v3(-1, -0.12, 0)); r.place('Hips', v3(0.25, 0.075 + L.thigh, 0));
    for (const S of ['Left', 'Right']) { const o = side(S); r.aim(S + 'UpLeg', S + 'Leg', v3(0, -1, 0.02 * o)); r.aim(S + 'Leg', S + 'Foot', v3(1, 0.04, 0)); r.aim(S + 'Foot', S + 'ToeBase', v3(1, -0.2, 0)); }
    if (!ctx.cc) { ctx.cc = {}; for (const S of ['Left', 'Right']) { const sh = r.P(S + 'Arm'); ctx.cc[S] = v3(sh.x - 0.02, 0.035, sh.z); } }
    const ax = v3(0, 0, 1); r.twist('Spine', ax, -14 * s); r.twist('Spine1', ax, -6 * s); r.twist('Spine2', ax, 16 * s); r.twist('Neck', ax, 16 * s);
    for (const S of ['Left', 'Right']) { const o = side(S); r.ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', ctx.cc[S], v3(1, 0, 0.25 * o)); r.palm(S, v3(0, -1, 0), v3(-1, 0, 0)); r.fingers(S, 'flat'); }
    mat(ctx, 0.05, 1.8);
  },
};
// ------------------------------------------------------------------ caviglia: cerchi con la punta, poi piega e stendi (o le lettere dell'alfabeto)
const makeAnkle = (alphabet) => ({
  id: alphabet ? 'ankle_alphabet' : 'ankle_mobility', dur: 6.4, tone: ST,
  title: { it: alphabet ? 'Alfabeto con la caviglia' : 'Mobilità della caviglia', en: alphabet ? 'Ankle alphabet' : 'Ankle mobility' },
  phases: alphabet ? [
    { a: 0, b: 0.8, it: 'Seduto, gamba sollevata', en: 'Seated, leg raised' },
    { a: 0.8, b: 4.6, it: 'Disegna le lettere con l\'alluce, come una penna', en: 'Draw the letters with your big toe, like a pen' },
    { a: 4.6, b: 6.4, it: 'Muovi solo la caviglia, non il ginocchio', en: 'Move only your ankle, not your knee' },
  ] : [
    { a: 0, b: 0.8, it: 'Seduto, gamba tesa', en: 'Seated, leg straight' },
    { a: 0.8, b: 3.6, it: 'Disegna cerchi con la punta del piede', en: 'Draw circles with your toes' },
    { a: 3.6, b: 6.4, it: 'Poi piega e stendi la caviglia', en: 'Then bend and straighten your ankle' },
  ],
  muscles: { a: ['tib_R'], b: ['calf_R'] }, label: { it: 'Mobilità della caviglia', en: 'Ankle mobility' },
  effort(t) { return [0.25 + 0.2 * Math.sin(t * 3), 0.25 + 0.2 * Math.cos(t * 3)]; },
  props: ['mat'], cam: { yaw: 40, pitch: 16, target: [0, 0.4, 0.3], fov: 30 }, fit: [1.4, 1.1],
  pose(r, t, ctx) {
    longSit(r, ctx, () => { if (alphabet) { const d = r.LV(-0.05, 0.12, 1); r.aim('RightUpLeg', 'RightLeg', d); r.aim('RightLeg', 'RightFoot', d); } });
    const amp = kf(t, [[0.6, 0], [1.0, 1], [6.0, 1], [6.4, 0]]); let x, y;
    if (alphabet || t < 3.6) { const a = (t - 0.8) * (alphabet ? 3.2 : 2.6); x = Math.cos(a) * 0.45 * amp * (alphabet ? (0.6 + 0.4 * Math.sin(a * 0.5)) : 1); y = Math.sin(a) * 0.35 * amp; }
    else { x = 0; y = Math.sin((t - 3.6) * 3.4) * 0.6 * amp; }
    r.aim('RightFoot', 'RightToeBase', r.LV(-0.02 + x, 1 - Math.max(0, -y) * 0.3, 0.3 + y * 1.4));
    mat(ctx, 0.1, 1.4, 0, 1.0);
  },
});
// ------------------------------------------------------------------ anca in piedi: ginocchio su, apri di lato, poi indietro (con una mano d'appoggio)
const hipMobility = {
  id: 'hip_mobility', dur: 7.0, tone: ST,
  title: { it: 'Mobilità dell\'anca', en: 'Hip mobility' },
  phases: [
    { a: 0, b: 0.7, it: 'In piedi, una mano d\'appoggio', en: 'Standing, one hand for support' },
    { a: 0.7, b: 1.8, it: 'Ginocchio su, in flessione', en: 'Knee up, into flexion' },
    { a: 1.8, b: 3.2, it: 'Aprilo di lato, in rotazione', en: 'Open it out to the side, rotating' },
    { a: 3.2, b: 5.6, it: 'Poi gamba indietro, in estensione', en: 'Then the leg goes back, into extension' },
    { a: 5.6, b: 7.0, it: 'Sempre entro un\'ampiezza comoda', en: 'Always within a comfortable range' },
  ],
  muscles: { a: ['hipflex_R', 'gmed_R'], b: ['glute_R'] }, label: { it: 'Mobilità dell\'anca', en: 'Hip mobility' },
  effort(t) { return [0.2 + 0.5 * kf(t, [[0.7, 0], [1.8, 1], [3.2, 1], [3.8, 0]]), 0.2 + 0.5 * kf(t, [[3.8, 0], [4.6, 1], [5.4, 0]])]; },
  props: ['post'], cam: { yaw: -48, pitch: 9, target: [0, 0.9, 0], fov: 30 }, fit: [1.35, 1.95],
  pose(r, t, ctx) {
    const st = stInit(r, ctx); r.HOLD.position.set(-0.06, st.base - 0.02, 0); r.spineTo(r.LV(0, 1, 0.02));
    plant(r, ctx, 'Left', { x: 0.07, z: st.z0, dir: v3(0.06, 0, 1), pole: v3(0.08, 0, 1) });
    const up = kf(t, [[0.7, 0], [1.8, 1], [3.2, 1], [3.8, 0]]), open = kf(t, [[1.8, 0], [2.7, 1], [3.2, 1], [3.8, 0]]), back = kf(t, [[3.8, 0], [4.6, 1], [5.0, 1], [5.6, 0]]);
    const hf = (85 * up - 22 * back) * DEG, ab = 48 * open * DEG, kn = (85 * up + 10 * back) * DEG;
    const T = r.LV(-Math.sin(ab) * Math.sin(Math.max(hf, 0)) * 1.0 - 0.03, -Math.cos(hf), Math.sin(hf) * Math.cos(ab)).normalize(); r.aim('RightUpLeg', 'RightLeg', T);
    r.aim('RightLeg', 'RightFoot', T.clone().applyAxisAngle(r.LV(Math.cos(ab), 0, Math.sin(ab) * 0.3).normalize(), -kn)); r.aim('RightFoot', 'RightToeBase', r.LV(-0.1, -0.3, 1));
    if (up + back < 0.02) plant(r, ctx, 'Right', { x: -0.07, z: st.z0, dir: v3(-0.06, 0, 1) });
    armsRelaxed(r, 0.12, 0.04); r.ik2('LeftArm', 'LeftForeArm', 'LeftHand', v3(0.42, 1.0, 0.08), r.LV(0.4, -1, -0.3)); r.fingers('Left', 'grip'); ctx.props.post.set(0.45, 0.06, 1.02);
  },
};
// ------------------------------------------------------------------ estensione dell'anca da prono: gamba tesa su di pochi centimetri, senza inarcare
const proneHipExt = {
  id: 'prone_hip_ext', dur: 5.0,
  title: { it: 'Estensione dell\'anca da prono', en: 'Prone hip extension' },
  phases: [
    { a: 0, b: 0.7, it: 'A pancia in giù, fronte sulle mani', en: 'Face down, forehead on your hands' },
    { a: 0.7, b: 1.9, it: 'Solleva la gamba tesa di pochi centimetri', en: 'Lift your straight leg a few centimetres' },
    { a: 1.9, b: 2.5, it: 'Senza inarcare la schiena', en: 'Without arching your back' },
    { a: 2.5, b: 4.0, it: 'Riabbassala piano', en: 'Lower it slowly' },
    { a: 4.0, b: 5.0, it: 'Poi l\'altra gamba', en: 'Then the other leg' },
  ],
  muscles: { a: ['glute_R'], b: ['ham_R'] }, label: { it: 'Gluteo', en: 'Glute' },
  effort(t) { const k = hold(0.7, 1.9, 2.5, 4.0)(t); return [0.2 + 0.75 * k, 0.1 + 0.4 * k]; },
  props: ['mat'], cam: { yaw: 20, pitch: 14, target: [0.05, 0.2, 0], fov: 30 }, fit: [1.9, 0.6],
  pose(r, t, ctx) {
    measure(r, ctx); prone(r, 0); r.spineTo(v3(-1, 0.01, 0), v3(-1, 0.02, 0)); r.place('Hips', v3(0.1, 0.12, 0));
    for (const S of ['Left', 'Right']) { const o = side(S); r.aim(S + 'UpLeg', S + 'Leg', v3(1, -0.02, 0.03 * o)); r.aim(S + 'Leg', S + 'Foot', v3(1, -0.02, 0.02 * o)); r.aim(S + 'Foot', S + 'ToeBase', v3(0.6, -0.8, 0)); }
    const e = 9 * hold(0.7, 1.9, 2.5, 4.0)(t) * DEG, d = v3(Math.cos(e), Math.sin(e), -0.03); r.aim('RightUpLeg', 'RightLeg', d); r.aim('RightLeg', 'RightFoot', d);
    const hd = r.P('Head'); for (const S of ['Left', 'Right']) { const o = side(S); r.ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', v3(hd.x - 0.12, 0.06, 0.07 * o), v3(0.2, 0, o)); r.fingers(S, 'flat'); }
    mat(ctx, 0.05, 2.1);
  },
};
// ------------------------------------------------------------------ quadricipite con asciugamano sotto il ginocchio: spingi il ginocchio in basso
const quadSet = {
  id: 'quad_set', dur: 5.6,
  title: { it: 'Contrazione del quadricipite', en: 'Quad set' },
  phases: [
    { a: 0, b: 0.8, it: 'Seduto, gamba tesa, asciugamano arrotolato sotto il ginocchio', en: 'Seated, leg straight, rolled towel under your knee' },
    { a: 0.8, b: 4.4, it: 'Contrai la coscia: spingi il ginocchio verso il basso e tieni', en: 'Tighten your thigh: press your knee down and hold' },
    { a: 4.4, b: 5.6, it: 'Rilascia piano', en: 'Release slowly' },
  ],
  muscles: { a: ['quad_R'], b: [] }, label: { it: 'Quadricipite', en: 'Quads' },
  effort(t) { return [0.15 + 0.85 * hold(0.8, 1.4, 4.2, 4.8)(t), 0]; },
  props: ['mat', 'roll', 'arrow'], cam: { yaw: 50, pitch: 16, target: [0, 0.4, 0.3], fov: 30 }, fit: [1.4, 1.1],
  pose(r, t, ctx) {
    const k = hold(0.8, 1.4, 4.2, 4.8)(t);
    longSit(r, ctx, () => { const T = r.LV(-0.05, 0.06 * (1 - k) - 0.05 * k + 0.02, 1).normalize(), S2 = r.LV(-0.02, -0.14 * (1 - k) - 0.02 * k, 1).normalize(); r.aim('RightUpLeg', 'RightLeg', T); r.aim('RightLeg', 'RightFoot', S2); r.aim('RightFoot', 'RightToeBase', r.LV(-0.05, 1, 0.3)); });
    const kn = r.P('RightLeg'); ctx.props.roll.set(v3(kn.x, 0.05, kn.z), v3(1, 0, 0)); ctx.props.arrow.set(kn.clone().add(v3(0, 0.24, 0)), v3(0, -1, 0), k * (0.75 + 0.25 * Math.sin(t * 9)));
    mat(ctx, 0.1, 1.4, 0, 1.0);
  },
};
// terminal knee extension: elastico dietro il ginocchio, da leggermente piegato a disteso
const tke = {
  id: 'tke', dur: 5.0,
  title: { it: 'Terminal knee extension', en: 'Terminal knee extension' },
  phases: [
    { a: 0, b: 0.7, it: 'Elastico dietro il ginocchio, ginocchio un po\' piegato', en: 'Band behind your knee, knee slightly bent' },
    { a: 0.7, b: 1.9, it: 'Distendi del tutto il ginocchio contro l\'elastico', en: 'Straighten your knee fully against the band' },
    { a: 1.9, b: 2.5, it: 'Tieni un attimo', en: 'Hold for a moment' },
    { a: 2.5, b: 4.0, it: 'Torna piano', en: 'Come back slowly' },
    { a: 4.0, b: 5.0, it: 'Poi cambia gamba', en: 'Then switch legs' },
  ],
  muscles: { a: ['quad_R'], b: [] }, label: { it: 'Quadricipite', en: 'Quads' },
  effort(t) { return [0.2 + 0.8 * hold(0.7, 1.9, 2.5, 4.0)(t), 0]; },
  props: ['band', 'post'], cam: { yaw: -70, pitch: 9, target: [0, 0.75, 0.2], fov: 30 }, fit: [1.4, 1.8],
  pose(r, t, ctx) {
    const st = stInit(r, ctx), k = hold(0.7, 1.9, 2.5, 4.0)(t); r.HOLD.position.set(0, st.base - 0.06 + 0.04 * k, 0); r.spineTo(r.LV(0, 1, 0.04));
    plant(r, ctx, 'Left', { x: 0.12, z: st.z0 - 0.1, dir: v3(0.06, 0, 1), pole: v3(0.06, 0, 1) }); plant(r, ctx, 'Right', { x: -0.12, z: st.z0 + 0.12, dir: v3(-0.05, 0, 1), pole: v3(-0.05, 0, 1) });
    handsOnHips(r); const kn = r.P('RightLeg').add(v3(0, 0, -0.05)), anc = v3(-0.12, kn.y, 0.85);
    ctx.props.band.set([kn.clone().add(v3(0.05, 0, -0.01)), kn.clone().add(v3(0, 0, -0.06)), kn.clone().add(v3(-0.05, 0, -0.01)), anc], 0.008); ctx.props.post.set(anc.x, anc.z + 0.02, anc.y + 0.05);
  },
};
// tibiale anteriore: seduto, gamba tesa, punta del piede verso di te
const toeRaise = {
  id: 'toe_raise', dur: 4.8,
  title: { it: 'Tibiale anteriore', en: 'Tibialis raise' },
  phases: [
    { a: 0, b: 0.6, it: 'Seduto, gamba tesa, tallone a terra', en: 'Seated, leg straight, heel down' },
    { a: 0.6, b: 1.6, it: 'Solleva solo la punta del piede verso di te', en: 'Lift only your toes toward you' },
    { a: 1.6, b: 4.0, it: 'Torna giù lentamente', en: 'Lower slowly' },
    { a: 4.0, b: 4.8, it: 'E ripeti', en: 'And repeat' },
  ],
  muscles: { a: ['tib_R'], b: [] }, label: { it: 'Tibiale anteriore', en: 'Tibialis anterior' },
  effort(t) { return [0.2 + 0.8 * hold(0.6, 1.6, 1.9, 4.0)(t), 0]; },
  props: ['mat'], cam: { yaw: 44, pitch: 16, target: [0, 0.4, 0.3], fov: 30 }, fit: [1.4, 1.1],
  pose(r, t, ctx) { longSit(r, ctx); const k = hold(0.6, 1.6, 1.9, 4.0)(t), a = lerp(-25, 25, k) * DEG; r.aim('RightFoot', 'RightToeBase', r.LV(-0.03, Math.cos(a) * 0.9, 0.3 - Math.sin(a) * 0.9)); mat(ctx, 0.1, 1.4, 0, 1.0); },
};
// isometrie da seduto su una panca: ginocchio verso il petto contro la mano, tallone che spinge a terra
const makeSeatedIso = (kind) => ({
  id: kind === 'hip' ? 'hip_flex_iso' : 'heel_press', dur: 5.6,
  title: { it: kind === 'hip' ? 'Isometria dei flessori dell\'anca' : 'Isometria degli ischiocrurali', en: kind === 'hip' ? 'Isometric hip flexion' : 'Isometric heel press' },
  phases: kind === 'hip' ? [
    { a: 0, b: 0.8, it: 'Seduto, mano sul ginocchio', en: 'Seated, hand on your knee' },
    { a: 0.8, b: 4.4, it: 'Spingi il ginocchio verso il petto contro la mano e tieni', en: 'Push your knee up into your hand and hold' },
    { a: 4.4, b: 5.6, it: 'Tensione controllata, mai una fitta', en: 'Controlled tension, never a sharp pain' },
  ] : [
    { a: 0, b: 0.8, it: 'Seduto, ginocchio piegato, tallone a terra', en: 'Seated, knee bent, heel on the floor' },
    { a: 0.8, b: 4.4, it: 'Spingi il tallone contro il pavimento e tieni', en: 'Press your heel into the floor and hold' },
    { a: 4.4, b: 5.6, it: 'Rilascia piano', en: 'Release slowly' },
  ],
  muscles: { a: [kind === 'hip' ? 'hipflex_R' : 'ham_R'], b: [] }, label: { it: kind === 'hip' ? 'Flessori dell\'anca' : 'Ischiocrurali', en: kind === 'hip' ? 'Hip flexors' : 'Hamstrings' },
  effort(t) { return [0.15 + 0.85 * hold(0.8, 1.4, 4.2, 4.8)(t), 0]; },
  props: ['bench', 'arrow'], cam: { yaw: -55, pitch: 12, target: [0, 0.7, 0.15], fov: 30 }, fit: [1.3, 1.5],
  pose(r, t, ctx) {
    benchSit(r, ctx); const k = hold(0.8, 1.4, 4.2, 4.8)(t);
    if (kind === 'hip') { r.aim('RightUpLeg', 'RightLeg', r.LV(-0.06, 0.04 + 0.05 * k, 1)); r.aim('RightLeg', 'RightFoot', r.LV(0, -1, 0.1)); r.aim('RightFoot', 'RightToeBase', r.LV(-0.05, -0.2, 1));
      r.ik2('RightArm', 'RightForeArm', 'RightHand', r.P('RightLeg').add(r.LP(0, 0.07, -0.02)), r.LV(-0.6, -0.4, 0)); r.palm('Right', v3(0, -1, 0), r.LV(0, 0, 1)); r.fingers('Right', 'flat');
      ctx.props.arrow.set(r.P('RightLeg').add(v3(0.12, 0.05, 0)), v3(0, 1, 0), k * (0.75 + 0.25 * Math.sin(t * 9))); }
    else { const st = ctx.st; plant(r, ctx, 'Right', { x: -0.15, z: 0.36, dir: v3(-0.08, 0, 1), pole: v3(-0.1, 0.3, 1) }); ctx.props.arrow.set(r.P('RightFoot').add(v3(-0.12, 0.05, -0.05)), v3(0, -0.6, -1), k * (0.75 + 0.25 * Math.sin(t * 9))); void st; }
    for (const S of ['Left'].concat(kind === 'hip' ? [] : ['Right'])) { const o = side(S); r.ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', r.P(S + 'UpLeg').lerp(r.P(S + 'Leg'), 0.5).add(r.LP(0.02 * o, 0.07, 0)), r.LV(0.6 * o, -0.5, 0)); r.fingers(S, 'relax'); }
  },
});

export const MOBILITY = {
  stretch_calf: calfStretch, stretch_quad: quadStretch, stretch_ham: makeHamStretch(false), stretch_ham_step: makeHamStretch(true), stretch_quad_ham: quadHam, stretch_ham_hipflex: hamHipFlex,
  stretch_adductor: butterfly, knee_chest: makeKneeChest(false), knee_chest_glute: makeKneeChest(true), stretch_glute_seated: gluteSeated, hip_rotation_seated: wipers, stretch_itb: itbStretch,
  pelvic_tilt: pelvicTilt, cat_camel: catCamel, ankle_mobility: makeAnkle(false), ankle_alphabet: makeAnkle(true), hip_mobility: hipMobility, prone_hip_ext: proneHipExt,
  quad_set: quadSet, tke, toe_raise: toeRaise, hip_flex_iso: makeSeatedIso('hip'), heel_press: makeSeatedIso('heel'),
};
