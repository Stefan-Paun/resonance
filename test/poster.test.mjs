import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sterne, sternbilder, positionen } from "../public/daten.js";
import { posterSvg, xmlEsc } from "../public/poster.js";

const snap = JSON.parse(readFileSync(new URL("../data/snapshot.json", import.meta.url), "utf8"));
const liste = sterne(snap), pos = positionen(liste), paare = sternbilder(snap);

/** Einfacher Wohlgeformtheits-Check: Tags balancieren, Attribute in Anführungszeichen, keine nackten & oder <. */
function pruefeXml(xml) {
  const stapel = [];
  const re = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g;
  let rest = xml.replace(/^\s*<\?xml[^>]*\?>/, ""), letzte = 0, m;
  while ((m = re.exec(rest))) {
    assert.ok(!/</.test(rest.slice(letzte, m.index)), "nacktes < im Text: " + rest.slice(letzte, m.index).slice(0, 40));
    assert.ok(!/&(?!(amp|lt|gt|quot|#39);)/.test(rest.slice(letzte, m.index)), "nacktes & im Text");
    letzte = re.lastIndex;
    if (m[4]) continue;
    if (m[1]) assert.equal(stapel.pop(), m[2], "Tag nicht balanciert: " + m[2]); else stapel.push(m[2]);
  }
  assert.deepEqual(stapel, []);
  assert.equal(rest.slice(letzte).trim(), "");
}
// Sterne = Kreise mit Weltfarbe, aber ohne Legendenklasse
const anzahlSterne = (svg) => (svg.match(/<circle cx=[^>]*fill="#[0-9a-f]{6}"\/>/g) || []).length;

test("Poster: wohlgeformt, Hintergrund und Größe", () => {
  const svg = posterSvg(liste, pos, { paare });
  pruefeXml(svg);
  assert.match(svg, /^<svg [^>]*width="1600" height="1000" viewBox="0 0 1600 1000"/);
  assert.match(svg, /fill="#070914"/);
});

test("Poster: so viele Sternkreise wie leuchtende Sterne", () => {
  const imZeitraum = liste.filter((s) => s.je["1y"] > 0).length;
  const svg = posterSvg(liste, pos, { paare });
  assert.equal(anzahlSterne(svg), imZeitraum);
  assert.ok(imZeitraum > 50);
});

test("Poster: Zeitraum und Weltfilter fließen ein", () => {
  const vier = posterSvg(liste, pos, { paare, zeitraum: "4w" });
  const alle = posterSvg(liste, pos, { paare, zeitraum: "1y" });
  assert.equal(anzahlSterne(vier), liste.filter((s) => s.je["4w"] > 0).length);
  assert.ok(anzahlSterne(vier) < anzahlSterne(alle));
  const rap = posterSvg(liste, pos, { paare, welt: "rap" });
  assert.equal(anzahlSterne(rap), liste.filter((s) => s.welt === "rap" && s.je["1y"] > 0).length);
  pruefeXml(rap);
});

test("Poster: höchstens 12 Namen, & und < werden escaped", () => {
  const svg = posterSvg(liste, pos, { paare });
  assert.equal((svg.match(/<text [^>]*font-size="13"/g) || []).length, 12);
  const s = [{ id: "a", name: 'A&B <script>"x"</script>', welt: "rap", je: { "1y": 1 } }];
  const aus = posterSvg(s, [[0, 0.5, -0.87]], { texte: { titel: "T & <U>" } });
  pruefeXml(aus);
  assert.ok(!aus.includes("<script>"));
  assert.ok(aus.includes("A&amp;B &lt;script&gt;"));
  assert.ok(aus.includes("T &amp; &lt;U&gt;"));
  assert.equal(xmlEsc("a\u0001b"), "ab");
});

test("Poster: leere Liste liefert gültiges SVG", () => {
  const svg = posterSvg([], [], {});
  pruefeXml(svg);
  assert.ok(svg.includes("</svg>"));
});

test("Poster: deterministisch, in beiden Sprachen, ohne Datum und Uhrzeit", () => {
  assert.equal(posterSvg(liste, pos, { paare }), posterSvg(liste, pos, { paare }));
  const de = posterSvg(liste, pos, { paare, sprache: "de" }), en = posterSvg(liste, pos, { paare, sprache: "en" });
  assert.ok(de.includes("Mein Musikhimmel") && en.includes("My sky of music"));
  assert.ok(!/\d{4}-\d{2}-\d{2}|\d{1,2}:\d{2}|T\d{2}:/.test(de), "kein Datum, keine Uhrzeit");
  assert.ok(!/(file:|https?:\/\/(?!www\.w3\.org\/2000\/svg))|\/(home|Users)\//.test(de), "keine Pfade oder Links");
});
