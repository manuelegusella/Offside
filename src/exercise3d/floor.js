// src/exercise3d/floor.js
// Esercizi a terra: ponte (due gambe, una gamba), plank (completo, sulle ginocchia, con rotazione), plank laterale,
// bird-dog, clamshell, sollevamento laterale della gamba, adduttori con la palla, Copenhagen con appoggio sul ginocchio.
// Ogni consiglio riprende il "Come si fa" dell'app; la tecnica segue la fonte indicata.
import { DEG, clamp, lerp, v3 } from './rig.js';
import { kf, supine, prone, sideR, measure, armsOnFloor } from './anim.js';

const EKSTROM = 'Ekstrom et al., JOSPT 2007', DISTEFANO = 'Distefano et al., JOSPT 2009';
const matAlongX = (ctx, x = -0.1, len = 2.0) => ctx.props.mat && ctx.props.mat.set(x, 0, len, Math.PI / 2, 0.9);

// ------------------------------------------------------------------ ponte
// spalle a terra, piedi a terra; il bacino sale finché spalle, bacino e ginocchia sono in linea
function bridgeGeo(r, ctx) {
  if (ctx.br) return ctx.br; const L = measure(r, ctx), yS = 0.11, yA = 0.085;
  let lo = 0, hi = 70;
  for (let i = 0; i < 32; i++) { const m = (lo + hi) / 2, th = m * DEG, Ay = yS + (L.sp + L.thigh) * Math.sin(th) - L.shin * Math.cos(th); if (Ay > yA) hi = m; else lo = m; }
  const th = ((lo + hi) / 2) * DEG, xS = -0.62, H1 = v3(xS + L.sp * Math.cos(th), yS + L.sp * Math.sin(th), 0);
  const K1 = H1.clone().add(v3(L.thigh * Math.cos(th), L.thigh * Math.sin(th), 0)), A = K1.clone().add(v3(L.shin * Math.sin(th), -L.shin * Math.cos(th), 0));
  return (ctx.br = { yS, xS, th, H1, A, L });
}
function bridgePose(r, ctx, u, free = null, lift = 0) {
  const { aim, ik2, spineTo, place, P } = r, G = bridgeGeo(r, ctx), L = G.L;
  supine(r);
  const yH = lerp(0.13, G.H1.y, u), dx = Math.sqrt(Math.max(0, L.sp * L.sp - (yH - G.yS) ** 2)), H = v3(G.xS + dx, yH, 0);
  spineTo(v3(G.xS - H.x, G.yS - H.y, 0).normalize(), v3(-1, 0.08, 0));
  place('Hips', H);
  const w = L.hipW / 2 + 0.03;
  for (const S of ['Left', 'Right']) { const o = S === 'Left' ? -1 : 1;
    ik2(S + 'UpLeg', S + 'Leg', S + 'Foot', v3(G.A.x, G.A.y, o * w), v3(0, 1, 0.12 * o)); aim(S + 'Foot', S + 'ToeBase', v3(1, -0.32, 0.04 * o)); }
  if (free && lift > 0) {   // gamba libera: dal piede a terra alla gamba tesa in linea con l'altra coscia
    const S = free, other = S === 'Left' ? 'Right' : 'Left', td = P(other + 'Leg').sub(P(other + 'UpLeg')).normalize();
    const dT = P(S + 'Leg').sub(P(S + 'UpLeg')).normalize(), dS = P(S + 'Foot').sub(P(S + 'Leg')).normalize(), dF = P(S + 'ToeBase').sub(P(S + 'Foot')).normalize();
    aim(S + 'UpLeg', S + 'Leg', dT.lerp(td, lift)); aim(S + 'Leg', S + 'Foot', dS.lerp(td, lift)); aim(S + 'Foot', S + 'ToeBase', dF.lerp(v3(-td.y, td.x, 0), lift));
  }
  armsOnFloor(r);
  matAlongX(ctx, -0.15);
}
const bridge = {
  id: 'bridge', dur: 5.4,
  title: { it: 'Ponte glutei', en: 'Glute bridge' },
  phases: [
    { a: 0, b: 0.7, it: 'Supino, ginocchia piegate, piedi a terra', en: 'On your back, knees bent, feet flat' },
    { a: 0.7, b: 2.1, it: 'Spingi con i talloni e solleva il bacino', en: 'Push through your heels and lift your hips' },
    { a: 2.1, b: 3.1, it: 'Stringi i glutei, senza inarcare la schiena', en: 'Squeeze your glutes, without arching your back' },
    { a: 3.1, b: 5.4, it: 'Scendi piano, controllando', en: 'Lower slowly, under control' },
  ],
  muscles: { a: ['glute_L', 'glute_R'], b: ['ham_L', 'ham_R'] },
  label: { it: 'Glutei e flessori', en: 'Glutes and hamstrings' },
  effort(t) { const u = kf(t, [[0.7, 0], [2.1, 1], [3.1, 1], [4.8, 0]]); return [0.25 + 0.75 * u, 0.15 + 0.5 * u]; },
  props: ['mat'], cam: { yaw: 30, pitch: 16, target: [-0.12, 0.25, 0], fov: 30 }, fit: [1.85, 0.72],
  source: EKSTROM,
  pose(r, t, ctx) { bridgePose(r, ctx, kf(t, [[0.7, 0], [2.1, 1], [3.1, 1], [4.8, 0]])); },
};
const bridgeSingle = {
  id: 'bridge_single', dur: 6.2,
  title: { it: 'Ponte su una gamba', en: 'Single-leg bridge' },
  phases: [
    { a: 0, b: 0.6, it: 'Supino, ginocchia piegate', en: 'On your back, knees bent' },
    { a: 0.6, b: 1.3, it: 'Solleva una gamba e tienila tesa', en: 'Lift one leg and keep it straight' },
    { a: 1.3, b: 2.7, it: 'Spingi col tallone dell\'altra e solleva il bacino', en: 'Push through the other heel and lift your hips' },
    { a: 2.7, b: 3.5, it: 'In alto: gamba tesa in linea con l\'altra coscia', en: 'At the top: straight leg in line with the other thigh' },
    { a: 3.5, b: 5.2, it: 'Scendi piano', en: 'Lower slowly' },
    { a: 5.2, b: 6.2, it: 'Appoggia la gamba. Poi cambia lato', en: 'Put the leg down. Then switch sides' },
  ],
  muscles: { a: ['glute_L', 'ham_L'], b: ['glute_R'] },
  label: { it: 'Gluteo e flessori della gamba d\'appoggio', en: 'Glute and hamstrings of the standing leg' },
  effort(t) { const u = kf(t, [[1.3, 0], [2.7, 1], [3.5, 1], [5.2, 0]]); return [0.25 + 0.75 * u, 0.15]; },
  props: ['mat'], cam: { yaw: 40, pitch: 17, target: [-0.1, 0.3, 0], fov: 30 }, fit: [1.85, 0.85],
  source: EKSTROM,
  pose(r, t, ctx) { bridgePose(r, ctx, kf(t, [[1.3, 0], [2.7, 1], [3.5, 1], [5.2, 0]]), 'Right', kf(t, [[0.6, 0], [1.3, 1], [5.2, 1], [5.9, 0]])); },
};

