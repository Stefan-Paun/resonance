// Jede Browser-Datei muss sich parsen lassen, auch die, die kein Test importiert (z. B. karte.js, hilfe.js).
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ordner = fileURLToPath(new URL("../public/", import.meta.url));

test("Alle public/*.js sind gültiges JavaScript (node --check)", () => {
  const dateien = readdirSync(ordner).filter((f) => f.endsWith(".js"));
  assert.ok(dateien.length > 5);
  for (const f of dateien) {
    const r = spawnSync(process.execPath, ["--check", ordner + f], { encoding: "utf8" });
    assert.equal(r.status, 0, `${f}: ${r.stderr}`);
  }
});
