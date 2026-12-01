// Tastaturhilfe: Overlay mit allen Kürzeln. Die Tabelle kommt aus KUERZEL und SZENE_TASTEN (daten.js),
// die Texte aus texte.js. Natives <dialog> mit showModal: Fokus bleibt drin, Esc schließt, danach
// geht der Fokus an das auslösende Element zurück.
import { KUERZEL, SZENE_TASTEN } from "./daten.js";
import { tx } from "./texte.js";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let dlg = null, zuletztFokus = null;

function zeilen(liste, name) {
  const T = tx().hilfe;
  return liste.map((k) => `<tr><th scope="row"><kbd>${esc(name(k))}</kbd></th><td>${esc(T.wirkung[k.wirkung])}</td></tr>`).join("");
}

function fuellen() {
  const T = tx().hilfe;
  const kopf = `<thead><tr><th scope="col">${esc(T.spalten[0])}</th><th scope="col">${esc(T.spalten[1])}</th></tr></thead>`;
  dlg.innerHTML = `
    <form method="dialog" class="hilfe-kopf"><h2 id="hilfe-h">${esc(T.titel)}</h2><button class="zu" aria-label="${esc(T.schliessen)}"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" stroke-width="1.3" fill="none"/></svg></button></form>
    <table><caption>${esc(T.kuerzel)}</caption>${kopf}<tbody>${zeilen(KUERZEL, (k) => k.taste.toUpperCase())}</tbody></table>
    <table><caption>${esc(T.szene)}</caption>${kopf}<tbody>${zeilen(SZENE_TASTEN, (k) => T.tasten[k.taste])}</tbody></table>
    <p class="hilfe-fuss">${esc(T.fuss)}</p>`;
}

/** Öffnet die Hilfe; der Fokus kehrt beim Schließen dorthin zurück, wo er vorher war. */
export function hilfeOeffnen() {
  dlg = dlg || document.getElementById("hilfe");
  if (!dlg || dlg.open) return;
  if (!dlg.dataset.bereit) {
    fuellen();
    dlg.dataset.bereit = "1";
    dlg.addEventListener("close", () => {
      const ziel = zuletztFokus; zuletztFokus = null;
      if (ziel && ziel.isConnected && ziel.focus) ziel.focus({ preventScroll: true });
    });
    // Klick auf den Hintergrund schließt
    dlg.addEventListener("click", (e) => {
      if (e.target !== dlg) return;
      const r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
    });
  }
  zuletztFokus = document.activeElement;
  dlg.showModal();
}

export const hilfeOffen = () => !!dlg && dlg.open;