// ------------------------------------------------------------------ plank sugli avambracci (prone bridge)
// gomiti sotto le spalle, corpo dritto dalla testa ai talloni; sag = bacino che cade (errore)
function plankStraight(r, ctx, a, knees) {
  const { aim, spineTo, place, P, fingers } = r;
  prone(r, a); const head = v3(-Math.cos(a), Math.sin(a), 0), down = head.clone().negate();
  spineTo(head);
  for (const S of ['Left', 'Right']) { const o = S === 'Left' ? 1 : -1;   // prono: la sinistra verso +Z
    aim(S + 'UpLeg', S + 'Leg', down.clone().add(v3(0, 0, 0.03 * o)));
    if (knees) { aim(S + 'Leg', S + 'Foot', v3(1, 0.05, 0.02 * o)); aim(S + 'Foot', S + 'ToeBase', v3(1, -0.15, 0)); }
    else { aim(S + 'Leg', S + 'Foot', down.clone().add(v3(0, 0, 0.02 * o))); aim(S + 'Foot', S + 'ToeBase', v3(-0.25, -1, 0)); }
    aim(S + 'Arm', S + 'ForeArm', v3(0, -1, 0)); aim(S + 'ForeArm', S + 'Hand', v3(-1, 0, -0.14 * o)); fingers(S, 'relax'); }
  const eL = P('LeftForeArm'), eR = P('RightForeArm'); place('Hips', P('Hips').add(v3(-0.5 - (eL.x + eR.x) / 2, 0.055 - Math.min(eL.y, eR.y), 0)));
}
function plankPose(r, ctx, sag = 0, knees = false) {
  const key = knees ? 'pk' : 'pf';
  if (!ctx[key]) {   // inclinazione che porta punte (o ginocchia) a terra con i gomiti a terra
    const part = knees ? ['LeftLeg', 'RightLeg'] : ['LeftToeBase', 'RightToeBase'], target = knees ? 0.075 : 0.03; let lo = -5, hi = 30;
    for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; r.restore(); plankStraight(r, ctx, m * DEG, knees); if (r.lowestY(part) > target) lo = m; else hi = m; }
    r.restore(); plankStraight(r, ctx, ((lo + hi) / 2) * DEG, knees);
    ctx[key] = { a: ((lo + hi) / 2) * DEG, N: r.P('Neck'), H: r.P('Hips'), AL: r.P(knees ? 'LeftLeg' : 'LeftFoot'), AR: r.P(knees ? 'RightLeg' : 'RightFoot') }; r.restore();
  }
  const G = ctx[key]; plankStraight(r, ctx, G.a, knees);
  if (sag > 0.001) {   // il bacino scende: busto verso il collo, gambe verso i piedi (o le ginocchia)
    const { aim, spineTo, place, P } = r, H = G.H.clone().add(v3(0, -sag, 0));
    spineTo(G.N.clone().sub(H).normalize(), v3(-Math.cos(G.a), Math.sin(G.a), 0)); place('Hips', H);
    for (const [S, A] of [['Left', G.AL], ['Right', G.AR]]) { const d = A.clone().sub(P(S + 'UpLeg')).normalize(); aim(S + 'UpLeg', S + 'Leg', d); if (!knees) aim(S + 'Leg', S + 'Foot', d); }
    for (const S of ['Left', 'Right']) aim(S + 'Arm', S + 'ForeArm', v3(0, -1, 0));
  }
  matAlongX(ctx, -0.05, 2.1);
}
const BAD_SAG = 0.12;
const plank = {
  id: 'plank', dur: 6.4,
  title: { it: 'Plank', en: 'Plank' },
  phases: [
    { a: 0, b: 0.9, it: 'Avambracci a terra, gomiti sotto le spalle', en: 'Forearms down, elbows under your shoulders' },
    { a: 0.9, b: 1.7, it: 'Sali sulle punte: corpo dritto dalla testa ai talloni', en: 'Up on your toes: body straight from head to heels' },
    { a: 1.7, b: 3.6, it: 'Pancia contratta, bacino allineato', en: 'Tight stomach, hips in line' },
    { a: 3.6, b: 4.6, it: 'NO: bacino che cade', en: 'NO: hips sagging', bad: true },
    { a: 4.6, b: 5.6, it: 'Meglio meno secondi, fatti bene', en: 'Fewer seconds, done well' },
    { a: 5.6, b: 6.4, it: 'Ginocchia giù e riposa', en: 'Knees down and rest' },
  ],
  muscles: { a: ['abs'], b: ['obl_L', 'obl_R'] },
  label: { it: 'Addome e muscoli del busto', en: 'Abs and trunk muscles' },
  effort(t) { const k = kf(t, [[0.9, 0], [1.7, 1], [5.6, 1], [6.3, 0]]); return [0.3 + 0.65 * k, 0.2 + 0.5 * k]; },
  props: ['mat'], cam: { yaw: 22, pitch: 13, target: [0.05, 0.25, 0], fov: 30 }, fit: [1.95, 0.72],
  source: EKSTROM,
  pose(r, t, ctx) { const k = kf(t, [[0.9, 0], [1.7, 1], [5.6, 1], [6.3, 0]]), sag = BAD_SAG * kf(t, [[3.6, 0], [4.05, 1], [4.6, 1], [5.05, 0]]);
    r.mix(() => plankPose(r, ctx, 0, true), () => plankPose(r, ctx, sag, false), k); },
};
const plankKnees = {
  id: 'plank_knees', dur: 6.6,
  title: { it: 'Plank sulle ginocchia', en: 'Knee plank' },
  phases: [
    { a: 0, b: 0.8, it: 'Avambracci e ginocchia a terra', en: 'Forearms and knees on the floor' },
    { a: 0.8, b: 3.0, it: 'Schiena e bacino allineati, senza inarcare la zona lombare', en: 'Back and hips in line, without arching your lower back' },
    { a: 3.0, b: 3.8, it: 'Quando non dà fastidio: sali sulle punte', en: 'When it no longer bothers you: up on your toes' },
    { a: 3.8, b: 5.7, it: 'Plank completo: corpo dritto', en: 'Full plank: body straight' },
    { a: 5.7, b: 6.6, it: 'Ginocchia giù', en: 'Knees down' },
  ],
  muscles: { a: ['abs'], b: ['obl_L', 'obl_R'] },
  label: { it: 'Addome e muscoli del busto', en: 'Abs and trunk muscles' },
  effort(t) { const k = kf(t, [[3.0, 0], [3.8, 1], [5.7, 1], [6.4, 0]]); return [0.45 + 0.5 * k, 0.3 + 0.4 * k]; },
  props: ['mat'], cam: { yaw: 22, pitch: 13, target: [0.05, 0.25, 0], fov: 30 }, fit: [1.95, 0.72],
  source: EKSTROM,
  pose(r, t, ctx) { r.mix(() => plankPose(r, ctx, 0, true), () => plankPose(r, ctx, 0, false), kf(t, [[3.0, 0], [3.8, 1], [5.7, 1], [6.4, 0]])); },
};
const plankRotation = {
  id: 'plank_rotation', dur: 5.2,
  title: { it: 'Plank con rotazione', en: 'Plank with rotation' },
  phases: [
    { a: 0, b: 0.6, it: 'Plank sugli avambracci', en: 'Forearm plank' },
    { a: 0.6, b: 1.6, it: 'Ruota il bacino verso un lato, verso il pavimento', en: 'Rotate your hips to one side, toward the floor' },
    { a: 1.6, b: 2.4, it: 'Torna al centro senza perdere l\'allineamento', en: 'Back to the middle, staying in line' },
    { a: 2.4, b: 3.4, it: 'Ora dall\'altro lato', en: 'Now the other side' },
    { a: 3.4, b: 5.2, it: 'Torna al centro', en: 'Back to the middle' },
  ],
  muscles: { a: ['obl_L', 'obl_R'], b: ['abs'] },
  label: { it: 'Obliqui e addome', en: 'Obliques and abs' },
  effort(t) { const s = Math.abs(kf(t, [[0.6, 0], [1.6, 1], [2.4, 0], [3.4, -1], [4.2, 0]])); return [0.45 + 0.5 * s, 0.5]; },
  props: ['mat'], cam: { yaw: 28, pitch: 16, target: [0.05, 0.25, 0], fov: 30 }, fit: [1.95, 0.75],
  source: EKSTROM,
  pose(r, t, ctx) {
    plankPose(r, ctx, 0, false);
    const s = kf(t, [[0.6, 0], [1.6, 1], [2.4, 0], [3.4, -1], [4.2, 0]]), ax = v3(-Math.cos(ctx.pf.a), Math.sin(ctx.pf.a), 0), ang = 38 * s;
    r.twist('Hips', ax, ang); r.twist('Spine1', ax, -ang * 0.85);
    for (const S of ['Left', 'Right']) { r.aim(S + 'Arm', S + 'ForeArm', v3(0, -1, 0)); r.aim(S + 'ForeArm', S + 'Hand', v3(-1, 0, S === 'Left' ? -0.14 : 0.14)); }
    const eL = r.P('LeftForeArm'), eR = r.P('RightForeArm'); r.place('Hips', r.P('Hips').add(v3(0, 0.055 - Math.min(eL.y, eR.y), 0)));
  },
};

