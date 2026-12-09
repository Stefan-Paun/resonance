// Poster: der Himmel als SVG-Sternkarte (Planisphäre). Reine Funktion ohne DOM und ohne WebGL,
// deshalb in Node testbar. Die Ausgabe enthält nur Künstlernamen, Welten und Gewichte,
// weder Datum noch Uhrzeit noch Anzeigename.
import { welt, WELTEN } from "./welten.js";

const HINTERGRUND = "#070914";
const TEXT = "#d9deef", TEXT_LEISE = "#8c93ad", LINIE = "#2a3050";

/** XML-Escape für Text und Attribute. */
export function xmlEsc(s) {
  return String(s ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "") // in XML 1.0 verboten
    .replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
const n2 = (x) => (Math.round(x * 100) / 100).toString();

/**
 * @param sterne  Liste aus `sterne(snapshot)` (mit `je` je Zeitraum)
 * @param pos     Einheitsvektoren aus `positionen(sterne)`, gleiche Reihenfolge
 * @param opts    breite, hoehe, zeitraum ("4w"|"6m"|"1y"), welt (Filter oder null), paare (aus `sternbilder`),
 *                sprache ("de"|"en"), texte { titel, untertitel, sterne, namen, weltName(w) }
 */
export function posterSvg(sterne, pos, opts = {}) {
  const { breite = 1600, hoehe = 1000, zeitraum = "1y", welt: filter = null, paare = [], sprache = "de" } = opts;
  const T = { titel: sprache === "en" ? "My sky of music" : "Mein Musikhimmel", untertitel: "", ...(opts.texte || {}) };
  const weltName = (w) => (typeof T.weltName === "function" ? T.weltName(w) : (sprache === "en" ? (w.en || w.name) : w.name));

  // Mitte der Karte: der Zenit; Rand = Horizont bei -6° (tiefster Punkt in `positionen`).
  const cx = breite * 0.58, cy = hoehe * 0.5, R = Math.min(hoehe * 0.44, breite * 0.4);
  const projekt = (v) => {
    const el = (Math.asin(Math.max(-1, Math.min(1, v[1]))) * 180) / Math.PI;
    const az = Math.atan2(v[0], -v[2]);
    const r = (R * (90 - el)) / 96;
    return [cx + r * Math.sin(az), cy - r * Math.cos(az)];
  };

  let max = 0;
  for (const s of sterne) max = Math.max(max, s.je?.[zeitraum] || 0);
  const sichtbar = [];
  sterne.forEach((s, i) => {
    const g = max ? (s.je?.[zeitraum] || 0) / max : 0;
    if (g > 0 && (!filter || s.welt === filter) && pos[i]) sichtbar.push({ s, g, p: projekt(pos[i]) });
  });
  const nachId = new Map(sichtbar.map((x) => [x.s.id, x]));

  const teile = [];
  teile.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${breite}" height="${hoehe}" viewBox="0 0 ${breite} ${hoehe}" role="img" aria-labelledby="t">`);
  teile.push(`<title id="t">${xmlEsc(T.titel)}${T.untertitel ? " · " + xmlEsc(T.untertitel) : ""}</title>`);
  teile.push(`<rect width="${breite}" height="${hoehe}" fill="${HINTERGRUND}"/>`);
  // Gitterkuppel: Ringe alle 30° Höhe, Speichen alle 45° Azimut
  for (const el of [60, 30, 0]) teile.push(`<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2((R * (90 - el)) / 96)}" fill="none" stroke="${LINIE}" stroke-width="1"/>`);
  for (let a = 0; a < 360; a += 45) {
    const w = (a * Math.PI) / 180;
    teile.push(`<line x1="${n2(cx)}" y1="${n2(cy)}" x2="${n2(cx + R * Math.sin(w))}" y2="${n2(cy - R * Math.cos(w))}" stroke="${LINIE}" stroke-width="1" opacity=".5"/>`);
  }
  // Sternbilder
  for (const { a, b } of paare) {
    const A = nachId.get(a), B = nachId.get(b);
    if (!A || !B) continue;
    teile.push(`<line x1="${n2(A.p[0])}" y1="${n2(A.p[1])}" x2="${n2(B.p[0])}" y2="${n2(B.p[1])}" stroke="#5b6490" stroke-width="1" opacity=".55"/>`);
  }
  // Sterne: dunkle zuerst, helle obenauf
  const nachHelligkeit = [...sichtbar].sort((x, y) => x.g - y.g || (x.s.id < y.s.id ? -1 : 1));
  for (const { s, g, p } of nachHelligkeit) {
    const f = welt(s.welt).farbe, r = 1.6 + 6.4 * Math.pow(g, 0.7);
    teile.push(`<circle cx="${n2(p[0])}" cy="${n2(p[1])}" r="${n2(r)}" fill="${f}"/>`);
  }
  // Namen: nur die 12 hellsten
  const namen = [...sichtbar].sort((x, y) => y.g - x.g || (x.s.id < y.s.id ? -1 : 1)).slice(0, 12);
  for (const { s, g, p } of namen) {
    const r = 1.6 + 6.4 * Math.pow(g, 0.7);
    teile.push(`<text x="${n2(p[0] + r + 5)}" y="${n2(p[1] + 4)}" font-family="sans-serif" font-size="13" fill="${TEXT}">${xmlEsc(s.name)}</text>`);
  }
  // Kartusche links: Titel, Untertitel, Legende der Welten
  const x0 = breite * 0.04;
  teile.push(`<text x="${n2(x0)}" y="${n2(hoehe * 0.12)}" font-family="sans-serif" font-size="34" font-weight="700" fill="${TEXT}">${xmlEsc(T.titel)}</text>`);
  if (T.untertitel) teile.push(`<text x="${n2(x0)}" y="${n2(hoehe * 0.12 + 28)}" font-family="sans-serif" font-size="15" fill="${TEXT_LEISE}">${xmlEsc(T.untertitel)}</text>`);
  const proWelt = new Map();
  for (const { s } of sichtbar) proWelt.set(s.welt, (proWelt.get(s.welt) || 0) + 1);
  let y = hoehe * 0.3;
  for (const w of WELTEN) {
    const n = proWelt.get(w.id);
    if (!n) continue;
    teile.push(`<circle class="legende" cx="${n2(x0 + 6)}" cy="${n2(y - 5)}" r="6" fill="${w.farbe}"/>`);
    teile.push(`<text x="${n2(x0 + 22)}" y="${n2(y)}" font-family="sans-serif" font-size="15" fill="${TEXT}">${xmlEsc(weltName(w))} · ${n}</text>`);
    y += 28;
  }
  teile.push(`<text x="${n2(x0)}" y="${n2(hoehe - 36)}" font-family="sans-serif" font-size="12" fill="${TEXT_LEISE}">${xmlEsc(T.fuss || "Resonanz")}</text>`);
  teile.push("</svg>");
  return teile.join("\n") + "\n";
}
