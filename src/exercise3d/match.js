// src/exercise3d/match.js
// Quale dimostrazione 3D va con un esercizio: si guarda il nome (italiano o inglese) e, quando lo stesso nome
// indica tecniche diverse, anche il "Come si fa", così la demo mostra esattamente quello che c'è scritto.
// File piccolo: l'app lo carica subito, three.js e le pose arrivano solo quando si apre una dimostrazione.
const RULES = [
  { id: 'nordic', test: /\bnordic\b/i },
  { id: 'copenhagen_short', test: /copenhagen corto|short copenhagen/i },
  { id: 'copenhagen_knee', test: /copenhagen plank.*(ginocchio|knee)/i },
  { id: 'copenhagen_knee', test: /tipo copenhagen|copenhagen-style/i, how: /ginocchio della gamba inferiore a terra|(bottom|lower) knee/i },
  { id: 'copenhagen_long', test: /tipo copenhagen|copenhagen-style/i, how: /solleva la gamba inferiore|(lift|raise|bring) the (bottom|lower) leg/i },
  { id: 'copenhagen_knee', test: /tipo copenhagen|copenhagen-style/i, noHow: true },
  { id: 'squat_toes', test: /squat con salita sulle punte|squats? (to|with) (a )?(toe|calf) raise/i },
  { id: 'squat_single', test: /squat monopodalic|squat su una gamba|single-leg squat|one-leg squat/i, not: /test/i },
  { id: 'wall_sit_60', test: /squat isometrico a parete|wall[- ]?sit|isometric wall squat/i, both: /isometria del quadricipite|quad(riceps)? isometric|circa 60°|about 60°/i },
  { id: 'wall_sit', test: /squat isometrico a parete|wall[- ]?sit|isometric wall squat/i },
  { id: 'wall_sit', test: /rinforzo isometrico del quadricipite|isometric quadriceps strengthening/i },
  { id: 'squat', test: /\bsquat/i, not: /monopod|single|una gamba|isometric|parete|wall|salto|jump|punte|toe|calf|test|riduci|reduce|avoid|evita|profond|deep/i },
  { id: 'side_plank', test: /plank laterale|side plank/i, not: /copenhagen|adduttor|adductor/i },
  { id: 'plank_rotation', test: /plank con rotazione|plank with rotation|rotational plank/i },
  { id: 'plank_knees', test: /plank a ginocchia|knee plank|plank on (your )?knees|kneeling plank/i },
  { id: 'plank', test: /\bplank\b/i, not: /laterale|side|rotazion|rotation|ginocchia|knee|copenhagen/i },
  { id: 'bird_dog', test: /bird-?dog/i },
  { id: 'bridge_single', test: /ponte.*(una gamba|monopodalic)|(single|one)-leg(ged)? (glute )?bridge|bridge on one leg/i },
  { id: 'bridge', test: /\bponte\b|\bbridge\b/i, not: /una gamba|single|one-leg/i },
  { id: 'clamshell_band', test: /clamshell/i, both: /elastico|band/i },
  { id: 'clamshell', test: /clamshell/i },
  { id: 'side_leg_raise', test: /sollevamento gamba laterale|side-lying (leg|hip) (raise|lift|abduction)|side leg (raise|lift)/i },
  { id: 'clamshell', test: /rinforzo abduttori e gluteo medio|hip abductor and glute(us)? med/i },
  { id: 'lunge_lateral', test: /affond[oi] lateral|lateral lunge|side lunge/i },
  { id: 'lunge', test: /\baffond[oi]\b|\blunges?\b/i, not: /lateral|later|side|corsa|run|stretching|dinamic|walking/i },
  { id: 'calf_ecc_bent', test: /calf raises? eccentric/i, both: /ginocchio piegato|bent[- ]knee|knee bent/i },
  { id: 'calf_ecc_step', test: /calf raises? eccentric|eccentric calf raise/i, how: /gradino|step/i },
  { id: 'calf_ecc_step', test: /calf raises eccentrici: sali su due gambe|eccentric calf raises: rise on two legs/i },
  { id: 'calf_ecc', test: /calf raises? eccentric|eccentric calf raise/i },
  { id: 'calf_fast', test: /calf raises? esplosiv|explosive calf/i },
  { id: 'calf_support', test: /calf raises? assistit|assisted (two-leg )?calf/i },
  { id: 'calf_both', test: /calf raises?|heel raises?/i, not: /peso aggiuntivo|added weight|weighted|squat|count|conta|test/i },
  { id: 'step_up', test: /step-?up/i },
  { id: 'step_down_lat', test: /step-?down laterale|lateral step-?down/i },
  { id: 'step_down_ecc', test: /rinforzo eccentrico (leggero|del quadricipite)|lavoro eccentrico del quadricipite|eccentric quad|light eccentric/i, how: /gradino|step/i },
  { id: 'squat', slow: true, test: /rinforzo eccentrico del quadricipite|lavoro eccentrico del quadricipite|eccentric quad/i, how: /squat|accosciat/i },
  { id: 'step_down_ecc', test: /rinforzo eccentrico (leggero|del quadricipite)|lavoro eccentrico del quadricipite|eccentric quad|light eccentric/i, noHow: true },
  { id: 'step_down', test: /step-?down/i },
  { id: 'hip_flexion_band', test: /flessor[ei] dell'anca con elastico|hip flexor.*band|banded hip flexion/i },
  { id: 'band_walk', test: /cammino laterale con elastico|lateral band walk|band(ed)? (side|lateral) walk|monster walk|lateral walk with (a )?band/i },
  { id: 'band_abduction', test: /(gluteo medio|abduttori).*elastico|elastico.*abdu|banded (hip )?abduction|(glute med(ius)?|hip abductors?).*(band|elastic)/i, not: /clamshell|cammino|walk/i },
  { id: 'balance_ball', test: /equilibrio.*(palla|pallone)|lancio e presa.*equilibrio|balance.*ball|ball.*(single leg|one leg)|single-leg.*(pass|catch|throw)/i },
  { id: 'balance_pad', test: /(equilibrio|balance|monopodalic).*(superficie instabile|cuscin|unstable|pad|cushion)/i },
  { id: 'balance', test: /equilibrio su una gamba|equilibrio sulla gamba|equilibrio monopodalico|esercizi di equilibrio|resistenza in appoggio monopodalico|single-leg (balance|stance)|balance on (one|the injured|your injured|the operated) leg|balance exercises/i, not: /rimbalz|bounce|test|palla|ball|instabil|unstable|cuscin|cushion/i },
  { id: 'jump_land', test: /salti con atterraggio morbido|salti leggeri controllati|salti bipodalici|salti sul posto|salti e atterraggi controllati|soft landing|light controlled jumps|small jumps|two-footed jumps|two-leg jumps|jumps on the spot|controlled jumps and landings/i, not: /lateral|later|in lunghezza|broad|test|sprint|cambi|scatti|rimbalz/i },
  // spalla e braccio
  { id: 'er_ir_band', test: /rotazione esterna e interna con elastico|external and internal rotation with a band/i },
  { id: 'iso_rotation', test: /isometric[oa]? in rotazione|isometric holds? in internal and external rotation/i },
  { id: 'er_band', test: /rotazione esterna con elastico|external rotation with a band|cuffia dei rotatori con elastico|rotator cuff.*band/i },
  { id: 'ir_band', test: /rotazione interna con elastico|internal rotation with a band/i },
  { id: 'lateral_raise', test: /sollevamenti laterali|lateral raises? below/i },
  { id: 'scap_squeeze', test: /stringi le scapole|squeeze (your )?shoulder blades/i },
  { id: 'pendulum', test: /pendolo|pendulum/i },
  { id: 'wall_pushup_plus', test: /push-up plus|wall push-up plus/i },
  { id: 'pushup_knuckles', test: /flessioni sulle nocche|push-up sulle nocche|knuckle push-ups|push-ups on knuckles/i },
  { id: 'biceps_curl', test: /curl del bicipite|bicep curls? emphasi[sz]ing|biceps curl.*slow/i },
  { id: 'biceps_iso', test: /isometrico del bicipite|isometric bicep/i },
  { id: 'cross_body_stretch', test: /capsula posteriore|posterior capsule|cross-body/i },
  // allungamenti e mobilità
  { id: 'stretch_quad_ham', test: /stretching (quotidiano )?di quadricipite e ischiocrurali|(daily )?quadriceps and hamstring stretching/i },
  { id: 'stretch_ham_hipflex', test: /ischiocrurali e flessori dell'anca|hamstring and hip flexor stretch/i },
  { id: 'stretch_calf', test: /stretching (dolce )?del polpaccio|calf stretch/i },
  { id: 'stretch_quad', test: /stretching (dolce )?del quadricipite|quadriceps stretch/i },
  { id: 'stretch_adductor', test: /stretching dolce degli adduttori|adductor stretch/i },
  { id: 'knee_chest_glute', test: /porta il ginocchio verso il petto|bring your knee toward your chest/i },
  { id: 'knee_chest', test: /mobilità dell'anca in flessione|hip mobility in flexion/i },
  { id: 'stretch_glute_seated', test: /muscolatura glutea e dell'anca|glute and hip (muscle )?stretch/i },
  { id: 'hip_rotation_seated', test: /anca in rotazione, da seduto|hip (rotation|mobility in rotation).*seated/i },
  { id: 'stretch_itb', test: /banda ileotibiale|it band stretch|iliotibial/i },
  { id: 'pelvic_tilt', test: /mobilità lombare dolce|gentle (lower back|lumbar) mobility/i },
  { id: 'cat_camel', test: /cat-camel/i },
  { id: 'ankle_alphabet', test: /alfabeto con la caviglia|ankle alphabet/i },
  { id: 'ankle_mobility', test: /mobilità della caviglia|ankle mobility/i },
  { id: 'hip_mobility', test: /mobilità dell'anca in tutte le direzioni|mobilità dinamica dell'anca|hip mobility in all directions|dynamic hip mobility/i },
  { id: 'prone_hip_ext', test: /mobilità dell'anca in estensione|hip mobility in extension/i },
  { id: 'quad_set', test: /contrazioni isometriche leggere del quadricipite|isometria leggera del quadricipite|attivazione del quadricipite|isometric quad(riceps)? contractions|light quadriceps isometric|inner quad/i },
  { id: 'tke', test: /terminal knee extension/i },
  { id: 'toe_raise', test: /tibiale anteriore|tibialis anterior/i },
  { id: 'hip_flex_iso', test: /solleva il ginocchio verso il petto con|lift your knee toward your chest against/i },
  { id: 'heel_press', test: /spingi il tallone contro il|press your heel into the floor/i },
  // andature del riscaldamento
  { id: 'run_skip_kick', test: /skip e calciata dietro|high knees and heel kicks/i },
  { id: 'run_hip_open_close', test: /apertura e chiusura dell'anca|hip out and hip in/i },
  { id: 'run_lateral', test: /corsa laterale e incrociata|sideways and crossover running/i },
  { id: 'run_cut', test: /^cambi di direzione controllati$|^controlled changes of direction$/i },
  { id: 'adductor_squeeze', test: /isometric[oa]? (degli|leggero degli) adduttori|adduttori, intensit|schiaccia (dolcemente )?un cuscino|adduzione isometrica|adductor squeeze|isometric adductor|isometric adduction|squeeze a (soft )?(pillow|ball|cushion)/i, not: /copenhagen|plank/i },
];
export const DEMO_IDS = [...new Set(RULES.map((r) => r.id))];
// ex: l'oggetto esercizio ({ text, howTo }) oppure solo il testo
export function demoFor(ex) {
  if (!ex) return null;
  const text = typeof ex === 'string' ? ex : ex.text || '', how = typeof ex === 'string' ? '' : ex.howTo || '';
  const name = String(text).replace(/\s*\(.*$/, '');   // solo il nome, senza serie e ripetizioni
  for (const r of RULES) {
    if (!r.test.test(name) || (r.not && r.not.test(name))) continue;
    if (r.how && !r.how.test(how)) continue;
    if (r.noHow && how) continue;
    if (r.both && !(r.both.test(name) || r.both.test(how))) continue;
    return { id: r.id, slow: !!r.slow || /3-4 second/i.test(text) };
  }
  return null;
}