// ------------------------------------------------------------------ plank laterale (side bridge)
// sul fianco destro, gomito sotto la spalla: il bacino sale finché il corpo è in linea
function sideStraight(r, a, feet = 'stack') {
  const { aim, spineTo, place, P, fingers, palm } = r, head = v3(-Math.cos(a), Math.sin(a), 0), down = head.clone().negate();
  sideR(r, a); spineTo(head);
  for (const S of ['Left', 'Right']) { aim(S + 'UpLeg', S + 'Leg', down); aim(S + 'Leg', S + 'Foot', down); aim(S + 'Foot', S + 'ToeBase', v3(0.1, 0, 1)); }
  void feet;
  const fwd = v3(-0.1, 0, 1).normalize(); aim('RightArm', 'RightForeArm', v3(0, -1, 0)); aim('RightForeArm', 'RightHand', fwd); palm('Right', v3(0, -1, 0), fwd); fingers('Right', 'relax');
  const e = P('RightForeArm'); place('Hips', P('Hips').add(v3(-0.55 - e.x, 0.05 - e.y, -e.z)));
}
function sidePlankPose(r, ctx, drop) {   // drop: quanto è sceso il bacino (m)
  if (!ctx.sp) { let lo = 0, hi = 25;
    for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; r.restore(); sideStraight(r, m * DEG); if (r.P('RightFoot').y > 0.065) hi = m; else lo = m; }
    r.restore(); const a = ((lo + hi) / 2) * DEG; sideStraight(r, a);
    ctx.sp = { a, N: r.P('Neck'), H: r.P('Hips'), AL: r.P('LeftFoot'), AR: r.P('RightFoot') }; ctx.sp.floor = ctx.sp.H.y - 0.17; r.restore(); }
  const G = ctx.sp, { aim, spineTo, place, P, ik2, LP, LV, palm } = r; sideStraight(r, G.a);
  if (drop > 0.001) { const H = G.H.clone().add(v3(0, -drop, 0)); spineTo(G.N.clone().sub(H).normalize(), v3(-Math.cos(G.a), Math.sin(G.a), 0)); place('Hips', H);
    for (const [S, A] of [['Left', G.AL], ['Right', G.AR]]) { const d = A.clone().sub(P(S + 'UpLeg')).normalize(); aim(S + 'UpLeg', S + 'Leg', d); aim(S + 'Leg', S + 'Foot', d); aim(S + 'Foot', S + 'ToeBase', v3(0.1, 0, 1)); }
    const fwd = v3(-0.1, 0, 1).normalize(); aim('RightArm', 'RightForeArm', v3(0, -1, 0)); aim('RightForeArm', 'RightHand', fwd); palm('Right', v3(0, -1, 0), fwd);
    const e = P('RightForeArm'); place('Hips', P('Hips').add(v3(-0.55 - e.x, 0.05 - e.y, -e.z))); }
  ik2('LeftArm', 'LeftForeArm', 'LeftHand', P('LeftUpLeg').add(LP(0.13, 0.12, 0.01)), LV(0.35, 0.25, -1));   // mano sul fianco
  r.fingers('Left', 'relax');
}
const sidePlank = {
  id: 'side_plank', dur: 6.6,
  title: { it: 'Plank laterale', en: 'Side plank' },
  phases: [
    { a: 0, b: 0.8, it: 'Sul fianco, gomito sotto la spalla', en: 'On your side, elbow under your shoulder' },
    { a: 0.8, b: 1.9, it: 'Solleva il bacino finché il corpo è in linea', en: 'Lift your hips until your body is in line' },
    { a: 1.9, b: 3.7, it: 'Testa, bacino e piedi in linea', en: 'Head, hips and feet in line' },
    { a: 3.7, b: 4.6, it: 'NO: bacino che cade', en: 'NO: hips sagging', bad: true },
    { a: 4.6, b: 5.5, it: 'Rialza il bacino', en: 'Lift your hips back up' },
    { a: 5.5, b: 6.6, it: 'Scendi piano. Poi cambia lato', en: 'Lower slowly. Then switch sides' },
  ],
  muscles: { a: ['obl_L', 'obl_R'], b: ['gmed_L', 'gmed_R'] },
  label: { it: 'Muscoli laterali di busto e anca', en: 'Side trunk and hip muscles' },
  effort(t) { const k = 1 - kf(t, [[0.8, 1], [1.9, 0], [5.5, 0], [6.4, 1]]); return [0.3 + 0.65 * k, 0.2 + 0.6 * k]; },
  props: ['mat'], cam: { yaw: 18, pitch: 12, target: [0.05, 0.28, 0], fov: 30 }, fit: [1.95, 0.8],
  source: EKSTROM,
  pose(r, t, ctx) { measure(r, ctx); if (!ctx.sp) sidePlankPose(r, ctx, 0);
    const lowered = kf(t, [[0.8, 1], [1.9, 0], [5.5, 0], [6.4, 1]]), bad = kf(t, [[3.7, 0], [4.15, 1], [4.6, 1], [5.05, 0]]);
    sidePlankPose(r, ctx, lowered * (ctx.sp.H.y - 0.17) + bad * 0.1); matAlongX(ctx, 0.0, 2.1); },
};

