// src/shield.js
// Scudo 3D (Premium): la mappa personale delle zone da proteggere, costruita con i dati che l'utente
// ha già messo in Offside (storico infortuni, percorso in corso, dolore segnato, check-in di benessere,
// screening con la fotocamera, prevenzione fatta, età, ruolo).
//
// NON è una previsione del rischio di infortunio: nessun test o punteggio prevede da solo un infortunio
// (Bahr 2016, fonte "screening"). È una lista di PRIORITÀ di prevenzione, con un motivo leggibile per ogni
// punto e lo studio da cui viene il numero citato. Le soglie e i pesi sono una scelta prudente di Offside
// per ordinare le zone, non vengono dagli studi: gli studi danno solo il motivo (es. "2,7 volte").
// Tutto il calcolo resta sul telefono.

export const SHIELD_ZONES = ['thigh', 'hip_groin', 'knee', 'calf_region', 'ankle_foot', 'lower_back', 'shoulder_arm', 'hand_wrist'];
export const SIDED = { thigh: true, hip_groin: true, knee: true, calf_region: true, ankle_foot: true, lower_back: false, shoulder_arm: true, hand_wrist: true };
const MUSCLE_ZONES = ['thigh', 'hip_groin', 'calf_region'];
const LEG_ZONES = ['thigh', 'hip_groin', 'knee', 'calf_region', 'ankle_foot'];

// Punto di partenza per tutti: dove si fanno male più spesso i calciatori. Il motivo compare solo
// dove c'è un numero di uno studio (lesioni muscolari, Ekstrand 2011).
const BASE = { thigh: 20, hip_groin: 14, knee: 10, calf_region: 9, ankle_foot: 10, lower_back: 5, shoulder_arm: 3, hand_wrist: 2 };
const BASE_WHY = {
  thigh: { it: 'Nel calcio il flessore è il muscolo che si strappa di più: 37% delle lesioni muscolari (quadricipite 19%).', en: 'In football the hamstring is the most frequently strained muscle: 37% of muscle injuries (quadriceps 19%).', src: 'ekstrand2011' },
  hip_groin: { it: 'Gli adduttori sono il 23% delle lesioni muscolari nel calcio.', en: 'Adductors account for 23% of muscle injuries in football.', src: 'ekstrand2011' },
  calf_region: { it: 'Il polpaccio è il 13% delle lesioni muscolari nel calcio.', en: 'The calf accounts for 13% of muscle injuries in football.', src: 'ekstrand2011' },
};

// Infortuni che si possono mettere nello storico. Le chiavi sono quelle dei percorsi di Offside,
// più "acl" (crociato anteriore), che non ha un percorso nell'app ma conta moltissimo dopo.
export const HISTORY_EXTRA = {
  acl: { zone: 'knee', it: 'Rottura del crociato anteriore', en: 'ACL tear', surgery: true },
};

const GENERAL = { it: 'Un infortunio passato è il primo fattore di rischio: chi si è fatto male in una stagione ha un rischio 2,7 volte più alto di un nuovo infortunio la stagione dopo.', en: 'A past injury is the main risk factor: players injured in one season had a 2.7 times higher risk of a new injury the following season.', src: 'hagglund2006' };

