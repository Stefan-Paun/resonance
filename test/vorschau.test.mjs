// Link-Vorschau (#3): Open Graph und Twitter-Card zeigen auf Bilder, die in public/ wirklich liegen.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const BASIS = "https://stefanpaun.page/resonanz/";
/** Alle <meta property|name="…" content="…"> als Map (letzter gewinnt). */
const meta = new Map([...html.matchAll(/<meta\s+(?:property|name)="([^"]+)"\s+content="([^"]*)"/g)].map((m) => [m[1], m[2]]));

/** Breite und Höhe aus JPEG (SOF) oder PNG (IHDR), ohne Abhängigkeit. */
function abmessungen(buf) {
  if (buf.readUInt32BE(0) === 0x89504e47) return { typ: "image/png", w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  assert.equal(buf.readUInt16BE(0), 0xffd8, "weder PNG noch JPEG");
  let i = 2;
  while (i < buf.length) {
    const marker = buf.readUInt16BE(i), laenge = buf.readUInt16BE(i + 2);
    if (marker >= 0xffc0 && marker <= 0xffcf && ![0xffc4, 0xffc8, 0xffcc].includes(marker)) return { typ: "image/jpeg", h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    i += 2 + laenge;
  }
  throw new Error("kein SOF gefunden");
}

const bildPfad = (url) => {
  assert.ok(url.startsWith(BASIS), `${url} liegt nicht unter ${BASIS}`);
  return new URL("../public/" + url.slice(BASIS.length), import.meta.url);
};

test("Vorschau: alle og:image/twitter:image-URLs zeigen auf vorhandene, nicht leere Dateien in public/", () => {
  const urls = [...html.matchAll(/<meta\s+(?:property|name)="(?:og:image|twitter:image)"\s+content="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(urls.length >= 2, "og:image und twitter:image fehlen");
  for (const u of urls) {
    const st = statSync(bildPfad(u));
    assert.ok(st.size > 0, u);
    assert.ok(st.size < 300 * 1024, `${u} ist größer als 300 kB`);
  }
});

test("Vorschau: Format und Größe stimmen mit den Angaben im Kopf überein", () => {
  const buf = readFileSync(bildPfad(meta.get("og:image")));
  const { typ, w, h } = abmessungen(buf);
  assert.equal(meta.get("og:image:type"), typ);
  assert.equal(Number(meta.get("og:image:width")), w);
  assert.equal(Number(meta.get("og:image:height")), h);
  assert.ok(w >= 1200 && Math.abs(w / h - 1.91) < 0.05, `${w}×${h} ist kein Großbild-Format`);
  assert.equal(meta.get("twitter:image"), meta.get("og:image"));
});

test("Vorschau: Twitter-Card, Alt-Texte und Sprachen sind gesetzt", () => {
  assert.equal(meta.get("twitter:card"), "summary_large_image");
  for (const k of ["twitter:title", "twitter:description", "og:image:alt", "twitter:image:alt"]) assert.ok((meta.get(k) || "").length > 10, k);
  assert.equal(meta.get("og:locale"), "de_AT");
  assert.equal(meta.get("og:locale:alternate"), "en_GB");
});
