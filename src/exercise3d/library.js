// src/exercise3d/library.js
// Le dimostrazioni: per ogni esercizio un ciclo (secondi), le fasi con il consiglio da mostrare, i muscoli che lavorano,
// la telecamera, gli attrezzi e la posa del manichino istante per istante. Ogni tecnica segue il protocollo dello studio citato.
import { DEG, clamp, lerp, sm, sine, seg, v3 } from './rig.js';
import { FLOOR } from './floor.js';
import { STANDING, SQUATS } from './standing.js';
import { UPPER } from './upper.js';
import { MOBILITY } from './mobility.js';
import { RUN } from './run.js';

// ------------------------------------------------------------------ Nordic curl (Petersen 2011)
// In ginocchio, caviglie bloccate: il corpo dritto dalle ginocchia alla testa scende in avanti frenato dai flessori,
// le mani attutiscono la caduta e spingono per tornare su.
function nordicLean(t) {   // [inclinazione in gradi, mani a terra 0..1]
  if (t < 0.8) return [3, 0];
  if (t < 4.6) { const u = seg(t, 0.8, 4.6); return [3 + 59 * (0.5 * u + 0.5 * u * u), 0]; }
  if (t < 5.3) { const u = seg(t, 4.6, 5.3); return [62 + 18 * sm(u), sm(u / 0.55)]; }
  if (t < 6.7) { const n = lerp(80, 5, sine(seg(t, 5.3, 6.7))); return [n, clamp((n - 40) / 18)]; }
  return [lerp(5, 3, sm(seg(t, 6.7, 7.4))), 0];
}
const nordic = {
  id: 'nordic', dur: 7.4,
  title: { it: 'Nordic curl', en: 'Nordic curl' },
  phases: [
    { a: 0, b: 0.8, it: 'Ginocchia a terra, caviglie bloccate, busto dritto', en: 'Knees down, ankles held, body straight' },
    { a: 0.8, b: 4.6, it: 'Scendi lentissimo: frena con i muscoli dietro la coscia', en: 'Lower very slowly: brake with your hamstrings' },
    { a: 4.6, b: 5.3, it: 'Quando non tieni più, appoggia le mani', en: "When you can't hold it, catch with your hands" },
    { a: 5.3, b: 7.4, it: 'Spingi con le mani e torna su', en: 'Push off with your hands to come back up' },
  ],
  muscles: { a: ['ham_L', 'ham_R'], b: ['glute_L', 'glute_R'] },
  label: { it: 'Flessori della coscia', en: 'Hamstrings' },
  effort(t) { if (t < 0.8) return [0.3, 0.1]; if (t < 4.6) { const u = seg(t, 0.8, 4.6); return [0.45 + 0.55 * sm(u), 0.12 + 0.2 * u]; } if (t < 5.3) return [lerp(1, 0.35, seg(t, 4.6, 5.3)), 0.2]; return [0.3, 0.1]; },
  props: ['mat', 'bar'],
  cam: { yaw: -66, pitch: 9, target: [0, 0.72, 0.28], fov: 30 }, fit: [1.6, 1.62],
  source: 'Petersen et al., Am J Sports Med 2011',
  pose(r, t, ctx) {
    const { HOLD, LV, aim, ik2, spineTo, P, palm } = r;
    const [n, plant] = nordicLean(t), a = n * DEG, c = Math.cos(a), s = Math.sin(a);
    const TV = (x, y, z) => LV(x, y * c - z * s, y * s + z * c);   // direzione nel riferimento del busto inclinato
    spineTo(TV(0, 1, 0));
    for (const S of ['Left', 'Right']) { const o = S === 'Left' ? 1 : -1;
      aim(S + 'UpLeg', S + 'Leg', TV(0.02 * o, -1, 0));           // anca distesa: coscia in linea con il busto
      aim(S + 'Leg', S + 'Foot', LV(0.015 * o, 0.035, -1));       // tibie appoggiate sul tappetino
      aim(S + 'Foot', S + 'ToeBase', LV(0, -1, -0.25)); }         // punte dei piedi a terra
    const kL = P('LeftLeg'), kR = P('RightLeg');
    HOLD.position.x -= (kL.x + kR.x) / 2; HOLD.position.z -= (kL.z + kR.z) / 2; HOLD.position.y -= Math.min(kL.y, kR.y) - 0.08;
    for (const S of ['Left', 'Right']) { const o = S === 'Left' ? 1 : -1;
      aim(S + 'Arm', S + 'ForeArm', TV(0.3 * o, -0.8, 0.45)); aim(S + 'ForeArm', S + 'Hand', TV(-0.35 * o, 0.55, 0.75));   // mani pronte davanti al petto
      if (plant > 0) { const h0 = P(S + 'Hand'), el = P(S + 'ForeArm'), sh = P(S + 'Arm');
        const T = h0.clone().lerp(v3(0.24 * o, 0.045, 0.86), plant), pole = el.sub(sh.lerp(h0, 0.5)).normalize().lerp(TV(0.75 * o, -0.55, -0.4), plant);
        ik2(S + 'Arm', S + 'ForeArm', S + 'Hand', T, pole);
        palm(S, v3(0, -1, 0), v3(0.12 * o, 0, 1).normalize(), plant); } }
    const fL = P('LeftFoot'), fR = P('RightFoot');
    ctx.props.bar.set(0, Math.max(fL.y, fR.y) + 0.08, (fL.z + fR.z) / 2 + 0.02);
    ctx.props.mat.set(0, 0.36, 2.0);
  },
};