// Cosa pesa e a cosa stare attento dopo ogni infortunio. add = punti sulla zona (sul lato indicato),
// rel = zone collegate, notes = cosa dicono gli studi (testo breve + fonte).
export const WATCH = {
  hamstring: { add: 38, notes: [
    { it: 'Ricaduta: chi ha già avuto uno stiramento al flessore ha un rischio 2,7 volte più alto di rifarselo, 4,8 volte se è recente.', en: 'Recurrence: a previous hamstring strain means a 2.7 times higher risk of another one, 4.8 times if it was recent.', src: 'green2020' },
    { it: 'Le ricadute colpiscono soprattutto il bicipite femorale: 18% delle sue lesioni.', en: 'Recurrences hit the biceps femoris most: 18% of its injuries.', src: 'ekstrand2016' } ],
    fix: { it: 'Nordic hamstring con costanza: fino al 51% di infortuni in meno.', en: 'Regular Nordic hamstring exercise: up to 51% fewer injuries.', src: 'nordic' } },
  quad: { add: 28, notes: [
    { it: 'Nel calcio il 16% delle lesioni muscolari sono ricadute, e tengono fuori più a lungo della prima.', en: 'In football 16% of muscle injuries are recurrences, and they keep players out longer than the first one.', src: 'ekstrand2011' } ] },
  contusion: { add: 8, notes: [] },
  groin: { add: 36, notes: [
    { it: 'Dopo un problema all\'inguine il rischio di rifarsi male allo stesso modo è 2-3 volte più alto la stagione dopo.', en: 'After a groin injury the risk of the same injury is 2-3 times higher the following season.', src: 'hagglund2006' } ],
    fix: { it: 'Copenhagen per gli adduttori: 41% di problemi all\'inguine in meno.', en: 'Copenhagen adductor exercise: 41% fewer groin problems.', src: 'copenhagen' } },
  hipflexor: { add: 26, notes: [
    { it: 'Dopo un problema all\'inguine il rischio di rifarsi male allo stesso modo è 2-3 volte più alto la stagione dopo.', en: 'After a groin injury the risk of the same injury is 2-3 times higher the following season.', src: 'hagglund2006' } ] },
  piriformis: { add: 14, notes: [GENERAL] },
  trochanteric: { add: 14, notes: [GENERAL],
    fix: { it: 'Educazione sul carico ed esercizi per i glutei: in uno studio sono andati meglio dell\'infiltrazione e dell\'attesa.', en: 'Load education and glute exercises: in one trial they did better than an injection or waiting.', src: 'gluteal' } },
  knee: { add: 18, notes: [GENERAL],
    fix: { it: 'Esercizi per anca e ginocchio insieme: è il trattamento con più prove per il dolore femoro-rotuleo.', en: 'Hip and knee exercises together: the treatment with the most evidence for patellofemoral pain.', src: 'pfpCpg' } },
  patellar: { add: 16, notes: [GENERAL],
    fix: { it: 'Carico graduale sul tendine: prima esercizi lenti e pesanti, i salti solo quando il dolore del giorno dopo non sale.', en: 'Gradual tendon loading: slow heavy exercises first, jumps only when the next-day pain does not rise.', src: 'patellar' } },
  itband: { add: 14, notes: [GENERAL] },
  osgood: { add: 10, notes: [GENERAL],
    fix: { it: 'Lo schema studiato: dosare l\'attività in base al dolore e rinforzare il ginocchio in modo graduale.', en: 'The approach studied: adjust activity to pain and strengthen the knee gradually.', src: 'osgoodRathleff' } },
  mcl: { add: 32, notes: [
    { it: 'Dopo un trauma al ginocchio il rischio di un nuovo trauma uguale è 2-3 volte più alto la stagione dopo.', en: 'After a knee joint trauma the risk of the same injury is 2-3 times higher the following season.', src: 'hagglund2006' } ] },
  lcl: { add: 30, notes: [
    { it: 'Dopo un trauma al ginocchio il rischio di un nuovo trauma uguale è 2-3 volte più alto la stagione dopo.', en: 'After a knee joint trauma the risk of the same injury is 2-3 times higher the following season.', src: 'hagglund2006' } ] },
  meniscus: { add: 32, notes: [
    { it: 'Dopo un trauma al ginocchio il rischio di un nuovo trauma uguale è 2-3 volte più alto la stagione dopo.', en: 'After a knee joint trauma the risk of the same injury is 2-3 times higher the following season.', src: 'hagglund2006' } ] },
  acl: { add: 45, other: 20, rel: [{ zone: 'thigh', add: 12 }], notes: [
    { it: 'Dopo la ricostruzione del crociato il 15% si rompe di nuovo un crociato (7% lo stesso, 8% l\'altro ginocchio); tra chi ha meno di 25 anni e torna a giocare, quasi 1 su 4 (23%), spesso poco dopo il rientro.', en: 'After ACL reconstruction 15% tear an ACL again (7% the same knee, 8% the other one); among under-25s who return to sport, nearly 1 in 4 (23%), often soon after returning.', src: 'wiggins2016' },
    { it: 'Dopo il crociato sale anche il rischio di stiramento al flessore: 1,7 volte.', en: 'After an ACL injury the risk of a hamstring strain also rises: 1.7 times.', src: 'green2020' } ],
    fix: { it: 'Programmi di prevenzione per ginocchio e crociato: atterraggi, cambi di direzione, forza.', en: 'Knee and ACL prevention programmes: landing, cutting and strength work.', src: 'aclPrev' } },
  ankle: { add: 32, notes: [
    { it: 'Dopo una distorsione le ricadute sono frequenti e una parte importante sviluppa instabilità cronica della caviglia.', en: 'After a sprain recurrences are common and a large share develops chronic ankle instability.', src: 'gribble2016' } ] },
  achilles: { add: 20, notes: [GENERAL],
    fix: { it: 'Il trattamento con più prove è il carico: esercizi di forza per il polpaccio, anche eccentrici.', en: 'The treatment with the most evidence is loading: calf strength exercises, eccentric ones included.', src: 'achillesCpg' } },
  achilles_rupture: { add: 24, notes: [GENERAL] },
  plantarfasciitis: { add: 12, notes: [GENERAL],
    fix: { it: 'Sollevamenti sui talloni lenti e con carico: in uno studio, a 3 mesi, meno dolore rispetto allo stretching.', en: 'Slow, loaded heel raises: in one trial, less pain at 3 months than stretching.', src: 'plantarRct' } },
  blisters: { add: 0, notes: [] },
  calf: { add: 34, rel: [{ zone: 'thigh', add: 10 }], notes: [
    { it: 'Uno stiramento al polpaccio già avuto e l\'età sono i due fattori più legati a un nuovo strappo.', en: 'A previous calf strain and age are the two factors most linked to a new one.', src: 'green2017' },
    { it: 'Dopo il polpaccio sale anche il rischio di stiramento al flessore: 1,5 volte.', en: 'After a calf strain the risk of a hamstring strain also rises: 1.5 times.', src: 'green2020' } ] },
  shinsplints: { add: 16, notes: [GENERAL] },
  cramps: { add: 4, notes: [] },
  lowback: { add: 24, notes: [GENERAL],
    fix: { it: 'Restare attivi aiuta più del riposo; per il mal di schiena che dura, la base è l\'esercizio.', en: 'Staying active helps more than rest; for back pain that lasts, exercise is the foundation.', src: 'lbpLancet' } },
  shoulder_impingement: { add: 20, notes: [GENERAL],
    fix: { it: 'La prima scelta sono gli esercizi, per cuffia dei rotatori e scapola.', en: 'Exercise comes first, for the rotator cuff and shoulder blade.', src: 'shoulderPieters' } },
  ac_joint: { add: 20, notes: [GENERAL] },
  bicep_tendinopathy: { add: 16, notes: [GENERAL] },
  wrist_sprain: { add: 14, notes: [GENERAL] },
  finger_jam: { add: 8, notes: [] },
  thumb_sprain: { add: 12, notes: [GENERAL] },
};

