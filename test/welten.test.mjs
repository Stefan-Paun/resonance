import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WELTEN, weltFuer, welt, weltenZuordnen } from "../public/welten.js";

test("Deutschrap: german + rap-artige Tags", () => {
  assert.equal(weltFuer(["hip hop", "rap", "german", "berlin", "pop rap", "trap"]), "deutschrap");
  assert.equal(weltFuer(["german", "hip hop", "rap"]), "deutschrap");
  assert.equal(weltFuer(["deutschrap"]), "deutschrap");
});

test("Deutsch + Pop ohne Rap ist Pop, nicht Deutschrap", () => {
  assert.equal(weltFuer(["german", "pop"]), "pop");
  assert.equal(weltFuer(["schlager", "german"]), "rock");
});

test("Internationaler Rap, Nacht, Latino, Elektro, Fokus", () => {
  assert.equal(weltFuer(["hip hop", "west coast hip hop", "g-funk"]), "rap");
  assert.equal(weltFuer(["r&b", "contemporary r&b", "alternative r&b", "dance-pop", "synth-pop", "pop"]), "nacht");
  assert.equal(weltFuer(["reggaeton", "trap latino", "latin", "latin trap", "hip hop", "pop"]), "latino");
  assert.equal(weltFuer(["phonk", "electronic"]), "elektro");
  assert.equal(weltFuer(["lo-fi"]), "fokus");
  assert.equal(weltFuer(["hard rock", "rock", "australian"]), "rock");
});

test("Großschreibung und Leerraum stören nicht", () => {
  assert.equal(weltFuer([" Hip Hop ", "GERMAN"]), "deutschrap");
});

test("Ohne Tags oder nur unbekannte Tags: Streulicht", () => {
  assert.equal(weltFuer([]), "streulicht");
  assert.equal(weltFuer(undefined), "streulicht");
  assert.equal(weltFuer(["2010s", "english", "berlin"]), "streulicht");
  assert.equal(welt("gibtsnicht").id, "streulicht");
});