// ------------------------------------------------------------------ Copenhagen corto (Harøy 2019, livello con leva corta)
// Sul fianco destro, avambraccio a terra, interno del ginocchio sinistro su una panca: il bacino sale finché spalla,
// anca e ginocchio sono in linea e la gamba sotto sale fino alla panca; poi si scende a metà strada.
function cphState(t) {   // [bacino giù 0..1, gamba sotto su 0..1]
  if (t < 0.8) return [1, 0];
  if (t < 2.6) { const u = sine(seg(t, 0.8, 2.6)); return [1 - u, u]; }
  if (t < 3.4) return [0, 1];
  if (t < 5.8) { const u = sine(seg(t, 3.4, 5.8)); return [u, 1 - u]; }
  return [1, 0];
}
// leva corta: ginocchio sulla panca (livello 2); leva lunga: caviglia sulla panca e gamba sotto che sale fino a toccarla (livello 3)
const makeCopenhagen = (long) => ({
  id: long ? 'copenhagen_long' : 'copenhagen_short', dur: 6.4,
  title: long ? { it: 'Copenhagen completo', en: 'Long-lever Copenhagen' } : { it: 'Copenhagen corto', en: 'Short Copenhagen' },
  phases: long ? [
    { a: 0, b: 0.8, it: 'Sull\'avambraccio, caviglia della gamba sopra sulla panca', en: 'On your forearm, top ankle on the bench' },
    { a: 0.8, b: 2.6, it: 'Solleva il corpo e porta la gamba sotto fino alla panca', en: 'Lift your body and bring the bottom leg up to the bench' },
    { a: 2.6, b: 3.4, it: 'Corpo dritto, adduttori contratti', en: 'Body straight, adductors tight' },
    { a: 3.4, b: 6.4, it: 'Scendi a metà: il piede sotto sfiora il pavimento', en: 'Lower halfway: the bottom foot just touches the floor' },
  ] : [
    { a: 0, b: 0.8, it: 'Sull\'avambraccio, interno del ginocchio sulla panca', en: 'On your forearm, inner knee on the bench' },
    { a: 0.8, b: 2.6, it: 'Solleva il bacino: spalla, anca e ginocchio in linea', en: 'Lift your hips: shoulder, hip and knee in line' },
    { a: 2.6, b: 3.4, it: 'La gamba sotto sale fino alla panca', en: 'Bring the bottom leg up to the bench' },
    { a: 3.4, b: 6.4, it: 'Scendi piano, poi ripeti. Fai entrambi i lati', en: 'Lower slowly, then repeat. Do both sides' },
  ],
  muscles: { a: ['add_L'], b: ['add_R'] }, sameColor: true,   // lavorano gli adduttori di entrambe le gambe
  label: { it: 'Adduttori (interno coscia)', en: 'Adductors (inner thigh)' },
  effort(t) { const [s, b] = cphState(t); return [0.5 + 0.45 * (1 - s), 0.15 + 0.8 * b]; },
  props: ['bench'],
  cam: long ? { yaw: 24, pitch: 15, target: [0.2, 0.3, 0], fov: 30 } : { yaw: 26, pitch: 15, target: [0.12, 0.3, 0], fov: 30 }, fit: long ? [2.0, 0.85] : [1.85, 0.8],
  source: 'Harøy et al., Br J Sports Med 2019',
  pose(r, t, ctx) {
    const { HOLD, LV, LP, aim, ik2, spineTo, P, palm } = r;
    const [s, b] = cphState(t);
    const solve = (sag) => {
      HOLD.rotation.set(0, 0, Math.PI / 2 + ((long ? -9 : -6) - 22 * sag) * DEG);   // sul fianco: la sinistra del giocatore verso l'alto
      spineTo(LV(0, 1, 0));
      const fwd = v3(-0.12, 0, 1).normalize();
      aim('RightArm', 'RightForeArm', v3(0, -1, 0)); aim('RightForeArm', 'RightHand', fwd); palm('Right', v3(0, -1, 0), fwd);
      const el = P('RightForeArm'); HOLD.position.x += -0.55 - el.x; HOLD.position.y += 0.05 - el.y; HOLD.position.z += -el.z;
    };
    if (ctx.supY == null) {   // prima volta: posizione alta, corpo dritto -> altezza dell'appoggio e della panca
      solve(0); aim('LeftUpLeg', 'LeftLeg', LV(0, -1, 0)); aim('LeftLeg', 'LeftFoot', LV(0, -1, 0)); const K = P('LeftLeg'), H = P('LeftUpLeg'), A = P('LeftFoot');
      ctx.Lf = K.distanceTo(H); ctx.Ll = ctx.Lf + K.distanceTo(A); ctx.sup = long ? A : K; ctx.supY = ctx.sup.y; ctx.benchX = ctx.sup.x; r.restore();
    }
    solve(s);
    const H = P('LeftUpLeg');
    if (long) {   // gamba sopra tesa fino alla caviglia sulla panca
      const th = Math.asin(Math.min(0.98, (ctx.supY - H.y) / ctx.Ll)); aim('LeftUpLeg', 'LeftLeg', v3(Math.cos(th), Math.sin(th), 0)); aim('LeftLeg', 'LeftFoot', v3(Math.cos(th), Math.sin(th), 0));
    } else {      // ginocchio sulla panca, gamba appena piegata oltre la panca
      const th = Math.asin(Math.min(0.98, (ctx.supY - H.y) / ctx.Lf)); aim('LeftUpLeg', 'LeftLeg', v3(Math.cos(th), Math.sin(th), 0)); aim('LeftLeg', 'LeftFoot', v3(Math.cos(th - 14 * DEG), Math.sin(th - 14 * DEG), 0));
    }
    aim('LeftFoot', 'LeftToeBase', v3(0.35, -0.1, 1).normalize());
    // gamba sotto: dal pavimento (piede che sfiora) fino a toccare la panca da sotto
    const HR = P('RightUpLeg'), lo = Math.asin(clamp((0.06 - HR.y) / ctx.Ll, -1, 0)), hi = Math.atan2(ctx.supY - (long ? 0.19 : 0.21) - HR.y, ctx.benchX - HR.x), q = lerp(lo, hi, b);
    aim('RightUpLeg', 'RightLeg', v3(Math.cos(q), Math.sin(q), 0)); aim('RightLeg', 'RightFoot', v3(Math.cos(q), Math.sin(q), 0)); aim('RightFoot', 'RightToeBase', v3(0.3, 0, 1).normalize());
    // mano sopra sul fianco
    ik2('LeftArm', 'LeftForeArm', 'LeftHand', P('LeftUpLeg').add(LP(0.12, 0.12, 0.01)), LV(0.4, 0.3, -1));
    ctx.props.bench.set(ctx.benchX + (long ? -0.03 : 0), ctx.supY - (long ? 0.05 : 0.055), 0);
  },
});

const DEMOS = { nordic, copenhagen_short: makeCopenhagen(false), copenhagen_long: makeCopenhagen(true), ...FLOOR, ...STANDING, ...UPPER, ...MOBILITY, ...RUN };
export const ALL_DEMO_IDS = ['squat', ...Object.keys(DEMOS)];
export function getDemo(id, opts = {}) { if (id === 'squat') return opts.slow ? SQUATS.slow : SQUATS.normal; return DEMOS[id] || null; }