// ------------------------------------------------------------------ bird-dog (quadruped arm/lower extremity lift)
function quadruped(r, ctx) {
  const { aim, ik2, spineTo, place, P, palm, fingers } = r, L = measure(r, ctx);
  prone(r, 0); spineTo(v3(-1, 0, 0), v3(-1, -0.12, 0)); place('Hips', v3(0.25, 0.075 + L.thigh, 0));
  for (const S of ['Left', 'Right']) { const o = S === 'Left' ? 1 : -1;
    aim(S + 'UpLeg', S + 'Leg', v3(0, -1, 0.02 * o)); aim(S + 'Leg', S + 'Foot', v3(1, 0.04, 0)); aim(S + 'Foot', S + 'ToeBase', v3(1, -0.2, 0));
    const sh = P(S + 'Arm'); ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', v3(sh.x - 0.02, 0.035, sh.z), v3(1, 0, 0.25 * o)); palm(S, v3(0, -1, 0), v3(-1, 0, 0)); fingers(S, 'flat'); }
  const lo = Math.min(P('LeftLeg').y, P('RightLeg').y); place('Hips', P('Hips').add(v3(0, 0.075 - lo, 0)));
}
function birdExt(r, ctx, arm, leg) {   // braccio avanti e gamba opposta indietro, entrambi orizzontali
  quadruped(r, ctx); const { aim, palm } = r, o = arm === 'Left' ? 1 : -1;
  aim(arm + 'Arm', arm + 'ForeArm', v3(-1, 0.03, 0.04 * o)); aim(arm + 'ForeArm', arm + 'Hand', v3(-1, 0.03, 0.02 * o)); palm(arm, v3(0, 0, -o), v3(-1, 0, 0)); r.fingers(arm, 'relax');
  aim(leg + 'UpLeg', leg + 'Leg', v3(1, 0.03, 0)); aim(leg + 'Leg', leg + 'Foot', v3(1, 0.03, 0)); aim(leg + 'Foot', leg + 'ToeBase', v3(0.25, -1, 0));
}
const birdDog = {
  id: 'bird_dog', dur: 7.0,
  title: { it: 'Bird-dog', en: 'Bird-dog' },
  phases: [
    { a: 0, b: 0.7, it: 'Mani sotto le spalle, ginocchia sotto le anche', en: 'Hands under shoulders, knees under hips' },
    { a: 0.7, b: 1.8, it: 'Allunga un braccio e la gamba opposta', en: 'Reach one arm and the opposite leg' },
    { a: 1.8, b: 2.7, it: 'Bacino fermo, schiena piatta: non ruotare', en: 'Hips still, back flat: no rotating' },
    { a: 2.7, b: 3.5, it: 'Torna giù con calma', en: 'Come back down slowly' },
    { a: 3.5, b: 4.6, it: 'Ora l\'altro lato', en: 'Now the other side' },
    { a: 4.6, b: 5.5, it: 'Se il bacino oscilla, allunga di meno', en: 'If your hips wobble, reach less far' },
    { a: 5.5, b: 7.0, it: 'Torna giù con calma', en: 'Come back down slowly' },
  ],
  muscles: { a: ['erector', 'glute_R', 'delt_L'], b: ['erector', 'glute_L', 'delt_R'] }, sameColor: true,
  label: { it: 'Lombari e glutei', en: 'Lower back and glutes' },
  effort(t) { return [0.15 + 0.8 * kf(t, [[0.7, 0], [1.8, 1], [2.7, 1], [3.5, 0]]), 0.15 + 0.8 * kf(t, [[3.5, 0], [4.6, 1], [5.5, 1], [6.3, 0]])]; },
  props: ['mat'], cam: { yaw: 35, pitch: 16, target: [0.05, 0.45, 0], fov: 30 }, fit: [1.9, 0.95],
  source: EKSTROM,
  pose(r, t, ctx) {
    const k1 = kf(t, [[0.7, 0], [1.8, 1], [2.7, 1], [3.5, 0]]), k2 = kf(t, [[3.5, 0], [4.6, 1], [5.5, 1], [6.3, 0]]);
    if (k2 > 0.001) r.mix(() => quadruped(r, ctx), () => birdExt(r, ctx, 'Right', 'Left'), k2); else r.mix(() => quadruped(r, ctx), () => birdExt(r, ctx, 'Left', 'Right'), k1);
    matAlongX(ctx, 0.05, 1.8);
  },
};

// ------------------------------------------------------------------ sul fianco: clamshell e sollevamento laterale della gamba
function sideLying(r, ctx, legs) {   // testa appoggiata sul braccio di sotto, mano di sopra a terra davanti al petto
  const { aim, ik2, spineTo, place, P, LP, palm, fingers } = r; measure(r, ctx);
  sideR(r, 0); spineTo(v3(-1, 0, 0), v3(-1, 0.04, 0)); place('Hips', v3(0.05, 0.19, 0));
  aim('RightArm', 'RightForeArm', v3(-1, -0.12, 0.12)); aim('RightForeArm', 'RightHand', v3(-1, -0.02, 0.05)); palm('Right', v3(0, -1, 0), v3(-1, 0, 0)); fingers('Right', 'relax');
  legs();
  const ch = P('Spine1'); ik2('LeftArm', 'LeftForeArm', 'LeftHand', v3(ch.x + 0.02, 0.035, 0.3), v3(0, 0.6, -0.4)); palm('Left', v3(0, -1, 0), v3(-0.3, 0, 1)); fingers('Left', 'flat');
  void LP;
}
function clamLegs(r, open) {
  const { aim, ik2, P } = r, T = v3(Math.cos(45 * DEG), 0, Math.sin(45 * DEG)), Sh = v3(Math.cos(-45 * DEG), 0, Math.sin(-45 * DEG));
  for (const S of ['Right', 'Left']) { aim(S + 'UpLeg', S + 'Leg', T); aim(S + 'Leg', S + 'Foot', Sh); aim(S + 'Foot', S + 'ToeBase', v3(0.3, 0, 1)); }
  if (open > 0.001) {   // il ginocchio sopra si apre ruotando attorno alla linea anca-piede: i piedi restano uniti
    const hip = P('LeftUpLeg'), kn = P('LeftLeg'), ft = P('LeftFoot'), ax = ft.clone().sub(hip).normalize(), pole0 = kn.clone().sub(hip).projectOnPlane(ax).normalize();
    let pole = pole0.clone().applyAxisAngle(ax, 50 * DEG * open); if (pole.y < pole0.y) pole = pole0.clone().applyAxisAngle(ax, -50 * DEG * open);
    ik2('LeftUpLeg', 'LeftLeg', 'LeftFoot', ft, pole); aim('LeftFoot', 'LeftToeBase', v3(0.3, 0, 1));
  }
}
const makeClam = (band) => ({
  id: band ? 'clamshell_band' : 'clamshell', dur: 5.6,
  title: { it: band ? 'Clamshell con elastico' : 'Clamshell', en: band ? 'Banded clamshell' : 'Clamshell' },
  phases: [
    { a: 0, b: 0.8, it: band ? 'Sul fianco, ginocchia a 90°, elastico sopra le ginocchia' : 'Sul fianco, ginocchia piegate a 90°, piedi uniti', en: band ? 'On your side, knees at 90°, band above the knees' : 'On your side, knees bent at 90°, feet together' },
    { a: 0.8, b: 2.2, it: 'Apri il ginocchio sopra, come una conchiglia', en: 'Open your top knee like a clamshell' },
    { a: 2.2, b: 2.9, it: 'I piedi restano uniti', en: 'Keep your feet together' },
    { a: 2.9, b: 4.6, it: 'Chiudi piano', en: 'Close slowly' },
    { a: 4.6, b: 5.6, it: 'Poi cambia lato', en: 'Then switch sides' },
  ],
  muscles: { a: ['gmed_L'], b: ['glute_L'] },
  label: { it: 'Gluteo medio', en: 'Gluteus medius' },
  effort(t) { const k = kf(t, [[0.8, 0], [2.2, 1], [2.9, 1], [4.6, 0]]); return [0.2 + 0.8 * k, 0.1 + 0.4 * k]; },
  props: band ? ['mat', 'band'] : ['mat'], cam: { yaw: 28, pitch: 30, target: [0.1, 0.22, 0.05], fov: 30 }, fit: [1.6, 0.8],
  source: DISTEFANO,
  pose(r, t, ctx) {
    const k = kf(t, [[0.8, 0], [2.2, 1], [2.9, 1], [4.6, 0]]); sideLying(r, ctx, () => clamLegs(r, k)); matAlongX(ctx, -0.1, 1.9);
    if (band && ctx.props.band) { const P = r.P, a = P('LeftUpLeg').lerp(P('LeftLeg'), 0.82), b = P('RightUpLeg').lerp(P('RightLeg'), 0.82);
      ctx.props.band.set([a.clone().add(v3(0, 0.03, 0.055)), b.clone().add(v3(0, -0.03, 0.055)), b.clone().add(v3(0, -0.035, -0.055)), a.clone().add(v3(0, 0.035, -0.055))], 0.009, true); }
  },
});
const sideLegRaise = {
  id: 'side_leg_raise', dur: 5.2,
  title: { it: 'Sollevamento laterale della gamba', en: 'Side-lying leg raise' },
  phases: [
    { a: 0, b: 0.7, it: 'Sul fianco, gambe tese', en: 'On your side, legs straight' },
    { a: 0.7, b: 1.9, it: 'Solleva la gamba sopra', en: 'Lift your top leg' },
    { a: 1.9, b: 2.6, it: 'Bacino stabile: non ruotarlo indietro', en: 'Keep your hips still: don\'t roll back' },
    { a: 2.6, b: 4.3, it: 'Scendi piano', en: 'Lower slowly' },
    { a: 4.3, b: 5.2, it: 'Poi cambia lato', en: 'Then switch sides' },
  ],
  muscles: { a: ['gmed_L'], b: [] },
  label: { it: 'Gluteo medio', en: 'Gluteus medius' },
  effort(t) { const k = kf(t, [[0.7, 0], [1.9, 1], [2.6, 1], [4.3, 0]]); return [0.2 + 0.8 * k, 0]; },
  props: ['mat'], cam: { yaw: 16, pitch: 14, target: [0.15, 0.32, 0], fov: 30 }, fit: [1.95, 0.85],
  source: DISTEFANO,
  pose(r, t, ctx) {
    const k = kf(t, [[0.7, 0], [1.9, 1], [2.6, 1], [4.3, 0]]), b = 38 * k * DEG;
    sideLying(r, ctx, () => { const { aim } = r;
      aim('RightUpLeg', 'RightLeg', v3(1, -0.02, 0.05)); aim('RightLeg', 'RightFoot', v3(1, -0.02, 0.04)); aim('RightFoot', 'RightToeBase', v3(0.25, 0, 1));
      const d = v3(Math.cos(b), Math.sin(b), -0.06).normalize(); aim('LeftUpLeg', 'LeftLeg', d); aim('LeftLeg', 'LeftFoot', d); aim('LeftFoot', 'LeftToeBase', v3(0.2, 0.05, 1)); });
    matAlongX(ctx, 0.05, 2.0);
  },
};

// ------------------------------------------------------------------ adduttori: palla tra le ginocchia (supino)
const adductorSqueeze = {
  id: 'adductor_squeeze', dur: 5.6,
  title: { it: 'Adduttori con la palla', en: 'Adductor squeeze' },
  phases: [
    { a: 0, b: 0.8, it: 'Supino, ginocchia piegate, palla tra le ginocchia', en: 'On your back, knees bent, ball between your knees' },
    { a: 0.8, b: 4.2, it: 'Schiaccia con forza crescente, senza muovere le gambe', en: 'Squeeze harder and harder, without moving your legs' },
    { a: 4.2, b: 5.6, it: 'Rilascia piano', en: 'Release slowly' },
  ],
  muscles: { a: ['add_L', 'add_R'], b: [] },
  label: { it: 'Adduttori (interno coscia)', en: 'Adductors (inner thigh)' },
  effort(t) { const k = kf(t, [[0.8, 0], [4.0, 1], [4.6, 0]]); return [0.15 + 0.85 * k, 0]; },
  props: ['mat', 'ball'], cam: { yaw: 42, pitch: 22, target: [0.05, 0.3, 0], fov: 30 }, fit: [1.7, 0.85],
  source: 'Hölmich et al., Lancet 1999',
  pose(r, t, ctx) {
    const { ik2, aim, P } = r, G = bridgeGeo(r, ctx), k = kf(t, [[0.8, 0], [4.0, 1], [4.6, 0]]);
    bridgePose(r, ctx, 0);
    for (const S of ['Left', 'Right']) { const o = S === 'Left' ? -1 : 1; ik2(S + 'UpLeg', S + 'Leg', S + 'Foot', v3(G.A.x, G.A.y, o * 0.13), v3(0, 1, 0.42 * o)); aim(S + 'Foot', S + 'ToeBase', v3(1, -0.32, 0.03 * o)); }
    const kn = P('LeftLeg').lerp(P('RightLeg'), 0.5); ctx.props.ball.set(kn.add(v3(-0.02, 0.0, 0)), 0.1);
    const m = ctx.props.ball; void m; void k;
  },
};

// ------------------------------------------------------------------ Copenhagen con il ginocchio sotto a terra (versione facilitata)
// sul fianco destro sull'avambraccio, gamba sopra tesa con la caviglia sulla panca, ginocchio sotto a terra; il bacino sale
const copenhagenKnee = {
  id: 'copenhagen_knee', dur: 5.8,
  title: { it: 'Copenhagen facilitato', en: 'Knee-supported Copenhagen' },
  phases: [
    { a: 0, b: 0.8, it: 'Avambraccio a terra, gamba sopra sulla panca, ginocchio sotto a terra', en: 'Forearm down, top leg on the bench, bottom knee on the floor' },
    { a: 0.8, b: 2.3, it: 'Solleva il bacino', en: 'Lift your hips' },
    { a: 2.3, b: 3.2, it: 'Bacino allineato con spalla e gamba sopra', en: 'Hips in line with shoulder and top leg' },
    { a: 3.2, b: 5.0, it: 'Scendi piano', en: 'Lower slowly' },
    { a: 5.0, b: 5.8, it: 'Poi cambia lato', en: 'Then switch sides' },
  ],
  muscles: { a: ['add_L'], b: ['add_R'] }, sameColor: true,
  label: { it: 'Adduttori (interno coscia)', en: 'Adductors (inner thigh)' },
  effort(t) { const k = kf(t, [[0.8, 0], [2.3, 1], [3.2, 1], [5.0, 0]]); return [0.3 + 0.65 * k, 0.2 + 0.3 * k]; },
  props: ['bench'], cam: { yaw: 24, pitch: 14, target: [0.12, 0.28, 0], fov: 30 }, fit: [1.9, 0.85],
  source: 'Harøy et al., Br J Sports Med 2019',
  pose(r, t, ctx) {
    measure(r, ctx); const k = kf(t, [[0.8, 0], [2.3, 1], [3.2, 1], [5.0, 0]]);
    if (!ctx.ck) {   // posizione alta: corpo dritto dalla spalla alla caviglia sopra -> altezza della panca
      r.restore(); sideStraight(r, -4 * DEG); const ankle = r.P('LeftFoot'); ctx.ck = { a: -4 * DEG, N: r.P('Neck'), H: r.P('Hips'), AL: ankle, bench: ankle.y - 0.05 }; r.restore(); }
    const G = ctx.ck, { aim, spineTo, place, P, ik2, LP, LV, palm } = r; sideStraight(r, G.a);
    const H = G.H.clone().add(v3(0, -0.15 * (1 - k), 0)); spineTo(G.N.clone().sub(H).normalize(), v3(-Math.cos(G.a), Math.sin(G.a), 0)); place('Hips', H);
    const dL = G.AL.clone().sub(P('LeftUpLeg')).normalize(); aim('LeftUpLeg', 'LeftLeg', dL); aim('LeftLeg', 'LeftFoot', dL); aim('LeftFoot', 'LeftToeBase', v3(0.15, 0, 1));
    const hr = P('RightUpLeg'), dy = hr.y - 0.075, hz = Math.sqrt(Math.max(0.0001, ctx.L.thigh ** 2 - dy * dy)), kd = v3(0.45 * hz, -dy, 0.9 * hz).normalize();
    aim('RightUpLeg', 'RightLeg', kd); aim('RightLeg', 'RightFoot', v3(0.55, -0.02, -1)); aim('RightFoot', 'RightToeBase', v3(1, 0, 0.1));
    const fwd = v3(-0.1, 0, 1).normalize(); aim('RightArm', 'RightForeArm', v3(0, -1, 0)); aim('RightForeArm', 'RightHand', fwd); palm('Right', v3(0, -1, 0), fwd);
    const e = P('RightForeArm'); place('Hips', P('Hips').add(v3(-0.55 - e.x, 0.05 - e.y, -e.z)));
    ik2('LeftArm', 'LeftForeArm', 'LeftHand', P('LeftUpLeg').add(LP(0.13, 0.12, 0.01)), LV(0.35, 0.25, -1)); r.fingers('Left', 'relax');
    ctx.props.bench.set(G.AL.x - 0.02, G.bench, 0);
    void clamp;
  },
};

export const FLOOR = { bridge, bridge_single: bridgeSingle, plank, plank_knees: plankKnees, plank_rotation: plankRotation, side_plank: sidePlank, bird_dog: birdDog,
  clamshell: makeClam(false), clamshell_band: makeClam(true), side_leg_raise: sideLegRaise, adductor_squeeze: adductorSqueeze, copenhagen_knee: copenhagenKnee };