test("Jede Welt hat Name, englischen Namen und eine Hex-Farbe", () => {
  for (const w of WELTEN) {
    assert.ok(w.name && w.en, w.id);
    assert.match(w.farbe, /^#[0-9a-f]{6}$/);
  }
  assert.equal(new Set(WELTEN.map((w) => w.id)).size, WELTEN.length);
});

test("Feature-Gäste ohne Tags erben die Welt ihrer Song-Partner", () => {
  const kuenstler = {
    a: { name: "Rapper", tags: ["german", "rap"] },
    b: { name: "Gast", tags: [] },
    c: { name: "Einsam", tags: [] },
  };
  const songs = [{ kuenstler: [{ id: "a" }, { id: "b" }] }];
  const zu = weltenZuordnen(kuenstler, songs);
  assert.equal(zu.get("a"), "deutschrap");
  assert.equal(zu.get("b"), "deutschrap");
  assert.equal(zu.get("c"), "streulicht");
});

test("Schnappschuss: Struktur stimmt und keine persönlichen Felder", () => {
  const d = JSON.parse(readFileSync(new URL("../data/snapshot.json", import.meta.url), "utf8"));
  assert.ok(d.erstellt && d.zeitraeume && d.kuenstler && Array.isArray(d.zuletzt));
  for (const k of ["4w", "6m", "1y"]) {
    assert.ok(d.zeitraeume[k].kuenstler.length > 0, k);
    assert.ok(d.zeitraeume[k].songs.length > 0, k);
  }
  const text = JSON.stringify(d);
  for (const verboten of ["display_name", "email", "@gmail", "playlist", "product", "\"country\":"]) {
    assert.ok(!text.includes(verboten), "enthält " + verboten);
  }
  const songs = Object.values(d.zeitraeume).flatMap((z) => z.songs);
  const zu = weltenZuordnen(d.kuenstler, songs);
  const streu = [...zu.values()].filter((w) => w === "streulicht").length;
  assert.ok(streu / zu.size < 0.25, `zu viele ohne Welt: ${streu}/${zu.size}`);
});

import { kapitelBauen } from "../public/kapitel.js";
import { sterne as sterneAus } from "../public/daten.js";

test("Kapitel: Namen mit HTML werden escaped, ohne Länder und Tags kein Absturz", () => {
  const snap = {
    erstellt: "2026-11-01T00:00:00Z",
    kuenstler: { a: { name: "<img src=x onerror=alert(1)>", tags: [], land: null }, b: { name: "Zweiter & Co", tags: [], land: null } },
    zeitraeume: {
      "4w": { kuenstler: ["a", "b"], songs: [{ id: "s1", name: "<b>Song</b>", kuenstler: [{ id: "a", name: "<img src=x onerror=alert(1)>" }], album: "A", cover: null, dauer_ms: 1000, erschienen: "2024-01-01", url: null }] },
      "6m": { kuenstler: ["b"], songs: [] },
      "1y": { kuenstler: [], songs: [] },
    },
    zuletzt: [],
  };
  const main = { innerHTML: "" };
  const liste = sterneAus(snap);
  const kapitel = kapitelBauen(main, snap, liste, {});
  assert.ok(kapitel.length >= 6);
  assert.ok(!kapitel.some((k) => k.id === "jahrgaenge" || k.id === "zuletzt"), "leere Song-Kapitel fallen weg");
  assert.ok(main.innerHTML.includes('href="https://stefanpaun.page/impressum.html"'), "Impressum-Link fehlt");
  assert.ok(main.innerHTML.includes('href="https://stefanpaun.page/datenschutz.html"'), "Datenschutz-Link fehlt");
  assert.ok(!main.innerHTML.includes("<img src=x"), "rohes HTML im Kapiteltext");
  assert.ok(main.innerHTML.includes("&lt;img src=x"), "Name sollte escaped erscheinen");
  assert.ok(main.innerHTML.includes("Zu keinem der 2 Sterne ist eine Herkunft bekannt"));
});

test("Kapitel: eigener Himmel mit Songtiteln behält Jahrgänge und Zuletzt", () => {
  const lied = (id, j) => ({ id, name: "Lied " + id, kuenstler: [{ id: "a", name: "A" }], album: "X", dauer_ms: 1000, erschienen: j + "-01-01", cover: "https://i.scdn.co/image/alt" });
  const snap = {
    erstellt: "2026-11-01T00:00:00Z", kuenstler: { a: { name: "A", tags: [], land: null, bild: "https://i.scdn.co/image/alt" } },
    zeitraeume: { "4w": { kuenstler: ["a"], songs: [] }, "6m": { kuenstler: ["a"], songs: [] }, "1y": { kuenstler: ["a"], songs: [lied("t1", 2019), lied("t2", 2024)] } },
    zuletzt: [{ song: lied("t1", 2019), um: null }],
  };
  const main = { innerHTML: "" };
  const kapitel = kapitelBauen(main, snap, sterneAus(snap), { eigener: true });
  assert.ok(kapitel.some((k) => k.id === "jahrgaenge") && kapitel.some((k) => k.id === "zuletzt"));
  assert.ok(!main.innerHTML.includes("scdn.co"), "kein Spotify-Bild in der Ansicht");
});

test("Kapitel: leerer Schnappschuss stürzt nicht ab", () => {
  const snap = { erstellt: "2026-11-01T00:00:00Z", kuenstler: {}, zeitraeume: { "4w": { kuenstler: [], songs: [] }, "6m": { kuenstler: [], songs: [] }, "1y": { kuenstler: [], songs: [] } }, zuletzt: [] };
  const main = { innerHTML: "" };
  kapitelBauen(main, snap, sterneAus(snap), {});
  assert.ok(main.innerHTML.includes("Acht Welten"));
});

import { spracheSetzen, tx, landName } from "../public/texte.js";

test("Englische Kapitel: Titel und Texte übersetzt, Länder per Intl", () => {
  const snap = JSON.parse(readFileSync(new URL("../data/snapshot.json", import.meta.url), "utf8"));
  spracheSetzen("en");
  try {
    const main = { innerHTML: "" };
    kapitelBauen(main, snap, sterneAus(snap), {});
    assert.ok(main.innerHTML.includes("Eight worlds, one sky."));
    assert.ok(main.innerHTML.includes("German rap"));
    assert.ok(main.innerHTML.includes("Germany"));
    assert.ok(main.innerHTML.includes('href="https://stefanpaun.page/en/legal-notice.html"'));
    assert.ok(main.innerHTML.includes('href="https://stefanpaun.page/en/privacy.html"'));
    assert.ok(!main.innerHTML.includes("Sterne stehen"));
    assert.equal(landName("AT"), "Austria");
    assert.equal(tx().ui.z4w, "4 wk");
  } finally { spracheSetzen("de"); }
  assert.equal(landName("AT"), "Österreich");
});

import { wandelKapitel, WANDEL_SCHWELLE } from "../public/kapitel.js";

test("Kapitel Wandel: leerer Schnappschuss oder fehlender Zeitraum lässt das Kapitel weg", () => {
  const leer = { erstellt: "2026-11-01T00:00:00Z", kuenstler: {}, zeitraeume: { "4w": { kuenstler: [], songs: [] }, "6m": { kuenstler: [], songs: [] }, "1y": { kuenstler: [], songs: [] } }, zuletzt: [] };
  const main = { innerHTML: "" };
  const kapitel = kapitelBauen(main, leer, sterneAus(leer), {});
  assert.ok(!kapitel.some((x) => x.id === "wandel"));
  const ohne4w = { erstellt: "2026-11-01T00:00:00Z", kuenstler: { a: { name: "A", tags: ["pop"] }, b: { name: "B", tags: ["rap"] } },
    zeitraeume: { "6m": { kuenstler: ["a"], songs: [] }, "1y": { kuenstler: ["a", "b"], songs: [] } }, zuletzt: [] };
  assert.ok(!kapitelBauen({ innerHTML: "" }, ohne4w, sterneAus(ohne4w), {}).some((x) => x.id === "wandel"));
});

test("Kapitel Wandel: steht direkt nach „Gerade“", () => {
  const snap = JSON.parse(readFileSync(new URL("../data/snapshot.json", import.meta.url), "utf8"));
  const kapitel = kapitelBauen({ innerHTML: "" }, snap, sterneAus(snap), {});
  assert.equal(kapitel.findIndex((x) => x.id === "wandel"), kapitel.findIndex((x) => x.id === "gerade") + 1);
});

test("Kapitel Wandel: echte Daten zeigen Tabelle mit Vorzeichen, Blick auf die Gewinner-Welt", () => {
  const snap = JSON.parse(readFileSync(new URL("../data/snapshot.json", import.meta.url), "utf8"));
  const main = { innerHTML: "" };
  const k = kapitelBauen(main, snap, sterneAus(snap), {}).find((x) => x.id === "wandel");
  assert.equal(k.spalten.length, 4);
  assert.ok(k.tabelle.length >= 2);
  assert.equal(k.steuer.zeitraum, "4w");
  assert.ok(k.steuer.blick, "Blick auf eine Welt");
  assert.ok(k.tabelle.every((z) => /[+−±]\d+</.test(z[3])), "Veränderung mit Vorzeichen, nicht nur Farbe");
  assert.ok(main.innerHTML.includes("Dein Wandel."));
});

test("Kapitel Wandel: unter der Schwelle Leertext, darüber Gewinner und Verlierer im Text", () => {
  const s = (id, welt, j, w) => ({ id, name: id, welt, je: { "1y": j, "6m": 0, "4w": w } });
  const ruhig = wandelKapitel([s("a", "rap", 1, 1), s("b", "pop", 1, 1.02)]);
  assert.ok(!ruhig.tabelle && ruhig.text === tx().kapitel.wandel.leer, `Schwelle ${WANDEL_SCHWELLE}`);
  const eineWelt = wandelKapitel([s("a", "rap", 1, 0.2)]);
  assert.ok(!eineWelt.tabelle, "eine Welt reicht nicht");
  const bewegt = wandelKapitel([s("a", "rap", 1, 3), s("b", "pop", 1, 1)]);
  assert.equal(bewegt.steuer.blick, "rap");
  assert.match(bewegt.text, /Rap & Hip-Hop wächst: übers Jahr 50 Prozent .* 75 Prozent \(\+25 Punkte\)/);
  assert.match(bewegt.text, /geschrumpft ist Pop, von 50 auf 25 Prozent/);
  assert.equal(bewegt.tabelle[1][3], '<span class="minus">−25</span>');
});