export const WHEN_OPTIONS = [
  { key: 'y0', it: "Quest'anno", en: 'This year', f: 1, recent: true },
  { key: 'y1', it: "L'anno scorso", en: 'Last year', f: 0.85 },
  { key: 'y3', it: '2-3 anni fa', en: '2-3 years ago', f: 0.65 },
  { key: 'old', it: 'Più di 3 anni fa', en: 'More than 3 years ago', f: 0.5 },
];
export const TIMES_OPTIONS = [{ key: 1, f: 1 }, { key: 2, f: 1.25 }, { key: 3, f: 1.45 }];
export const SIDE_OPTIONS = [
  { key: 'L', it: 'Sinistra', en: 'Left' }, { key: 'R', it: 'Destra', en: 'Right' },
  { key: 'B', it: 'Entrambe', en: 'Both' }, { key: '?', it: 'Non ricordo', en: 'Not sure' },
];

// Infortuni che non hanno senso nello storico (non cambiano il rischio dopo).
export const HISTORY_SKIP = ['blisters', 'cramps'];

// Maglia del manichino: bandiera sul petto e colori (niente nomi né loghi di squadre vere).
// css = anteprima del bottone; il disegno vero sta in Shield3D.jsx con le stesse chiavi.
export const KIT_FLAGS = [
  { key: 'it', it: 'Italia', en: 'Italy', css: 'linear-gradient(90deg,#009246 33.3%,#f4f6f8 33.3% 66.6%,#ce2b37 66.6%)' },
  { key: 'fr', it: 'Francia', en: 'France', css: 'linear-gradient(90deg,#0b3ea8 33.3%,#f4f6f8 33.3% 66.6%,#e2232f 66.6%)' },
  { key: 'es', it: 'Spagna', en: 'Spain', css: 'linear-gradient(180deg,#c60b1e 25%,#ffc400 25% 75%,#c60b1e 75%)' },
  { key: 'de', it: 'Germania', en: 'Germany', css: 'linear-gradient(180deg,#111111 33.3%,#dd0000 33.3% 66.6%,#ffce00 66.6%)' },
  { key: 'en', it: 'Inghilterra', en: 'England', css: 'linear-gradient(#ce1124,#ce1124) center/100% 22% no-repeat, linear-gradient(#ce1124,#ce1124) center/18% 100% no-repeat, #f4f6f8' },
  { key: 'pt', it: 'Portogallo', en: 'Portugal', css: 'linear-gradient(90deg,#046a38 40%,#da291c 40%)' },
  { key: 'nl', it: 'Paesi Bassi', en: 'Netherlands', css: 'linear-gradient(180deg,#ae1c28 33.3%,#f4f6f8 33.3% 66.6%,#21468b 66.6%)' },
  { key: 'be', it: 'Belgio', en: 'Belgium', css: 'linear-gradient(90deg,#111111 33.3%,#fdda24 33.3% 66.6%,#ef3340 66.6%)' },
  { key: 'ch', it: 'Svizzera', en: 'Switzerland', css: 'linear-gradient(#fff,#fff) center/56% 20% no-repeat, linear-gradient(#fff,#fff) center/18% 60% no-repeat, #da291c' },
  { key: 'hr', it: 'Croazia', en: 'Croatia', css: 'repeating-conic-gradient(#ff0000 0 25%, #f4f6f8 0 50%) 0 0/8px 8px' },
  { key: 'ro', it: 'Romania', en: 'Romania', css: 'linear-gradient(90deg,#002b7f 33.3%,#fcd116 33.3% 66.6%,#ce1126 66.6%)' },
  { key: 'ma', it: 'Marocco', en: 'Morocco', css: 'radial-gradient(circle,#006233 20%,transparent 22%), #c1272d' },
  { key: 'sn', it: 'Senegal', en: 'Senegal', css: 'linear-gradient(90deg,#00853f 33.3%,#fdef42 33.3% 66.6%,#e31b23 66.6%)' },
  { key: 'br', it: 'Brasile', en: 'Brazil', css: 'radial-gradient(circle,#002776 18%,#ffdf00 19% 44%,#009c3b 45%)' },
  { key: 'ar', it: 'Argentina', en: 'Argentina', css: 'linear-gradient(180deg,#74acdf 33.3%,#f4f6f8 33.3% 66.6%,#74acdf 66.6%)' },
  { key: 'none', it: 'Nessuna', en: 'None', css: 'repeating-linear-gradient(45deg,rgba(255,255,255,0.16) 0 4px,transparent 4px 8px)' },
];
export const KIT_COLORS = [
  { key: 'offside', it: 'Verde Offside', en: 'Offside green', c: ['#34C97A', '#0B2416'] },
  { key: 'rn', it: 'Rosso e nero', en: 'Red and black', c: ['#E8141C', '#0B0B0B'] },
  { key: 'na', it: 'Nero e azzurro', en: 'Black and blue', c: ['#1E4FC2', '#0B0B0B'] },
  { key: 'bn', it: 'Bianco e nero', en: 'Black and white', c: ['#F4F6F8', '#0B0B0B'] },
  { key: 'gr', it: 'Giallo e rosso', en: 'Yellow and red', c: ['#F5B400', '#9B1B30'] },
  { key: 'cb', it: 'Celeste e bianco', en: 'Sky blue and white', c: ['#7FC8F8', '#F4F6F8'] },
  { key: 'vi', it: 'Viola', en: 'Purple', c: ['#6A2C91', '#F4F6F8'] },
  { key: 'ga', it: 'Granata', en: 'Maroon', c: ['#7A1F2B', '#F4F6F8'] },
  { key: 'gb', it: 'Giallo e blu', en: 'Yellow and blue', c: ['#F5D10A', '#1B3F8B'] },
  { key: 'az', it: 'Azzurro', en: 'Blue', c: ['#1F6FD1', '#F4F6F8'] },
  { key: 'br', it: 'Bianco e rosso', en: 'White and red', c: ['#F4F6F8', '#D3202A'] },
  { key: 'ar', it: 'Arancione', en: 'Orange', c: ['#F47A1F', '#0B0B0B'] },
];
export const DEFAULT_KIT = (isEN) => ({ number: 10, flag: isEN ? 'none' : 'it', colors: KIT_COLORS[0].c });

