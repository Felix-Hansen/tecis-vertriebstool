/* eslint-disable @typescript-eslint/no-require-imports */
// Wandelt die klickbare Vorschau (vorschau/kompass-vorschau.html) in eine Fassung um, die sich
// als Seite direkt in Claude veröffentlichen lässt: ohne Dokumentgerüst, ohne Verlaufseinträge
// und ohne die tecis-Wortmarke (veröffentlichte Seiten tragen keine fremde Marke).
//
//   node scripts/vorschau-artifact.cjs [Quelle] [Ziel]

const fs = require("fs");
const path = require("path");

const SRC = process.argv[2] ?? path.join(__dirname, "..", "vorschau", "kompass-vorschau.html");
const OUT = process.argv[3] ?? path.join(__dirname, "..", "vorschau", "kompass-vorschau-seite.html");

let html = fs.readFileSync(SRC, "utf8");
const styles = [...html.matchAll(/<style>[\s\S]*?<\/style>/g)].map((m) => m[0]).join("\n");
let body = html.slice(html.indexOf("<body"), html.lastIndexOf("</body>"));
body = body.slice(body.indexOf(">") + 1);

// Wortmarke und Trennstrich entfernen – übrig bleibt der Produktname.
body = body.replace(/<img[^>]*alt="tecis"[^>]*>/g, "").replace(/<span aria-hidden="true" class="h-5 w-px bg-current opacity-25"><\/span>/g, "");
// Veröffentlichte Seiten dürfen die Adresse nicht frei verändern.
body = body.replace('if (push) history.pushState(null, "", "#" + state.role + "|" + state.path);', "");

const page = `<title>Kompass Vorschau</title>
${styles}
<style>
  body { background: #f5f5f7; color: #1d1d1f; font-size: 16px; -webkit-font-smoothing: antialiased; }
  #vs-bar { top: env(safe-area-inset-top, 0px); }
</style>
${body}`;

fs.writeFileSync(OUT, page);
console.log(`${OUT} (${(page.length / 1024 / 1024).toFixed(1)} MB) · Wortmarken übrig: ${(page.match(/alt="tecis"/g) ?? []).length}`);
