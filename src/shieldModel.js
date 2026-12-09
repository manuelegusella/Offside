// src/shieldModel.js
// Il modello 3D dello Scudo si scarica una volta sola e si riusa (Home ↔ Scudo senza riscaricarlo).
// L'app lo chiede appena sa che servirà (onboarding, Home, Scudo): così arriva insieme al codice del 3D
// e non dopo. File piccolo e senza three.js: si può importare ovunque senza appesantire l'avvio.
export const SHIELD_MODEL_URL = `${import.meta.env.BASE_URL || '/'}models/xbot.glb`;
let pending = null;
export function prefetchShieldModel() {
  if (!pending) {
    pending = fetch(SHIELD_MODEL_URL)
      .then((r) => { if (!r.ok) throw new Error(`modello 3D: ${r.status}`); return r.arrayBuffer(); })
      .catch((err) => { pending = null; throw err; });   // senza rete: si riprova la volta dopo
  }
  return pending;
}