// Quando è successo, dalla data d'inizio di un percorso fatto in Offside.
export function whenFromDate(iso) {
  const y = new Date(iso).getFullYear(), now = new Date().getFullYear();
  if (!Number.isFinite(y)) return 'y1';
  const d = now - y; return d <= 0 ? 'y0' : d === 1 ? 'y1' : d <= 3 ? 'y3' : 'old';
}

export function levelOf(score) { return score >= 55 ? 'rosso' : score >= 32 ? 'giallo' : 'verde'; }

const tx = (o, isEN) => (isEN ? o.en : o.it);

// regions: { zoneKey: { injuries: [...] } }; labels: { injuryKey: label } (inclusi gli extra)
export function zoneOfInjury(key, regions) {
  if (HISTORY_EXTRA[key]) return HISTORY_EXTRA[key].zone;
  for (const z of Object.keys(regions || {})) if ((regions[z].injuries || []).includes(key)) return z;
  return null;
}

// Calcola lo Scudo. data = { history, currentInjury, currentPain, wellnessLevel, screenings, preventionProgress,
// preventionTotals, warmupDays7, age, position, regions, injuryLabel, isEN }
export function computeShield(data) {
  const { history = [], currentInjury = null, currentPain = null, wellnessLevel = null, screenings = [], preventionProgress = {},
    preventionTotals = {}, warmupDays7 = 0, age = null, position = null, regions = {}, injuryLabel = (k) => k, isEN = false } = data;
  const Z = {};
  for (const z of SHIELD_ZONES) Z[z] = { L: BASE[z], R: BASE[z], reasons: [], plus: [], minus: [] };
  const addZ = (z, side, pts) => { if (!Z[z] || !pts) return; if (!SIDED[z] || side === 'B' || side === '?' || !side) { const k = side === '?' ? 0.85 : 1; Z[z].L += pts * k; Z[z].R += pts * k; } else Z[z][side] += pts; };
  const why = (z, o, kind = 'plus') => { if (Z[z]) Z[z][kind].push(o); };
  for (const z of Object.keys(BASE_WHY)) why(z, { t: tx(BASE_WHY[z], isEN), src: BASE_WHY[z].src, base: true });

  // 1 · infortunio in corso (percorso aperto in Offside)
  let current = null;
  if (currentInjury) {
    const z = zoneOfInjury(currentInjury, regions);
    if (z) { current = { key: currentInjury, zone: z, label: injuryLabel(currentInjury) };
      addZ(z, 'B', 45); why(z, { t: isEN ? `You are recovering from: ${current.label}. Follow your plan before thinking about prevention.` : `Sei in recupero da: ${current.label}. Prima viene il tuo percorso, poi la prevenzione.`, src: null, strong: true });
      if (currentPain != null && currentPain >= 3) { addZ(z, 'B', 12); why(z, { t: isEN ? `Pain logged in the last 14 days: up to ${currentPain}/10.` : `Dolore segnato negli ultimi 14 giorni: fino a ${currentPain}/10.`, src: null }); } }
  }

  // 2 · storico infortuni
  const watch = [];
  for (const h of history) {
    const w = WATCH[h.key]; const z = zoneOfInjury(h.key, regions); if (!w || !z) continue;
    const when = WHEN_OPTIONS.find((o) => o.key === h.when) || WHEN_OPTIONS[1];
    const times = TIMES_OPTIONS.find((o) => o.key === Math.min(3, h.times || 1)) || TIMES_OPTIONS[0];
    const f = when.f * times.f;
    let add = w.add; if (h.key === 'hamstring' && when.recent) add += 8;   // recente: 4,8 volte (Green 2020)
    addZ(z, h.side, add * f);
    if (w.other && SIDED[z] && (h.side === 'L' || h.side === 'R')) addZ(z, h.side === 'L' ? 'R' : 'L', w.other * f);
    for (const r of w.rel || []) addZ(r.zone, h.side, r.add * f);
    const label = injuryLabel(h.key);
    const sideTxt = h.side === 'L' ? (isEN ? 'left' : 'sinistra') : h.side === 'R' ? (isEN ? 'right' : 'destra') : '';
    why(z, { t: isEN ? `You had: ${label}${sideTxt ? ` (${sideTxt})` : ''}${(h.times || 1) > 1 ? `, ${h.times >= 3 ? '3+' : h.times} times` : ''}.` : `Hai avuto: ${label}${sideTxt ? ` (${sideTxt})` : ''}${(h.times || 1) > 1 ? `, ${h.times >= 3 ? '3 o più' : h.times} volte` : ''}.`, src: null, strong: true });
    for (const n of w.notes) why(z, { t: tx(n, isEN), src: n.src });
    for (const r of w.rel || []) { const n = w.notes.find((x) => x.src === 'green2020'); if (n) why(r.zone, { t: tx(n, isEN), src: n.src }); }
    watch.push({ id: h.id, key: h.key, zone: z, label, side: h.side, when: tx(when, isEN), times: h.times || 1, surgery: !!h.surgery,
      notes: w.notes.map((n) => ({ t: tx(n, isEN), src: n.src, gen: n === GENERAL })), fix: w.fix ? { t: tx(w.fix, isEN), src: w.fix.src } : null });
  }

  // 3 · carico e fatica dai check-in
  if (wellnessLevel === 'rosso' || wellnessLevel === 'giallo') {
    const pts = wellnessLevel === 'rosso' ? 12 : 6;
    for (const z of MUSCLE_ZONES) { addZ(z, 'B', pts); why(z, { t: isEN ? 'Your check-ins point to little recovery: among professionals, with 4 days or less between matches (instead of 6 or more) muscle injuries rise by 32%.' : 'I tuoi check-in indicano poco recupero: tra i professionisti, con 4 giorni o meno tra due partite (invece di 6 o più) le lesioni muscolari aumentano del 32%.', src: 'bengtsson2013' }); }
  }

  // 4 · età
  const ageN = parseInt(age, 10);
  if (ageN >= 30) { addZ('calf_region', 'B', 10); addZ('thigh', 'B', 5);
    why('calf_region', { t: isEN ? 'Age is one of the factors most linked to calf strains.' : "L'età è tra i fattori più legati agli strappi al polpaccio.", src: 'green2017' });
    why('thigh', { t: isEN ? 'Older age is among the strongest risk factors for hamstring strains.' : "L'età è tra i fattori più forti per lo stiramento al flessore.", src: 'green2020' }); }

  // 5 · screening con la fotocamera (ultimi 60 giorni, il più recente per tipo)
  const since = Date.now() - 60 * 864e5;
  for (const test of ['squat', 'balance']) {
    const s = screenings.find((e) => e.test === test && new Date(e.date).getTime() >= since);
    if (!s || !s.result || !['giallo', 'rosso'].includes(s.result.level)) continue;
    const side = s.result.side === 'left' ? 'L' : s.result.side === 'right' ? 'R' : 'B', hi = s.result.level === 'rosso';
    const sideTxt = side === 'L' ? (isEN ? 'left' : 'sinistro') : side === 'R' ? (isEN ? 'right' : 'destro') : '';
    if (test === 'squat') { addZ('knee', side, hi ? 14 : 8); why('knee', { t: isEN ? `In the camera squat test your ${sideTxt ? `${sideTxt} knee` : 'knees'} drifted inward: something to train, not a prediction.` : `Nello squat con la fotocamera ${sideTxt ? `il ginocchio ${sideTxt} tende` : 'le ginocchia tendono'} ad andare verso l'interno: è da allenare, non è una previsione.`, src: 'screening' }); }
    else { addZ('ankle_foot', side, hi ? 12 : 8); addZ('knee', side, hi ? 6 : 4); why('ankle_foot', { t: isEN ? `In the camera balance test ${sideTxt ? `your ${sideTxt} side was` : 'you were'} less stable: something to train, not a prediction.` : `Nell'equilibrio con la fotocamera ${sideTxt ? `il lato ${sideTxt} è meno stabile` : "l'appoggio è poco stabile"}: è da allenare, non è una previsione.`, src: 'screening' }); }
  }

  // 6 · ruolo
  if (position === 'portiere') for (const z of ['shoulder_arm', 'hand_wrist']) { addZ(z, 'B', 14); why(z, { t: isEN ? 'As a goalkeeper, shoulders and hands work on every dive and catch.' : 'Da portiere spalle e mani lavorano a ogni tuffo e a ogni presa.', src: null }); }

  // 7 · prevenzione fatta (toglie punti)
  for (const z of SHIELD_ZONES) {
    const done = Object.values(preventionProgress[z] || {}).filter(Boolean).length, tot = preventionTotals[z] || 0;
    if (done > 0) { addZ(z, 'B', -Math.min(15, 3 * done)); why(z, { t: isEN ? `Prevention for this area: ${done}/${tot} exercises done.` : `Prevenzione di questa zona: ${done}/${tot} esercizi fatti.`, src: null }, 'minus'); }
  }
  if (warmupDays7 >= 2) for (const z of LEG_ZONES) { addZ(z, 'B', -5); why(z, { t: isEN ? `Preventive warm-up done ${warmupDays7} times in the last 7 days: FIFA 11+-style warm-ups reduce injuries.` : `Riscaldamento preventivo fatto ${warmupDays7} volte negli ultimi 7 giorni: i riscaldamenti tipo FIFA 11+ riducono gli infortuni.`, src: 'fifaMeta' }, 'minus'); }

  // punteggi finali
  const zones = {};
  for (const z of SHIELD_ZONES) {
    const L = Math.max(0, Math.min(100, Math.round(Z[z].L))), R = Math.max(0, Math.min(100, Math.round(Z[z].R))), score = SIDED[z] ? Math.max(L, R) : L;
    zones[z] = { key: z, L, R, score, level: levelOf(score), levelL: levelOf(L), levelR: levelOf(R), plus: Z[z].plus, minus: Z[z].minus,
      side: SIDED[z] && Math.abs(L - R) >= 8 ? (L > R ? 'L' : 'R') : null };
  }
  // priorità: solo le zone in giallo o in rosso, dalla più alta (le verdi non sono una priorità)
  const top = SHIELD_ZONES.slice().sort((a, b) => zones[b].score - zones[a].score).filter((z) => zones[z].level !== 'verde').slice(0, 3);
  return { zones, top, current, watch, personal: history.length > 0 || !!current || screenings.length > 0 || wellnessLevel === 'rosso' || wellnessLevel === 'giallo' };
}
