// src/exercise3d/standing.js
// Esercizi in piedi: squat (anche con salita sulle punte, su una gamba, a parete), affondi (avanti, laterale),
// calf raises (varianti), equilibrio su una gamba, elastico (abduzione, cammino laterale), salti con atterraggio.
// Ogni consiglio riprende il "Come si fa" dell'app; la tecnica segue la fonte indicata.
import { DEG, clamp, lerp, sm, v3 } from './rig.js';
import { kf, measure } from './anim.js';

const FIFA = 'FIFA 11+ · Soligard et al., BMJ 2008', MYER = 'Myer et al., Strength Cond J 2014', DISTEFANO = 'Distefano et al., JOSPT 2009';
const SILBERNAGEL = 'Silbernagel et al., Am J Sports Med 2007', ALFREDSON = 'Alfredson et al., Am J Sports Med 1998';

// ------------------------------------------------------------------ basi comuni
// misure in piedi: altezza di caviglia e punta con il piede piatto, lunghezza del piede, quota del corpo con i piedi a terra
function stInit(r, ctx) {
  if (ctx.st) return ctx.st; measure(r, ctx);
  r.HOLD.position.y = 0.035 - r.lowestY(['LeftToeBase', 'RightToeBase']); r.upd();
  const fL = r.P('LeftFoot'), tL = r.P('LeftToeBase'), foot = fL.distanceTo(tL);
  ctx.st = { base: r.HOLD.position.y, ankY: fL.y, toeY: tL.y, foot, z0: fL.z, hipY: r.P('LeftUpLeg').y };
  r.HOLD.position.y = 0; r.upd(); return ctx.st;
}
// pianta un piede: (x, z) = caviglia col piede piatto, dir = verso delle punte, lift = tallone su (m; negativo = sotto il gradino),
// y = quota d'appoggio (gradino), up = piede staccato da terra (m)
function plant(r, ctx, S, f) {
  const st = ctx.st, d = (f.dir || v3(0, 0, 1)).clone().setY(0).normalize(), y0 = (f.y || 0) + (f.up || 0);
  const flatH = st.ankY - st.toeY, fh = Math.sqrt(Math.max(0, st.foot ** 2 - flatH ** 2));
  const toe = v3(f.x, y0 + st.toeY, f.z).addScaledVector(d, fh), h = flatH + (f.lift || 0), hz = Math.sqrt(Math.max(0, st.foot ** 2 - h * h));
  const ank = toe.clone().addScaledVector(d, -hz); ank.y = y0 + st.toeY + h;
  r.ik2(S + 'UpLeg', S + 'Leg', S + 'Foot', ank, f.pole || d.clone().add(v3(0, 0.05, 0)));
  r.aim(S + 'Foot', S + 'ToeBase', toe.clone().sub(r.P(S + 'Foot')));
}
const side = (S) => (S === 'Left' ? 1 : -1);   // in piedi: la sinistra del giocatore è +X
function handsOnHips(r) { for (const S of ['Left', 'Right']) { const o = side(S); r.ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', r.P(S + 'UpLeg').add(r.LP(0.135 * o, 0.12, -0.01)), r.LV(0.9 * o, 0.05, -0.55)); r.fingers(S, 'relax'); } }
function armsRelaxed(r, out = 0.12, fwd = 0.04) { for (const S of ['Left', 'Right']) { const o = side(S); r.aim(S + 'Arm', S + 'ForeArm', r.LV(out * o, -1, fwd)); r.aim(S + 'ForeArm', S + 'Hand', r.LV(out * 0.4 * o, -1, fwd + 0.14)); r.fingers(S, 'relax'); } }
function armsForward(r, f) { for (const S of ['Left', 'Right']) { const o = side(S); r.aim(S + 'Arm', S + 'ForeArm', r.LV(0.13 * o, -Math.cos(f), Math.sin(f))); r.aim(S + 'ForeArm', S + 'Hand', r.LV(0.06 * o, -Math.cos(f) + 0.12, Math.sin(f))); r.fingers(S, 'relax'); } }
const sway = (t, a = 0.012) => [a * (Math.sin(t * 1.7) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4), a * (Math.sin(t * 1.3 + 2) * 0.6 + Math.sin(t * 3.4) * 0.4)];

// ------------------------------------------------------------------ squat (Myer 2014) e squat con salita sulle punte (FIFA 11+)
// talloni alla larghezza delle spalle, punte avanti o in fuori al massimo di 10°, ginocchia sopra le punte, piedi interi a terra,
// busto il più dritto possibile, discesa lunga almeno il doppio della salita (2:1)
function squatBody(r, ctx, d, lift = 0) {
  const st = stInit(r, ctx), lean = 22 * d * DEG;
  r.HOLD.position.set(0, st.base - 0.2 * d + lift * 0.92, -0.11 * d);
  r.spineTo(r.LV(0, Math.cos(lean), Math.sin(lean)), r.LV(0, Math.cos(lean * 0.4), Math.sin(lean * 0.4)));
  for (const S of ['Left', 'Right']) { const o = side(S); plant(r, ctx, S, { x: 0.165 * o, z: st.z0, dir: v3(0.14 * o, 0, 0.99), lift, pole: v3(0.17 * o, 0, 1) }); }
  armsForward(r, lerp(12, 80, sm(d)) * DEG);
}
const squatUp = (down) => (down > 3 ? 1.5 : 1.2);
function squatDepth(t, down = 2.5) {
  const t1 = 0.7 + down, t2 = t1 + 0.4, t3 = t2 + squatUp(down);
  return kf(t, [[0.7, 0], [t1, 1], [t2, 1], [t3, 0]]);
}
const makeSquat = (down = 2.5) => ({
  id: 'squat', dur: 1.7 + down + squatUp(down),
  title: { it: 'Squat controllato', en: 'Controlled squat' },
  phases: [
    { a: 0, b: 0.7, it: 'Piedi alla larghezza delle spalle', en: 'Feet shoulder-width apart' },
    { a: 0.7, b: 0.7 + down, it: down > 3 ? 'Scendi in 3-4 secondi, ginocchia in linea con i piedi' : 'Scendi controllando: ginocchia in linea con i piedi', en: down > 3 ? 'Take 3-4 seconds down, knees in line with your toes' : 'Lower under control: knees in line with your toes' },
    { a: 0.7 + down, b: 1.1 + down, it: 'Fermati prima di sentire dolore', en: 'Stop before it hurts' },
    { a: 1.1 + down, b: 1.7 + down + squatUp(down), it: 'Risali controllato, senza scatti', en: 'Come back up under control, no jerking' },
  ],
  muscles: { a: ['quad_L', 'quad_R'], b: ['glute_L', 'glute_R'] },
  label: { it: 'Quadricipiti e glutei', en: 'Quads and glutes' },
  effort(t) { const d = squatDepth(t, down); return [0.25 + 0.75 * d, 0.12 + 0.6 * d]; },
  props: [], guides: true,
  cam: { yaw: 30, pitch: 8, target: [0, 0.88, -0.04], fov: 30 }, fit: [1.0, 1.86],
  source: MYER,
  pose(r, t, ctx) {
    const d = squatDepth(t, down); squatBody(r, ctx, d);
    if (ctx.guides) { const k = clamp(d * 3) * (t < 1.1 + down + squatUp(down) * 0.6 ? 1 : 0); for (const S of ['Left', 'Right']) ctx.guides.set(S, r.P(S + 'ToeBase'), r.P(S + 'Leg'), k); }
  },
});
const squatToes = {
  id: 'squat_toes', dur: 6.6,
  title: { it: 'Squat con salita sulle punte', en: 'Squat to toe raise' },
  phases: [
    { a: 0, b: 0.6, it: 'Piedi alla larghezza delle spalle', en: 'Feet shoulder-width apart' },
    { a: 0.6, b: 3.4, it: 'Scendi: ginocchia in linea con le punte dei piedi', en: 'Lower: knees in line with your toes' },
    { a: 3.4, b: 4.5, it: 'Risali', en: 'Come back up' },
    { a: 4.5, b: 5.6, it: '…e sali sulle punte', en: '…and rise onto your toes' },
    { a: 5.6, b: 6.6, it: 'Le ginocchia non cadono mai verso l\'interno', en: 'Your knees never cave inwards' },
  ],
  muscles: { a: ['quad_L', 'quad_R'], b: ['calf_L', 'calf_R'] },
  label: { it: 'Quadricipiti e polpacci', en: 'Quads and calves' },
  effort(t) { return [0.2 + 0.75 * kf(t, [[0.6, 0], [3.1, 1], [3.4, 1], [4.5, 0]]), 0.1 + 0.85 * kf(t, [[4.5, 0], [5.1, 1], [5.6, 1], [6.3, 0]])]; },
  props: [], guides: true,
  cam: { yaw: 32, pitch: 8, target: [0, 0.9, -0.04], fov: 30 }, fit: [1.0, 1.9],
  source: FIFA,
  pose(r, t, ctx) {
    const d = kf(t, [[0.6, 0], [3.1, 1], [3.4, 1], [4.5, 0]]), up = kf(t, [[4.5, 0], [5.1, 1], [5.6, 1], [6.3, 0]]);
    squatBody(r, ctx, d, 0.09 * up);
    if (ctx.guides) { const k = clamp(d * 3) * (t < 4.0 ? 1 : 0); for (const S of ['Left', 'Right']) ctx.guides.set(S, r.P(S + 'ToeBase'), r.P(S + 'Leg'), k); }
  },
};

// ------------------------------------------------------------------ squat su una gamba (single-limb squat, Distefano 2009)
function singleSquat(r, ctx, d, valgus = 0) {
  const st = stInit(r, ctx), lean = 18 * d * DEG;
  r.HOLD.position.set(-0.075, st.base - 0.16 * d, -0.08 * d);
  r.spineTo(r.LV(0, Math.cos(lean), Math.sin(lean)), r.LV(0, Math.cos(lean * 0.4), Math.sin(lean * 0.4)));
  plant(r, ctx, 'Left', { x: 0.07, z: st.z0, dir: v3(0.1, 0, 1), pole: v3(0.12 - 0.9 * valgus, 0, 1) });
  const hip = r.P('RightUpLeg');   // gamba libera: appena avanti, piede staccato
  r.aim('RightUpLeg', 'RightLeg', r.LV(-0.04, -Math.cos((14 + 30 * d) * DEG), Math.sin((14 + 30 * d) * DEG))); r.aim('RightLeg', 'RightFoot', r.LV(-0.03, -1, 0.05 - 0.15 * d)); r.aim('RightFoot', 'RightToeBase', r.LV(-0.1, -0.35, 1));
  void hip; armsForward(r, lerp(20, 75, sm(d)) * DEG);
}
const squatSingle = {
  id: 'squat_single', dur: 6.0,
  title: { it: 'Squat su una gamba', en: 'Single-leg squat' },
  phases: [
    { a: 0, b: 0.7, it: 'Su una gamba sola', en: 'On one leg' },
    { a: 0.7, b: 2.6, it: 'Scendi lentamente in un mini-squat', en: 'Lower slowly into a mini squat' },
    { a: 2.6, b: 3.0, it: 'Ginocchio allineato sopra il piede', en: 'Knee lined up over your foot' },
    { a: 3.0, b: 3.8, it: 'NO: ginocchio che cade verso l\'interno', en: 'NO: knee caving inwards', bad: true },
    { a: 3.8, b: 5.4, it: 'Riallinea e risali controllato', en: 'Line it up again and come up under control' },
    { a: 5.4, b: 6.0, it: 'Poi cambia gamba', en: 'Then switch legs' },
  ],
  muscles: { a: ['quad_L', 'glute_L'], b: ['gmed_L'] },
  label: { it: 'Quadricipite e gluteo', en: 'Quads and glutes' },
  effort(t) { const d = kf(t, [[0.7, 0], [2.6, 1], [4.3, 1], [5.4, 0]]); return [0.25 + 0.75 * d, 0.2 + 0.6 * d]; },
  props: [], guides: true,
  cam: { yaw: 20, pitch: 8, target: [0, 0.88, 0], fov: 30 }, fit: [0.95, 1.9],
  source: DISTEFANO,
  pose(r, t, ctx) {
    const d = kf(t, [[0.7, 0], [2.6, 1], [4.3, 1], [5.4, 0]]), v = kf(t, [[3.0, 0], [3.35, 1], [3.8, 1], [4.2, 0]]);
    singleSquat(r, ctx, d, v);
    if (ctx.guides) { ctx.guides.set('Left', r.P('LeftToeBase'), r.P('LeftLeg'), clamp(d * 3) * (t < 4.8 ? 1 : 0)); ctx.guides.set('Right', r.P('RightToeBase'), r.P('RightLeg'), 0); }
  },
};

// ------------------------------------------------------------------ squat a parete (isometria): schiena al muro, ginocchia 60-90° (o circa 60°)
const makeWallSit = (deg) => ({
  id: deg === 60 ? 'wall_sit_60' : 'wall_sit', dur: 6.0,
  title: { it: 'Squat isometrico a parete', en: 'Wall sit' },
  phases: [
    { a: 0, b: 0.7, it: 'Schiena contro il muro, piedi avanti', en: 'Back against the wall, feet forward' },
    { a: 0.7, b: 2.0, it: deg === 60 ? 'Scivola giù fino a ginocchia a circa 60°' : 'Scivola giù fino a ginocchia a 60-90°', en: deg === 60 ? 'Slide down until your knees are at about 60°' : 'Slide down until your knees are at 60-90°' },
    { a: 2.0, b: 4.6, it: 'Resta fermo, come seduto su una sedia invisibile', en: 'Hold still, as if sitting on an invisible chair' },
    { a: 4.6, b: 6.0, it: 'Risali piano. Se fa male, scendi di meno', en: 'Slide back up. If it hurts, go less deep' },
  ],
  muscles: { a: ['quad_L', 'quad_R'], b: ['glute_L', 'glute_R'] },
  label: { it: 'Quadricipiti', en: 'Quads' },
  effort(t) { const k = kf(t, [[0.7, 0], [2.0, 1], [4.6, 1], [5.7, 0]]); return [0.2 + 0.75 * k, 0.1 + 0.3 * k]; },
  props: ['wall'], cam: { yaw: -62, pitch: 8, target: [0, 0.8, 0.12], fov: 30 }, fit: [1.2, 1.85],
  source: 'Malliaras et al., Sports Med 2015',
  pose(r, t, ctx) {
    const st = stInit(r, ctx), L = ctx.L, k = kf(t, [[0.7, 0], [2.0, 1], [4.6, 1], [5.7, 0]]), th = lerp(14, deg, k) * DEG, thMax = deg * DEG;
    const zW = -0.16, zH = zW + 0.14, zA = zH + L.thigh * Math.sin(thMax) + 0.02, yK = st.ankY + L.shin, yH = yK + L.thigh * Math.cos(th);
    r.HOLD.position.set(0, 0, 0); const hipsNow = r.P('Hips'), hipJ = r.P('LeftUpLeg'); r.HOLD.position.set(0, yH - (hipJ.y - hipsNow.y) - hipsNow.y + 0, zH - hipsNow.z);
    r.spineTo(r.LV(0, 1, 0.02));
    for (const S of ['Left', 'Right']) { const o = side(S); plant(r, ctx, S, { x: 0.13 * o, z: zA, dir: v3(0.08 * o, 0, 1), pole: v3(0.1 * o, 0, 1) }); }
    for (const S of ['Left', 'Right']) { const o = side(S), kn = r.P(S + 'Leg'), hp = r.P(S + 'UpLeg'); r.ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', hp.lerp(kn, 0.7).add(v3(0.03 * o, 0.07, 0)), r.LV(0.6 * o, 0, -0.5)); r.fingers(S, 'relax'); }
    ctx.props.wall.set(0, zW - 0.04);
  },
});

// ------------------------------------------------------------------ affondo (standing lunge, Ekstrom 2007): un piede avanti e uno indietro
const lunge = {
  id: 'lunge', dur: 5.0,
  title: { it: 'Affondo', en: 'Lunge' },
  phases: [
    { a: 0, b: 0.7, it: 'Un piede avanti e uno indietro', en: 'One foot forward, one back' },
    { a: 0.7, b: 2.6, it: 'Scendi piegando entrambe le ginocchia', en: 'Lower by bending both knees' },
    { a: 2.6, b: 3.0, it: 'Fino a un angolo comodo, busto dritto', en: 'To a comfortable angle, chest up' },
    { a: 3.0, b: 4.4, it: 'Risali spingendo con la gamba avanti', en: 'Push back up with your front leg' },
    { a: 4.4, b: 5.0, it: 'Poi cambia gamba', en: 'Then switch legs' },
  ],
  muscles: { a: ['quad_L', 'glute_L'], b: ['quad_R'] },
  label: { it: 'Quadricipite e gluteo', en: 'Quads and glutes' },
  effort(t) { const d = kf(t, [[0.7, 0], [2.6, 1], [3.0, 1], [4.4, 0]]); return [0.25 + 0.75 * d, 0.15 + 0.45 * d]; },
  props: [], cam: { yaw: -68, pitch: 8, target: [0, 0.82, 0], fov: 30 }, fit: [1.3, 1.85],
  source: 'Ekstrom et al., JOSPT 2007',
  pose(r, t, ctx) {
    const st = stInit(r, ctx), d = kf(t, [[0.7, 0], [2.6, 1], [3.0, 1], [4.4, 0]]);
    r.HOLD.position.set(0, st.base - 0.05 - 0.27 * d, -0.03); r.spineTo(r.LV(0, 1, 0.03));
    plant(r, ctx, 'Left', { x: 0.1, z: st.z0 + 0.36, dir: v3(0.05, 0, 1), pole: v3(0.08, 0, 1) });
    plant(r, ctx, 'Right', { x: -0.1, z: st.z0 - 0.42, dir: v3(-0.03, 0, 1), lift: 0.095, pole: v3(0, -0.4, 1) });
    handsOnHips(r);
  },
};

// ------------------------------------------------------------------ affondo laterale: gambe larghe, bacino indietro, ginocchio sopra la caviglia
const lungeLateral = {
  id: 'lunge_lateral', dur: 6.2,
  title: { it: 'Affondo laterale', en: 'Lateral lunge' },
  phases: [
    { a: 0, b: 0.6, it: 'Gambe larghe, piedi ben piantati, punte avanti', en: 'Wide stance, feet flat, toes forward' },
    { a: 0.6, b: 1.9, it: 'Spingi il bacino indietro e piega un ginocchio', en: 'Push your hips back and bend one knee' },
    { a: 1.9, b: 2.4, it: 'Ginocchio sopra la caviglia, l\'altra gamba tesa', en: 'Knee over the ankle, other leg straight' },
    { a: 2.4, b: 3.4, it: 'Torna al centro', en: 'Back to the middle' },
    { a: 3.4, b: 4.7, it: 'Ora dall\'altro lato', en: 'Now the other side' },
    { a: 4.7, b: 5.2, it: 'Piede ben piantato, senza cedere verso l\'interno', en: 'Foot planted, not rolling inwards' },
    { a: 5.2, b: 6.2, it: 'Torna al centro', en: 'Back to the middle' },
  ],
  muscles: { a: ['quad_L', 'glute_L', 'add_R'], b: ['quad_R', 'glute_R', 'add_L'] }, sameColor: true,
  label: { it: 'Quadricipiti, glutei e adduttori', en: 'Quads, glutes and adductors' },
  effort(t) { const s = kf(t, [[0.6, 0], [1.9, 1], [2.4, 1], [3.4, 0], [4.7, -1], [5.2, -1], [6.2, 0]]); return [0.15 + 0.8 * Math.max(0, s), 0.15 + 0.8 * Math.max(0, -s)]; },
  props: [], cam: { yaw: 12, pitch: 8, target: [0, 0.8, 0], fov: 30 }, fit: [1.5, 1.85],
  source: 'SHRed, University of Calgary',
  pose(r, t, ctx) {
    const st = stInit(r, ctx), s = kf(t, [[0.6, 0], [1.9, 1], [2.4, 1], [3.4, 0], [4.7, -1], [5.2, -1], [6.2, 0]]), a = Math.abs(s);
    r.HOLD.position.set(0.24 * s, st.base - 0.05 - 0.2 * a, -0.09 * a); r.spineTo(r.LV(-0.06 * s, 1, 0.38 * a));
    for (const S of ['Left', 'Right']) { const o = side(S); plant(r, ctx, S, { x: 0.43 * o, z: st.z0, dir: v3(0.04 * o, 0, 1), pole: v3(0.3 * o, 0, 1) }); }
    for (const S of ['Left', 'Right']) { const o = side(S); r.ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', r.P('Spine2').add(r.LP(0.03 * o, 0.0, 0.3)), r.LV(0.7 * o, -0.6, 0)); r.fingers(S, 'grip'); }
  },
};

// ------------------------------------------------------------------ calf raises (Silbernagel 2007; eccentrici sul gradino: Alfredson 1998)
// kind: 'both' (due gambe), 'support' (mani al muro), 'ecc' (su con due, giù con una in 3-4 s), 'ecc_step' (sul gradino, tallone sotto),
// 'ecc_bent' (come ecc_step con il ginocchio piegato), 'fast' (su veloce, giù controllato)
const makeCalf = (kind) => {
  const ecc = kind.startsWith('ecc'), step = kind === 'ecc_step' || kind === 'ecc_bent', bent = kind === 'ecc_bent';
  const dur = ecc ? 6.6 : kind === 'fast' ? 3.6 : 4.8;
  const phases = ecc ? [
    { a: 0, b: 0.6, it: step ? 'Avampiedi sul bordo del gradino' : 'In piedi, piedi alla larghezza delle anche', en: step ? 'Balls of your feet on the edge of a step' : 'Standing, feet hip-width apart' },
    { a: 0.6, b: 1.5, it: 'Sali sulle punte con tutte e due le gambe', en: 'Rise onto your toes with both legs' },
    { a: 1.5, b: 2.1, it: 'Sposta il peso su una gamba sola', en: 'Shift your weight onto one leg' },
    { a: 2.1, b: 5.4, it: bent ? 'Scendi in 3-4 secondi con il ginocchio piegato' : step ? 'Scendi in 3-4 secondi, tallone appena sotto il gradino' : 'Scendi lentamente, in 3-4 secondi', en: bent ? 'Lower over 3-4 seconds with your knee bent' : step ? 'Lower over 3-4 seconds, heel just below the step' : 'Lower slowly, over 3-4 seconds' },
    { a: 5.4, b: 6.6, it: 'Appoggia l\'altro piede e ripeti', en: 'Put the other foot down and repeat' },
  ] : kind === 'fast' ? [
    { a: 0, b: 0.5, it: 'In piedi, piedi alla larghezza delle anche', en: 'Standing, feet hip-width apart' },
    { a: 0.5, b: 0.9, it: 'Su sulle punte il più velocemente possibile', en: 'Up onto your toes as fast as you can' },
    { a: 0.9, b: 2.4, it: 'Giù controllato', en: 'Down under control' },
    { a: 2.4, b: 3.6, it: 'E ripeti con ritmo', en: 'And repeat with rhythm' },
  ] : [
    { a: 0, b: 0.6, it: kind === 'support' ? 'Mani appoggiate al muro, piedi alla larghezza delle anche' : 'In piedi, piedi alla larghezza delle anche', en: kind === 'support' ? 'Hands on the wall, feet hip-width apart' : 'Standing, feet hip-width apart' },
    { a: 0.6, b: 1.5, it: 'Sali sulle punte il più possibile', en: 'Rise onto your toes as high as you can' },
    { a: 1.5, b: 1.9, it: 'Su con tutte e due le gambe', en: 'Up with both legs' },
    { a: 1.9, b: 4.8, it: 'Scendi lentamente, in 2-3 secondi', en: 'Lower slowly, over 2-3 seconds' },
  ];
  const upK = ecc ? [[0.6, 0], [1.5, 1], [2.1, 1], [5.4, 0]] : kind === 'fast' ? [[0.5, 0], [0.85, 1], [1.0, 1], [2.4, 0], [2.5, 0], [2.85, 1], [3.0, 1], [3.6, 0.3]] : [[0.6, 0], [1.5, 1], [1.9, 1], [4.4, 0]];
  return {
    id: 'calf_' + kind, dur,
    title: { it: ecc ? 'Calf raise eccentrico' : 'Calf raise', en: ecc ? 'Eccentric calf raise' : 'Calf raise' },
    phases,
    muscles: { a: ecc ? ['calf_L'] : ['calf_L', 'calf_R'], b: ecc ? ['calf_R'] : [] }, sameColor: true,
    label: { it: bent ? 'Polpaccio (soleo)' : 'Polpacci', en: bent ? 'Calf (soleus)' : 'Calves' },
    effort(t) { const u = kf(t, upK); if (!ecc) return [0.2 + 0.75 * u, 0]; const one = kf(t, [[1.5, 0], [2.1, 1], [5.4, 1], [6.1, 0]]); return [0.2 + 0.75 * Math.max(u, one * 0.85), (0.2 + 0.7 * u) * (1 - one)]; },
    props: step ? ['step'] : kind === 'support' ? ['wall'] : [], cam: { yaw: -132, pitch: 9, target: [0, 0.9, 0.02], fov: 30 }, fit: [1.0, 1.95],
    source: step ? ALFREDSON : SILBERNAGEL,
    pose(r, t, ctx) {
      const st = stInit(r, ctx), u = kf(t, upK), one = ecc ? kf(t, [[1.5, 0], [2.1, 1], [5.4, 1], [6.1, 0]]) : 0, y = step ? 0.16 : 0;
      const liftMax = 0.1, low = step ? -0.045 : 0, liftL = lerp(low, liftMax, u), kneeB = bent ? 22 * DEG * one : 0;
      r.HOLD.position.set(0.04 * one, st.base + y + liftL * 0.92 - (bent ? 0.06 * one : 0), 0);
      r.spineTo(r.LV(-0.02 * one, 1, 0.02));
      plant(r, ctx, 'Left', { x: 0.11, z: st.z0, y, lift: liftL, dir: v3(0.05, 0, 1), pole: v3(0.05, 0, 1) });
      if (ecc && one > 0.01) {   // l'altro piede si stacca e resta sollevato dietro
        r.aim('RightUpLeg', 'RightLeg', r.LV(-0.03, -1, lerp(0, -0.12, one))); r.aim('RightLeg', 'RightFoot', r.LV(0, -Math.cos(lerp(0, 70, one) * DEG), -Math.sin(lerp(0, 70, one) * DEG))); r.aim('RightFoot', 'RightToeBase', r.LV(0, -0.6, 0.8));
        if (one < 0.999) { const A = r.snap(); plant(r, ctx, 'Right', { x: -0.11, z: st.z0, y, lift: liftL, dir: v3(-0.05, 0, 1) }); const B = r.snap(); r.blend(B, A, one); }
      } else plant(r, ctx, 'Right', { x: -0.11, z: st.z0, y, lift: liftL, dir: v3(-0.05, 0, 1) });
      if (kind === 'support') { for (const S of ['Left', 'Right']) { const o = side(S); r.ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', v3(0.2 * o, 1.3 + liftL * 0.9, 0.42), v3(0.6 * o, -0.6, 0)); r.palm(S, v3(0, 0, -1), v3(0, 1, 0)); r.fingers(S, 'flat'); } ctx.props.wall.set(0, 0.5); }
      else handsOnHips(r);
      if (step) ctx.props.step.set(0, st.z0 + 0.14, 0.16, 0.6, 0.34);
    },
  };
};

// ------------------------------------------------------------------ equilibrio su una gamba: ginocchio leggermente piegato, sguardo avanti
// kind: 'plain', 'ball' (palla da una mano all'altra, FIFA 11+), 'pad' (cuscino instabile)
const makeBalance = (kind) => ({
  id: kind === 'plain' ? 'balance' : 'balance_' + kind, dur: 6.0,
  title: { it: 'Equilibrio su una gamba', en: 'Single-leg balance' },
  phases: kind === 'ball' ? [
    { a: 0, b: 1.0, it: 'Su una gamba sola, ginocchio morbido', en: 'On one leg, soft knee' },
    { a: 1.0, b: 4.0, it: 'Passa la palla da una mano all\'altra', en: 'Pass the ball from hand to hand' },
    { a: 4.0, b: 6.0, it: 'Ginocchio stabile, sguardo avanti', en: 'Knee steady, eyes forward' },
  ] : [
    { a: 0, b: 1.0, it: kind === 'pad' ? 'Su una gamba sola sopra il cuscino' : 'Su una gamba sola, ginocchio leggermente piegato', en: kind === 'pad' ? 'On one leg on the cushion' : 'On one leg, knee slightly bent' },
    { a: 1.0, b: 3.5, it: 'Sguardo fisso avanti, non giù verso il piede', en: 'Eyes fixed ahead, not down at your foot' },
    { a: 3.5, b: 6.0, it: 'Ginocchio stabile, senza torsioni', en: 'Knee steady, no twisting' },
  ],
  muscles: { a: ['calf_L'], b: ['gmed_L'] },
  label: { it: 'Caviglia, polpaccio e anca', en: 'Ankle, calf and hip' },
  effort(t) { return [0.35 + 0.15 * Math.sin(t * 2.3), 0.3 + 0.1 * Math.sin(t * 1.7 + 1)]; },
  props: kind === 'pad' ? ['pad'] : kind === 'ball' ? ['ball'] : [], cam: { yaw: 28, pitch: 7, target: [0, 0.9, 0], fov: 30 }, fit: [0.95, 1.9],
  source: kind === 'ball' ? FIFA : 'Vuurberg et al., Br J Sports Med 2018',
  pose(r, t, ctx) {
    const st = stInit(r, ctx), y = kind === 'pad' ? 0.07 : 0, [sx, sz] = sway(t, kind === 'pad' ? 0.02 : 0.012);
    r.HOLD.position.set(-0.07 + sx, st.base + y - 0.035, sz);
    r.spineTo(r.LV(-sx * 2, 1, 0.02 + sz));
    plant(r, ctx, 'Left', { x: 0.07, z: st.z0, y, dir: v3(0.08, 0, 1), pole: v3(0.1, 0, 1) });
    r.aim('RightUpLeg', 'RightLeg', r.LV(-0.03, -1, 0.12)); r.aim('RightLeg', 'RightFoot', r.LV(0, -Math.cos(75 * DEG), -Math.sin(75 * DEG))); r.aim('RightFoot', 'RightToeBase', r.LV(0, -0.55, 0.85));
    if (kind === 'ball') {   // palla da una mano all'altra davanti al petto
      const ph = ((t - 1.0) / 1.5) % 2, pass = t < 1.0 ? 0 : (ph < 1 ? sm(ph) : 1 - sm(ph - 1)), c = r.P('Spine2').add(r.LP(0, -0.05, 0.36));
      const hold = (S) => c.clone().add(r.LP(0.17 * side(S), 0, 0));
      for (const S of ['Left', 'Right']) { r.ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', hold(S), r.LV(0.6 * side(S), -0.7, 0)); r.palm(S, r.LV(-side(S), 0.3, 0), r.LV(0, 0.2, 1)); r.fingers(S, 'grip'); }
      const from = hold('Right'), to = hold('Left'), bp = from.clone().lerp(to, pass); bp.y += Math.sin(Math.PI * (ph < 1 ? sm(ph) : sm(ph - 1))) * 0.12 * (t < 1 ? 0 : 1);
      ctx.props.ball.set(bp.add(r.LP(0, 0.02, 0.03)), 0.09);
    } else armsRelaxed(r, 0.22, 0.06);
    if (kind === 'pad') ctx.props.pad.set(0.07, st.z0 + 0.05);
  },
});

// ------------------------------------------------------------------ elastico alle caviglie: abduzione in piedi e cammino laterale (Distefano 2009)
function anklesBand(r, ctx) {
  if (!ctx.props.band) return; const a = r.P('LeftFoot').add(v3(0, 0.06, 0)), b = r.P('RightFoot').add(v3(0, 0.06, 0));
  ctx.props.band.set([a.clone().add(v3(0.02, 0, 0.045)), b.clone().add(v3(-0.02, 0, 0.045)), b.clone().add(v3(-0.02, 0, -0.045)), a.clone().add(v3(0.02, 0, -0.045))], 0.009, true);
}
const bandAbduction = {
  id: 'band_abduction', dur: 5.4,
  title: { it: 'Abduzione con elastico', en: 'Banded hip abduction' },
  phases: [
    { a: 0, b: 0.6, it: 'Elastico attorno alle caviglie, mani sui fianchi', en: 'Band around your ankles, hands on hips' },
    { a: 0.6, b: 1.7, it: 'Allontana la gamba di lato', en: 'Move your leg out to the side' },
    { a: 1.7, b: 2.3, it: 'Busto dritto e fermo', en: 'Chest up and still' },
    { a: 2.3, b: 3.6, it: 'Torna piano', en: 'Come back slowly' },
    { a: 3.6, b: 5.4, it: 'Poi cambia gamba', en: 'Then switch legs' },
  ],
  muscles: { a: ['gmed_R', 'gmed_L'], b: [] },
  label: { it: 'Gluteo medio', en: 'Gluteus medius' },
  effort(t) { const k = kf(t, [[0.6, 0], [1.7, 1], [2.3, 1], [3.6, 0]]); return [0.25 + 0.7 * k, 0]; },
  props: ['band'], cam: { yaw: 8, pitch: 8, target: [0, 0.85, 0], fov: 30 }, fit: [1.0, 1.9],
  source: 'Willy et al., JOSPT 2019',
  pose(r, t, ctx) {
    const st = stInit(r, ctx), k = kf(t, [[0.6, 0], [1.7, 1], [2.3, 1], [3.6, 0]]), b = 26 * k * DEG;
    r.HOLD.position.set(0.04 * k, st.base - 0.02, 0); r.spineTo(r.LV(0, 1, 0.02));
    plant(r, ctx, 'Left', { x: 0.1, z: st.z0, dir: v3(0.08, 0, 1) });
    const d = r.LV(-Math.sin(b), -Math.cos(b), 0.02); r.aim('RightUpLeg', 'RightLeg', d); r.aim('RightLeg', 'RightFoot', d); r.aim('RightFoot', 'RightToeBase', r.LV(-0.06, -0.3, 1));
    if (k < 0.05) plant(r, ctx, 'Right', { x: -0.1, z: st.z0, dir: v3(-0.08, 0, 1) });
    handsOnHips(r); anklesBand(r, ctx);
  },
};
const bandWalk = {
  id: 'band_walk', dur: 6.0,
  title: { it: 'Cammino laterale con elastico', en: 'Lateral band walk' },
  phases: [
    { a: 0, b: 0.6, it: 'Elastico alle caviglie, leggero mezzo-squat', en: 'Band at your ankles, slight half squat' },
    { a: 0.6, b: 3.0, it: 'Passi laterali: l\'elastico resta sempre teso', en: 'Side steps: keep the band tight all the time' },
    { a: 3.0, b: 6.0, it: 'Torna indietro allo stesso modo', en: 'Come back the same way' },
  ],
  muscles: { a: ['gmed_L', 'gmed_R'], b: ['glute_L', 'glute_R'] },
  label: { it: 'Gluteo medio', en: 'Gluteus medius' },
  effort(t) { return [0.55 + 0.25 * Math.abs(Math.sin(t * 2.6)), 0.35]; },
  props: ['band'], cam: { yaw: 10, pitch: 8, target: [-0.3, 0.78, 0], fov: 30 }, fit: [1.6, 1.8],
  source: DISTEFANO,
  pose(r, t, ctx) {
    const st = stInit(r, ctx);
    // piedi: il destro apre, il sinistro segue (mai uniti); due coppie di passi verso destra e ritorno
    const R = kf(t, [[0.7, -0.15], [1.05, -0.45], [1.5, -0.45], [1.85, -0.75], [3.5, -0.75], [3.85, -0.45], [4.3, -0.45], [4.65, -0.15]]);
    const Lx = kf(t, [[1.1, 0.15], [1.45, -0.15], [1.9, -0.15], [2.25, -0.45], [3.1, -0.45], [3.45, -0.15], [3.9, -0.15], [4.25, 0.15]]);
    const lift = (a, b) => (t > a && t < b ? Math.sin(Math.PI * (t - a) / (b - a)) * 0.05 : 0);
    const upR = lift(0.7, 1.05) + lift(1.5, 1.85) + lift(3.5, 3.85) + lift(4.3, 4.65), upL = lift(1.1, 1.45) + lift(1.9, 2.25) + lift(3.1, 3.45) + lift(3.9, 4.25);
    const sq = kf(t, [[0, 0], [0.6, 1], [5.4, 1], [6.0, 0]]);
    r.HOLD.position.set((R + Lx) / 2, st.base - 0.09 * sq, -0.05 * sq); r.spineTo(r.LV(0, 1, 0.2 * sq));
    plant(r, ctx, 'Right', { x: R, z: st.z0, dir: v3(-0.05, 0, 1), up: upR, pole: v3(-0.2, 0, 1) }); plant(r, ctx, 'Left', { x: Lx, z: st.z0, dir: v3(0.05, 0, 1), up: upL, pole: v3(0.2, 0, 1) });
    handsOnHips(r); anklesBand(r, ctx);
  },
};

// ------------------------------------------------------------------ salti con atterraggio morbido (FIFA 11+): su, atterra sugli avampiedi, ginocchia piegate e in linea, fermati
const jumpLand = {
  id: 'jump_land', dur: 3.6,
  title: { it: 'Salto con atterraggio morbido', en: 'Jump with soft landing' },
  phases: [
    { a: 0, b: 0.6, it: 'Piedi alla larghezza delle anche', en: 'Feet hip-width apart' },
    { a: 0.6, b: 1.25, it: 'Piega un po\' le ginocchia e salta', en: 'Bend your knees a little and jump' },
    { a: 1.25, b: 2.2, it: 'Atterra sugli avampiedi, ginocchia piegate e in linea', en: 'Land on the balls of your feet, knees bent and in line' },
    { a: 2.2, b: 3.6, it: 'Fermati un attimo prima del salto successivo', en: 'Pause for a moment before the next jump' },
  ],
  muscles: { a: ['quad_L', 'quad_R'], b: ['calf_L', 'calf_R'] },
  label: { it: 'Quadricipiti e polpacci', en: 'Quads and calves' },
  effort(t) { const e = kf(t, [[0.6, 0.2], [0.95, 0.8], [1.1, 1], [1.25, 0.3], [1.55, 0.3], [1.75, 1], [2.3, 0.6], [3.0, 0.2]]); return [e, e * 0.8]; },
  props: [], guides: true, cam: { yaw: 28, pitch: 8, target: [0, 0.95, 0], fov: 30 }, fit: [1.05, 2.05],
  source: FIFA,
  pose(r, t, ctx) {
    const st = stInit(r, ctx), T0 = 1.1, TF = 0.32, h = 0.12;
    const air = t > T0 && t < T0 + TF ? 4 * h * ((t - T0) / TF) * (1 - (t - T0) / TF) : 0;
    const dip = kf(t, [[0.6, 0], [0.95, 1], [1.1, 0], [T0 + TF, 0], [T0 + TF + 0.22, 1.25], [2.4, 1.1], [3.2, 0]]);
    const lift = (t > 0.95 && t < T0 + TF + 0.12) ? kf(t, [[0.95, 0], [1.1, 1], [T0 + TF, 1], [T0 + TF + 0.12, 0]]) * 0.1 : 0;
    const d = dip * 0.75, lean = 20 * d * DEG;
    r.HOLD.position.set(0, st.base - 0.16 * d + air + lift * 0.9, -0.08 * d); r.spineTo(r.LV(0, Math.cos(lean), Math.sin(lean)), r.LV(0, Math.cos(lean * 0.4), Math.sin(lean * 0.4)));
    for (const S of ['Left', 'Right']) { const o = side(S); plant(r, ctx, S, { x: 0.13 * o, z: st.z0, dir: v3(0.1 * o, 0, 1), up: air, lift, pole: v3(0.12 * o, 0, 1) }); }
    const sw = kf(t, [[0.6, 10], [0.95, -35], [1.15, 100], [T0 + TF, 60], [1.8, 55], [3.2, 12]]) * DEG; armsForward(r, sw);
    if (ctx.guides) for (const S of ['Left', 'Right']) ctx.guides.set(S, r.P(S + 'ToeBase'), r.P(S + 'Leg'), t > 1.5 && t < 2.9 ? 1 : 0);
  },
};

// ------------------------------------------------------------------ gradino
// percorso di un piede: chiavi [t, x, y, z]; fra due posizioni diverse il piede sale con un piccolo arco
function fpath(t, keys, arc = 0.07) {
  if (t <= keys[0][0]) return v3(keys[0][1], keys[0][2], keys[0][3]);
  for (let i = 1; i < keys.length; i++) { const [t1, ...b] = keys[i], [t0, ...a] = keys[i - 1]; if (t <= t1) {
    const u = sm((t - t0) / Math.max(1e-6, t1 - t0)), p = v3(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u));
    if (a[0] !== b[0] || a[1] !== b[1] || a[2] !== b[2]) p.y += Math.sin(Math.PI * u) * arc; return p; } }
  const k = keys[keys.length - 1]; return v3(k[1], k[2], k[3]);
}
const STEP_H = 0.2;
const stepUp = {
  id: 'step_up', dur: 6.4,
  title: { it: 'Step-up', en: 'Step-up' },
  phases: [
    { a: 0, b: 0.6, it: 'Davanti a un gradino basso', en: 'In front of a low step' },
    { a: 0.6, b: 1.2, it: 'Un piede sul gradino', en: 'One foot on the step' },
    { a: 1.2, b: 2.5, it: 'Spingi attraverso il tallone, non sulla punta', en: 'Push through your heel, not your toes' },
    { a: 2.5, b: 3.4, it: 'Su, in piedi sul gradino', en: 'Up, standing on the step' },
    { a: 3.4, b: 5.1, it: 'Scendi controllando la discesa', en: 'Step down under control' },
    { a: 5.1, b: 6.4, it: 'Poi cambia gamba', en: 'Then switch legs' },
  ],
  muscles: { a: ['quad_L', 'glute_L'], b: ['quad_R'] },
  label: { it: 'Quadricipite e gluteo', en: 'Quads and glutes' },
  effort(t) { return [0.2 + 0.8 * kf(t, [[1.1, 0], [1.8, 1], [2.5, 0.5], [3.4, 0.5], [4.1, 0.9], [5.1, 0.2]]), 0.15]; },
  props: ['step'], cam: { yaw: -58, pitch: 9, target: [0, 0.95, 0.15], fov: 30 }, fit: [1.25, 2.2],
  source: 'Ekstrom et al., JOSPT 2007',
  pose(r, t, ctx) {
    const st = stInit(r, ctx), z0 = st.z0, zs = z0 + 0.34;
    const fl = fpath(t, [[0.6, 0.1, 0, z0], [1.1, 0.1, STEP_H, zs], [4.6, 0.1, STEP_H, zs], [5.1, 0.1, 0, z0]]);
    const fr = fpath(t, [[1.9, -0.1, 0, z0], [2.5, -0.1, STEP_H, zs], [3.4, -0.1, STEP_H, zs], [4.1, -0.1, 0, z0]]);
    const up = kf(t, [[1.15, 0], [2.35, 1], [3.4, 1], [4.1, 0.25], [4.6, 0.25], [5.1, 0]]), fw = kf(t, [[0.9, 0], [1.4, 1], [4.6, 1], [5.1, 0]]);
    const lean = kf(t, [[1.1, 0], [1.6, 12], [2.4, 3], [3.4, 3], [3.9, 8], [5.1, 0]]) * DEG;
    r.HOLD.position.set(0, st.base - 0.045 * Math.sin(Math.PI * clamp(up * 1.0)) + STEP_H * up, 0.3 * fw - 0.03); r.spineTo(r.LV(0, Math.cos(lean), Math.sin(lean)));
    plant(r, ctx, 'Left', { x: fl.x, z: fl.z, y: fl.y, dir: v3(0.05, 0, 1), pole: v3(0.06, 0, 1) }); plant(r, ctx, 'Right', { x: fr.x, z: fr.z, y: fr.y, dir: v3(-0.05, 0, 1), pole: v3(-0.06, 0, 1) });
    armsRelaxed(r, 0.14, 0.05); ctx.props.step.set(0, zs + 0.02, STEP_H, 0.62, 0.36);
  },
};
// discesa davanti (tallone che sfiora), di lato, oppure eccentrica (giù con una gamba, su con l'altra)
const makeStepDown = (kind) => ({
  id: kind === 'front' ? 'step_down' : 'step_down_' + kind, dur: kind === 'ecc' ? 6.0 : 6.0,
  title: { it: kind === 'ecc' ? 'Discesa lenta dal gradino' : kind === 'lat' ? 'Step-down laterale' : 'Step-down', en: kind === 'ecc' ? 'Slow eccentric step-down' : kind === 'lat' ? 'Lateral step-down' : 'Step-down' },
  phases: kind === 'ecc' ? [
    { a: 0, b: 0.6, it: 'In piedi su un gradino basso', en: 'Standing on a low step' },
    { a: 0.6, b: 2.8, it: 'Scendi lentamente con una gamba: frena con il quadricipite', en: 'Lower slowly on one leg: brake with your thigh' },
    { a: 2.8, b: 3.4, it: 'Appoggia anche l\'altro piede', en: 'Bring the other foot down too' },
    { a: 3.4, b: 5.2, it: 'Risali con l\'altra gamba', en: 'Step back up with the other leg' },
    { a: 5.2, b: 6.0, it: 'E ripeti', en: 'And repeat' },
  ] : [
    { a: 0, b: 0.6, it: 'Su un gradino basso, su una gamba', en: 'On a low step, on one leg' },
    { a: 0.6, b: 2.6, it: kind === 'lat' ? 'Scendi di lato, lentamente: l\'altro piede sfiora il pavimento' : 'Scendi lentamente: l\'altro tallone sfiora il pavimento', en: kind === 'lat' ? 'Lower sideways, slowly: the other foot just touches the floor' : 'Lower slowly: the other heel just touches the floor' },
    { a: 2.6, b: 3.0, it: 'Ginocchio allineato con il piede', en: 'Knee lined up with your foot' },
    { a: 3.0, b: 3.7, it: 'NO: ginocchio che cade verso l\'interno', en: 'NO: knee caving inwards', bad: true },
    { a: 3.7, b: 5.2, it: 'Riallinea e risali', en: 'Line it up and come back up' },
    { a: 5.2, b: 6.0, it: 'Conta la lentezza, non la velocità', en: 'Slow counts, not fast' },
  ],
  muscles: { a: ['quad_L', 'glute_L'], b: kind === 'ecc' ? ['quad_R'] : ['gmed_L'] },
  label: { it: 'Quadricipite e gluteo', en: 'Quads and glutes' },
  effort(t) { if (kind === 'ecc') return [0.25 + 0.75 * kf(t, [[0.6, 0.2], [1.6, 0.9], [2.8, 1], [3.4, 0.3], [5.2, 0.3]]), 0.15 + 0.7 * kf(t, [[3.4, 0], [4.2, 1], [5.2, 0.2]])];
    const d = kf(t, [[0.6, 0], [2.6, 1], [4.1, 1], [5.2, 0]]); return [0.25 + 0.75 * d, 0.2 + 0.6 * d]; },
  props: ['step'], guides: kind !== 'ecc', cam: kind === 'lat' ? { yaw: 6, pitch: 9, target: [-0.1, 0.95, 0], fov: 30 } : { yaw: -55, pitch: 9, target: [0, 0.95, 0.12], fov: 30 }, fit: [1.25, 2.2],
  source: 'Willy et al., JOSPT 2019',
  pose(r, t, ctx) {
    const st = stInit(r, ctx), z0 = st.z0;
    if (kind === 'ecc') {
      const fr = fpath(t, [[0.6, -0.1, STEP_H, z0], [2.8, -0.1, 0, z0 + 0.42], [3.6, -0.1, 0, z0 + 0.42], [4.4, -0.1, STEP_H, z0], [5.6, -0.1, STEP_H, z0]], 0.05);
      const fl = fpath(t, [[2.8, 0.1, STEP_H, z0], [3.4, 0.1, 0, z0 + 0.42], [4.5, 0.1, 0, z0 + 0.42], [5.2, 0.1, STEP_H, z0]], 0.05);
      const down = kf(t, [[0.6, 0], [2.8, 1], [3.4, 1], [4.4, 0.4], [5.2, 0]]), fwd = kf(t, [[0.6, 0], [2.8, 0.7], [3.4, 1], [4.4, 0.5], [5.2, 0]]);
      r.HOLD.position.set(0, st.base + STEP_H - STEP_H * down - 0.04 * Math.sin(Math.PI * down), 0.4 * fwd); r.spineTo(r.LV(0, 1, 0.12 * Math.sin(Math.PI * down)));
      plant(r, ctx, 'Right', { x: fr.x, z: fr.z, y: fr.y, dir: v3(-0.05, 0, 1), pole: v3(-0.05, 0, 1) }); plant(r, ctx, 'Left', { x: fl.x, z: fl.z, y: fl.y, dir: v3(0.05, 0, 1), pole: v3(0.06, 0, 1) });
      armsRelaxed(r, 0.16, 0.05); ctx.props.step.set(0, z0 + 0.02, STEP_H, 0.62, 0.36); return;
    }
    const d = kf(t, [[0.6, 0], [2.6, 1], [4.1, 1], [5.2, 0]]), v = kf(t, [[3.0, 0], [3.3, 1], [3.7, 1], [4.0, 0]]), lean = 14 * d * DEG;
    r.HOLD.position.set(kind === 'lat' ? 0.06 * d - 0.07 : -0.07, st.base + STEP_H - 0.025 - 0.21 * d, kind === 'lat' ? -0.05 * d : 0.02 - 0.04 * d);
    r.spineTo(r.LV(kind === 'lat' ? -0.08 * d : 0, Math.cos(lean), Math.sin(lean)));
    plant(r, ctx, 'Left', { x: 0.07, z: z0, y: STEP_H, dir: v3(0.08, 0, 1), pole: v3(0.1 - 0.9 * v, 0, 1) });
    const tgt = kind === 'lat' ? v3(-0.36, lerp(STEP_H + 0.1, st.ankY + 0.01, d), z0 + 0.02) : v3(-0.08, lerp(STEP_H + 0.1, st.ankY + 0.015, d), z0 + 0.3);
    r.ik2('RightUpLeg', 'RightLeg', 'RightFoot', tgt, r.LV(-0.1, 0.1, 1)); r.aim('RightFoot', 'RightToeBase', kind === 'lat' ? r.LV(-0.15, -0.35, 1) : r.LV(-0.05, 0.25, 1));
    armsForward(r, lerp(15, 55, d) * DEG); ctx.props.step.set(0.03, z0 + 0.03, STEP_H, 0.36, 0.42);
    if (ctx.guides) { ctx.guides.set('Left', r.P('LeftToeBase'), r.P('LeftLeg'), clamp(d * 3) * (t < 4.8 ? 1 : 0)); ctx.guides.set('Right', r.P('RightToeBase'), r.P('RightLeg'), 0); }
  },
});
// flessori dell'anca: elastico dalla caviglia a un punto fisso dietro, ginocchio verso il petto
const hipFlexBand = {
  id: 'hip_flexion_band', dur: 5.0,
  title: { it: 'Flessori dell\'anca con elastico', en: 'Banded hip flexion' },
  phases: [
    { a: 0, b: 0.6, it: 'Elastico alla caviglia, agganciato dietro', en: 'Band on your ankle, anchored behind you' },
    { a: 0.6, b: 1.8, it: 'Solleva il ginocchio verso il petto', en: 'Lift your knee toward your chest' },
    { a: 1.8, b: 2.3, it: 'Contro la resistenza, in modo controllato', en: 'Against the band, under control' },
    { a: 2.3, b: 3.8, it: 'Scendi piano', en: 'Lower slowly' },
    { a: 3.8, b: 5.0, it: 'Poi cambia gamba', en: 'Then switch legs' },
  ],
  muscles: { a: ['hipflex_R'], b: [] },
  label: { it: 'Flessori dell\'anca', en: 'Hip flexors' },
  effort(t) { return [0.2 + 0.8 * kf(t, [[0.6, 0], [1.8, 1], [2.3, 1], [3.8, 0]]), 0]; },
  props: ['band', 'post'], cam: { yaw: -70, pitch: 9, target: [0, 0.85, -0.1], fov: 30 }, fit: [1.3, 1.9],
  pose(r, t, ctx) {
    const st = stInit(r, ctx), k = kf(t, [[0.6, 0], [1.8, 1], [2.3, 1], [3.8, 0]]), hf = lerp(4, 88, k) * DEG, kn = lerp(4, 88, k) * DEG;
    r.HOLD.position.set(-0.07, st.base - 0.02, 0); r.spineTo(r.LV(0, 1, 0.03));
    plant(r, ctx, 'Left', { x: 0.07, z: st.z0, dir: v3(0.08, 0, 1), pole: v3(0.1, 0, 1) });
    r.aim('RightUpLeg', 'RightLeg', r.LV(-0.03, -Math.cos(hf), Math.sin(hf))); r.aim('RightLeg', 'RightFoot', r.LV(-0.02, -Math.cos(hf - kn), Math.sin(hf - kn))); r.aim('RightFoot', 'RightToeBase', r.LV(-0.05, -0.3, 1));
    if (k < 0.02) plant(r, ctx, 'Right', { x: -0.1, z: st.z0, dir: v3(-0.08, 0, 1) });
    handsOnHips(r);
    const ank = r.P('RightFoot').add(v3(0, 0.03, -0.02)); ctx.props.band.set([ank, ank.clone().lerp(v3(-0.12, 0.12, st.z0 - 0.75), 0.5).add(v3(0, -0.02 * (1 - k), 0)), v3(-0.12, 0.12, st.z0 - 0.75)], 0.008); ctx.props.post.set(-0.12, st.z0 - 0.77, 0.16);
  },
};

export { stInit, plant, side, handsOnHips, armsRelaxed, armsForward, fpath };

export const STANDING = {
  step_up: stepUp, step_down: makeStepDown('front'), step_down_lat: makeStepDown('lat'), step_down_ecc: makeStepDown('ecc'), hip_flexion_band: hipFlexBand,
  squat_toes: squatToes, squat_single: squatSingle, wall_sit: makeWallSit(75), wall_sit_60: makeWallSit(60), lunge, lunge_lateral: lungeLateral,
  calf_both: makeCalf('both'), calf_support: makeCalf('support'), calf_ecc: makeCalf('ecc'), calf_ecc_step: makeCalf('ecc_step'), calf_ecc_bent: makeCalf('ecc_bent'), calf_fast: makeCalf('fast'),
  balance: makeBalance('plain'), balance_ball: makeBalance('ball'), balance_pad: makeBalance('pad'), band_abduction: bandAbduction, band_walk: bandWalk, jump_land: jumpLand,
};
export const SQUATS = { normal: makeSquat(2.5), slow: makeSquat(3.5) };
