// src/exercise3d/run.js
// Andature del riscaldamento (FIFA 11+): skip e calciata dietro, corsa con apertura e chiusura dell'anca, corsa laterale e incrociata,
// cambi di direzione con il piede esterno piantato e il ginocchio in linea. Corsa sul posto (o avanti e indietro di lato) per restare nell'inquadratura.
import { DEG, clamp, lerp, sm, v3 } from './rig.js';
import { kf } from './anim.js';
import { stInit, plant, side } from './standing.js';

const FIFA = 'FIFA 11+ · Soligard et al., BMJ 2008';
// braccia della corsa: gomiti a 90°, oscillano in opposizione alle gambe
function runArms(r, s, amp = 32) {
  for (const S of ['Left', 'Right']) { const o = side(S), a = (S === 'Left' ? -1 : 1) * s * amp * DEG;
    r.aim(S + 'Arm', S + 'ForeArm', r.LV(0.1 * o, -Math.cos(a), Math.sin(a))); r.aim(S + 'ForeArm', S + 'Hand', r.LV(0.02 * o, -Math.cos(a + 1.45), Math.sin(a + 1.45))); r.fingers(S, 'relax'); }
}
// un passo di corsa sul posto: u in [0,1) per gamba; mode 'skip' (ginocchia alte) | 'kick' (talloni al sedere) | 'jog'
function legPath(st, u, mode) {
  const duty = 0.42, stride = mode === 'jog' ? 0.26 : 0.12;
  if (u < duty) { const k = u / duty; return { z: lerp(stride / 2, -stride / 2, k), up: 0, lift: k > 0.6 ? (k - 0.6) / 0.4 * 0.07 : 0.02 }; }
  const k = (u - duty) / (1 - duty), sn = Math.sin(Math.PI * k);
  if (mode === 'skip') return { z: lerp(-stride / 2, stride / 2, sm(k)) + 0.14 * sn, up: 0.42 * sn * sn, lift: 0.08 };
  if (mode === 'kick') return { z: lerp(-stride / 2, stride / 2, sm(k)) - 0.3 * sn, up: 0.36 * Math.pow(sn, 1.3), lift: 0.12 * sn };
  return { z: lerp(-stride / 2, stride / 2, sm(k)), up: 0.13 * sn, lift: 0.06 };
}
function runInPlace(r, ctx, ph, mode, open = null) {
  const st = stInit(r, ctx), bounce = 0.025 * Math.abs(Math.sin(2 * Math.PI * ph)), lean = (mode === 'jog' ? 6 : 3) * DEG;
  r.HOLD.position.set(0, st.base - 0.04 + bounce, 0); r.spineTo(r.LV(0, Math.cos(lean), Math.sin(lean)));
  for (const S of ['Left', 'Right']) { const o = side(S), u = ((ph + (S === 'Left' ? 0 : 0.5)) % 1 + 1) % 1, f = legPath(st, u, mode);
    if (open && open.leg === S && open.k > 0) {   // ginocchio su e aperto verso l'esterno (andata) o verso l'interno (ritorno)
      const hf = 82 * open.k * DEG, rot = open.dir * 38 * open.k * DEG, T = r.LV(o * Math.sin(rot) * Math.sin(hf), -Math.cos(hf), Math.sin(hf) * Math.cos(rot)).normalize();
      r.aim(S + 'UpLeg', S + 'Leg', T); r.aim(S + 'Leg', S + 'Foot', r.LV(o * 0.15 * open.dir * open.k, -1, -0.15)); r.aim(S + 'Foot', S + 'ToeBase', r.LV(0, -0.4, 1)); continue; }
    plant(r, ctx, S, { x: 0.11 * o, z: st.z0 + f.z, up: f.up, lift: f.lift, dir: v3(0.04 * o, 0, 1), pole: v3(0.05 * o, 0.2, 1) }); }
  runArms(r, Math.sin(2 * Math.PI * ph), mode === 'skip' ? 45 : 30);
}
const skipKick = {
  id: 'run_skip_kick', dur: 6.4,
  title: { it: 'Skip e calciata dietro', en: 'High knees and heel kicks' },
  phases: [
    { a: 0, b: 3.2, it: 'Skip: ginocchia alte, appoggi rapidi, busto dritto', en: 'High knees: quick contacts, chest up' },
    { a: 3.2, b: 6.4, it: 'Calciata dietro: talloni verso il sedere', en: 'Heel kicks: heels toward your backside' },
  ],
  muscles: { a: ['hipflex_L', 'hipflex_R'], b: ['ham_L', 'ham_R'] },
  label: { it: 'Flessori dell\'anca e della coscia', en: 'Hip flexors and hamstrings' },
  effort(t) { return t < 3.2 ? [0.75, 0.2] : [0.2, 0.75]; },
  props: [], cam: { yaw: -58, pitch: 8, target: [0, 0.95, 0], fov: 30 }, fit: [1.1, 2.05],
  source: FIFA,
  pose(r, t, ctx) { runInPlace(r, ctx, t * 1.6, t < 3.2 ? 'skip' : 'kick'); },
};
const openGate = {
  id: 'run_hip_open_close', dur: 6.0,
  title: { it: 'Corsa con apertura e chiusura dell\'anca', en: 'Hip in / hip out jog' },
  phases: [
    { a: 0, b: 3.0, it: 'Corri piano: alza il ginocchio e aprilo verso l\'esterno', en: 'Jog gently: lift your knee and open it outward' },
    { a: 3.0, b: 6.0, it: 'Al ritorno: portalo verso l\'interno', en: 'On the way back: bring it inward' },
  ],
  muscles: { a: ['hipflex_L', 'hipflex_R', 'gmed_L', 'gmed_R'], b: ['add_L', 'add_R'] },
  label: { it: 'Anca e inguine', en: 'Hip and groin' },
  effort() { return [0.5, 0.35]; },
  props: [], cam: { yaw: 25, pitch: 8, target: [0, 0.95, 0], fov: 30 }, fit: [1.15, 2.05],
  source: FIFA,
  pose(r, t, ctx) {
    const cyc = 1.5, ph = (t % cyc) / cyc, leg = Math.floor(t / cyc) % 2 ? 'Left' : 'Right', dir = t < 3.0 ? 1 : -1;
    const k = ph > 0.15 && ph < 0.85 ? Math.sin(Math.PI * (ph - 0.15) / 0.7) : 0;
    runInPlace(r, ctx, t * 1.3, 'jog', { leg, k, dir });
  },
};
// corsa laterale a passi accostati (andata) e incrociata (ritorno), ginocchia leggermente piegate
const lateralRun = {
  id: 'run_lateral', dur: 6.4,
  title: { it: 'Corsa laterale e incrociata', en: 'Side shuffle and carioca' },
  phases: [
    { a: 0, b: 3.2, it: 'Di lato a passi accostati, ginocchia leggermente piegate', en: 'Side shuffle, knees slightly bent' },
    { a: 3.2, b: 6.4, it: 'Poi incrociando le gambe davanti e dietro', en: 'Then crossing your legs in front and behind' },
  ],
  muscles: { a: ['gmed_L', 'gmed_R'], b: ['add_L', 'add_R'] }, sameColor: false,
  label: { it: 'Anche e caviglie', en: 'Hips and ankles' },
  effort() { return [0.55, 0.4]; },
  props: [], cam: { yaw: 14, pitch: 8, target: [0, 0.9, 0], fov: 30 }, fit: [2.0, 2.0],
  source: FIFA,
  pose(r, t, ctx) {
    const st = stInit(r, ctx), back = t >= 3.2, tt = back ? t - 3.2 : t, T = 0.4, n = Math.floor(tt / T), u = (tt % T) / T, m = sm(u), arc = Math.sin(Math.PI * u);
    let xL, xR, zR = st.z0, upL = 0, upR = 0, yaw = 0;
    if (!back) {   // passi accostati verso destra (-X): il destro apre, il sinistro raggiunge (mai incrociati)
      const d = 0.15; xR = 0.6 - 0.15 - d * n - d * sm(clamp(u / 0.6)); xL = 0.6 + 0.15 - d * n - d * sm(clamp((u - 0.4) / 0.6));
      upR = 0.06 * Math.sin(Math.PI * clamp(u / 0.6)); upL = 0.05 * Math.sin(Math.PI * clamp((u - 0.4) / 0.6));
    } else {        // incrociata verso sinistra (+X): la destra passa davanti, la sinistra esce, la destra passa dietro, la sinistra esce
      const d = 0.3, x0 = -0.6, rM = Math.floor((n + 1) / 2), lM = Math.floor(n / 2), rMoving = n % 2 === 0;
      xR = x0 - 0.15 + d * rM + (rMoving ? d * m : 0); xL = x0 + 0.15 + d * lM + (!rMoving ? d * m : 0);
      const zTarget = (k) => (k < 0 ? 0 : k % 2 === 0 ? 0.1 : -0.1), zPrev = zTarget(rM - 1), zNext = zTarget(rM);
      zR = st.z0 + (rMoving ? lerp(zPrev, zNext, m) : zPrev); if (rMoving) upR = 0.06 * arc; else upL = 0.05 * arc;
      yaw = (rMoving ? (zNext > 0 ? 1 : -1) * arc : 0) * 16 * DEG;
    }
    r.HOLD.position.set((xL + xR) / 2, st.base - 0.07, -0.03); r.HOLD.rotation.set(0, yaw * 0.4, 0); r.spineTo(r.LV(0, 1, 0.12));
    plant(r, ctx, 'Left', { x: xL, z: st.z0, up: upL, lift: 0.04, dir: v3(0.1, 0, 1), pole: v3(0.15, 0.1, 1) }); plant(r, ctx, 'Right', { x: xR, z: zR, up: upR, lift: 0.04, dir: v3(-0.1, 0, 1), pole: v3(-0.15, 0.1, 1) });
    for (const S of ['Left', 'Right']) { const o = side(S); r.aim(S + 'Arm', S + 'ForeArm', r.LV(0.35 * o, -0.9, 0.25)); r.aim(S + 'ForeArm', S + 'Hand', r.LV(0.2 * o, -0.3, 1)); r.fingers(S, 'relax'); }
  },
};
// cambio di direzione: qualche passo, piede esterno piantato con il ginocchio in linea, poi via dall'altra parte
const cutDrill = {
  id: 'run_cut', dur: 6.0,
  title: { it: 'Cambi di direzione controllati', en: 'Controlled changes of direction' },
  phases: [
    { a: 0, b: 1.4, it: 'Corri 4-5 passi', en: 'Run 4-5 steps' },
    { a: 1.4, b: 2.6, it: 'Pianta il piede esterno, ginocchio in linea con il piede', en: 'Plant your outside foot, knee in line with your foot' },
    { a: 2.6, b: 3.0, it: 'Spingi e cambia direzione', en: 'Push off and change direction' },
    { a: 3.0, b: 4.4, it: 'Qualche passo…', en: 'A few steps…' },
    { a: 4.4, b: 5.6, it: '…e dall\'altro lato: conta la qualità dell\'appoggio', en: '…and to the other side: the quality of the plant matters' },
    { a: 5.6, b: 6.0, it: 'Spingi e riparti', en: 'Push off again' },
  ],
  muscles: { a: ['quad_R', 'glute_R', 'gmed_R'], b: ['quad_L', 'glute_L', 'gmed_L'] }, sameColor: true,
  label: { it: 'Quadricipite e anca della gamba d\'appoggio', en: 'Quads and hip of the planted leg' },
  effort(t) { return [0.3 + 0.65 * kf(t, [[1.3, 0], [1.8, 1], [2.8, 1], [3.2, 0]]), 0.3 + 0.65 * kf(t, [[4.3, 0], [4.8, 1], [5.8, 1], [6.0, 0]])]; },
  props: [], guides: true, cam: { yaw: 10, pitch: 9, target: [0, 0.9, 0], fov: 30 }, fit: [1.5, 2.0],
  source: FIFA,
  pose(r, t, ctx) {
    const st = stInit(r, ctx), pR = kf(t, [[1.35, 0], [1.75, 1], [2.6, 1], [3.0, 0]]), pL = kf(t, [[4.35, 0], [4.75, 1], [5.6, 1], [6.0, 0]]);
    if (pR + pL < 0.01) { runInPlace(r, ctx, t * 1.5, 'jog'); return; }
    const S = pR > pL ? 'Right' : 'Left', o = side(S), k = Math.max(pR, pL);
    r.mix(() => runInPlace(r, ctx, t * 1.5, 'jog'), () => {   // appoggio: piede esterno largo, ginocchio piegato sopra la punta, busto verso la nuova direzione
      r.HOLD.position.set(-0.22 * o, st.base - 0.17, 0); r.HOLD.rotation.set(0, 0, 0); r.spineTo(r.LV(0.22 * o, 1, 0.22));
      plant(r, ctx, S, { x: -0.5 * o, z: st.z0 + 0.05, dir: v3(-0.25 * o, 0, 1), pole: v3(-0.28 * o, 0, 1) });
      const F = S === 'Right' ? 'Left' : 'Right'; plant(r, ctx, F, { x: 0.05 * o, z: st.z0 - 0.1, up: 0.1, lift: 0.08, dir: v3(0.2 * o, 0, 1), pole: v3(0.2 * o, 0.3, 1) });
      runArms(r, 0.5 * o, 30);
    }, k);
    if (ctx.guides) { ctx.guides.set(S, r.P(S + 'ToeBase'), r.P(S + 'Leg'), k > 0.7 ? 1 : 0); ctx.guides.set(S === 'Right' ? 'Left' : 'Right', r.P('Hips'), r.P('Hips'), 0); }
  },
};

export const RUN = { run_skip_kick: skipKick, run_hip_open_close: openGate, run_lateral: lateralRun, run_cut: cutDrill };
