/* eslint-disable @typescript-eslint/no-require-imports */
// Erzeugt eine klickbare HTML-Vorschau der laufenden App in EINER Datei (für schnelles Feedback
// ohne Hosting). Voraussetzung: lokale Supabase-Umgebung mit Demo-Daten und `npm run dev` laufen.
//
//   node scripts/vorschau.cjs [Ausgabedatei]
//
// Enthalten sind alle Seiten, die von der Startseite aus erreichbar sind – einmal als Beraterin,
// einmal als Führungskraft. Navigation, Tabs und Scroll-Animationen funktionieren; Dialoge und
// Speichern nicht (es ist eine Momentaufnahme, keine laufende App).

const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.VORSCHAU_BASE ?? "http://localhost:3000";
const OUT = process.argv[2] ?? path.join(__dirname, "..", "vorschau", "kompass-vorschau.html");
const PASSWORD = "Kompass-Demo-2026";
const ROLES = [
  { key: "beraterin", label: "Beraterin (Lena)", email: "beraterin@kompass.example" },
  { key: "fuehrung", label: "Führungskraft (Katharina)", email: "leitung@kompass.example" },
];
const MAX_PAGES = 40;
const skip = (href) => /[?&](m|w|vorschlag)=/.test(href) || href.startsWith("/login") || href.startsWith("/kein-zugang");

async function dataUri(page, url, mime) {
  const res = await page.request.get(BASE + url);
  return `data:${mime};base64,${(await res.body()).toString("base64")}`;
}

(async () => {
  const browser = await chromium.launch();
  const templates = [];
  let css = "";

  for (const role of ROLES) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "de-DE" });
    const page = await ctx.newPage();
    await page.goto(BASE + "/login");
    await page.fill("input[name=email]", role.email);
    await page.fill("input[name=password]", PASSWORD);
    await Promise.all([page.waitForURL(BASE + "/"), page.click("button[type=submit]")]);

    const queue = ["/"];
    const seen = new Set(queue);
    let captured = 0;
    while (queue.length && captured < MAX_PAGES) {
      const route = queue.shift();
      const res = await page.goto(BASE + route, { waitUntil: "networkidle" });
      if (!res || res.status() !== 200) continue;
      await page.waitForTimeout(300);

      if (!css) {
        // Styles einmalig einsammeln; Schriften (nur lateinische Zeichensätze) einbetten.
        const collected = await page.evaluate(() => {
          const fonts = [];
          const walk = (rules, href) => {
            for (const rule of rules) {
              if (rule instanceof CSSFontFaceRule) {
                const range = rule.style.getPropertyValue("unicode-range");
                const normal = rule.style.getPropertyValue("font-style") !== "italic";
                const latin = range.startsWith("U+0-FF") || range.startsWith("U+100-2");
                const m = rule.cssText.match(/url\("([^"]+)"\)/);
                if (m && normal && latin) fonts.push({ ref: m[1], path: new URL(m[1], href).pathname });
              } else if (rule.cssRules && !(rule instanceof CSSStyleRule)) walk(rule.cssRules, href);
            }
          };
          const out = [];
          for (const sheet of document.styleSheets) {
            walk(sheet.cssRules, sheet.href ?? location.href);
            for (const rule of sheet.cssRules) out.push(rule.cssText);
          }
          return { css: out.join("\n"), fonts };
        });
        css = collected.css;
        for (const f of collected.fonts) css = css.split(`url("${f.ref}")`).join(`url("${await dataUri(page, f.path, "font/woff2")}")`);
      }

      const { html, links } = await page.evaluate(() => {
        const body = document.body.cloneNode(true);
        body.querySelectorAll("script, nextjs-portal, next-route-announcer, dialog, [hidden]").forEach((n) => n.remove());
        body.querySelectorAll(".reveal").forEach((n) => n.setAttribute("data-visible", "false"));
        const links = [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute("href"));
        return { html: body.innerHTML, links };
      });
      templates.push({ key: `${role.key}|${route}`, html });
      captured++;
      for (const href of links) {
        if (!seen.has(href) && !skip(href)) {
          seen.add(href);
          queue.push(href);
        }
      }
      process.stdout.write(`  ${role.key} ${route}\n`);
    }

    if (role === ROLES[0]) {
      // Logo als Daten einbetten – für alle Seiten identisch
      const imgs = new Set();
      for (const t of templates) for (const m of t.html.matchAll(/src="(\/brand\/[^"]+\.png)"/g)) imgs.add(m[1]);
      for (const src of imgs) {
        const uri = await dataUri(page, src, "image/png");
        globalThis.__imgs = { ...(globalThis.__imgs ?? {}), [src]: uri };
      }
    }
    // Zielfotos aus der Galerie, die auf den erfassten Seiten vorkommen
    const photos = new Set();
    for (const t of templates) for (const m of t.html.matchAll(/src="(\/vision\/[^"]+\.jpg)"/g)) photos.add(m[1]);
    for (const src of photos) {
      if (globalThis.__imgs?.[src]) continue;
      globalThis.__imgs = { ...(globalThis.__imgs ?? {}), [src]: await dataUri(page, src, "image/jpeg") };
    }
    await ctx.close();
  }
  await browser.close();

  const imgs = globalThis.__imgs ?? {};
  for (const t of templates) for (const [src, uri] of Object.entries(imgs)) t.html = t.html.split(`src="${src}"`).join(`src="${uri}"`);

  const stand = new Intl.DateTimeFormat("de-DE", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Berlin" }).format(new Date());
  const doc = `<!doctype html>
<html lang="de" class="h-full antialiased">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Kompass – klickbare Vorschau</title>
<style>${css}</style>
<style>
  #vs-bar{position:sticky;top:0;z-index:60;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:.5rem .75rem;padding:.5rem 1rem;background:#1d1d1f;color:#f5f5f7;font:500 12px/1.4 "DM Sans Variable",Arial,sans-serif}
  #vs-bar button{border:0;border-radius:999px;padding:.3rem .8rem;font:inherit;color:#f5f5f7;background:rgb(255 255 255/.14);cursor:pointer}
  #vs-bar button[aria-pressed=true]{background:#d3d800;color:#00325b}
  #vs-bar span{opacity:.7}
  #vs-app header.sticky{top:0}
  #vs-toast{position:fixed;left:50%;bottom:5.5rem;z-index:70;transform:translate(-50%,1rem);padding:.7rem 1.1rem;border-radius:999px;background:#1d1d1f;color:#fff;font:500 14px/1.3 "DM Sans Variable",Arial,sans-serif;opacity:0;pointer-events:none;transition:all .4s cubic-bezier(.16,1,.3,1);max-width:90vw;text-align:center}
  #vs-toast.on{opacity:1;transform:translate(-50%,0)}
</style>
</head>
<body class="min-h-full">
<div id="vs-bar">
  <span>Klickbare Vorschau · Demo-Daten · Stand ${stand}</span>
  ${ROLES.map((r, i) => `<button type="button" data-role="${r.key}" aria-pressed="${i === 0}">${r.label}</button>`).join("")}
</div>
<div id="vs-app"></div>
<div id="vs-toast" role="status"></div>
${templates.map((t) => `<template data-key="${t.key.replace(/"/g, "&quot;")}">${t.html}</template>`).join("\n")}
<script>
(function () {
  var app = document.getElementById("vs-app"), toastEl = document.getElementById("vs-toast"), timer;
  var state = { role: "${ROLES[0].key}", path: "/" };
  function toast(text) { toastEl.textContent = text; toastEl.classList.add("on"); clearTimeout(timer); timer = setTimeout(function () { toastEl.classList.remove("on"); }, 2600); }
  function find(key) { var all = document.querySelectorAll("template"); for (var i = 0; i < all.length; i++) if (all[i].getAttribute("data-key") === key) return all[i]; return null; }
  function animate() {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.setAttribute("data-visible", "true"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    app.querySelectorAll(".reveal").forEach(function (el) { io.observe(el); });
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return; co.unobserve(e.target);
        var el = e.target, to = Number(el.getAttribute("data-countup")) || 0, dec = Number(el.getAttribute("data-decimals")) || 0;
        var pre = el.getAttribute("data-prefix") || "", suf = el.getAttribute("data-suffix") || "";
        var fmt = new Intl.NumberFormat("de-DE", { minimumFractionDigits: dec, maximumFractionDigits: dec }), t0 = performance.now();
        (function tick(now) { var t = Math.min(1, (now - t0) / 1400), k = t === 1 ? 1 : 1 - Math.pow(2, -10 * t); el.textContent = pre + fmt.format(to * k) + suf; if (t < 1) requestAnimationFrame(tick); })(t0);
      });
    });
    app.querySelectorAll("[data-countup]").forEach(function (el) { co.observe(el); });
  }
  function render(push) {
    var tpl = find(state.role + "|" + state.path) || find(state.role + "|" + state.path.split("?")[0]);
    if (!tpl) { toast("Diese Ansicht ist in der Vorschau nicht enthalten."); return false; }
    app.innerHTML = tpl.innerHTML;
    window.scrollTo(0, 0);
    document.querySelectorAll("#vs-bar button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-role") === state.role)); });
    if (push) history.pushState(null, "", "#" + state.role + "|" + state.path);
    animate();
    return true;
  }
  function go(role, path, push) { var prev = { role: state.role, path: state.path }; state.role = role; state.path = path; if (!render(push)) { state.role = prev.role; state.path = prev.path; } }
  document.addEventListener("click", function (e) {
    var roleBtn = e.target.closest("#vs-bar button");
    if (roleBtn) { go(roleBtn.getAttribute("data-role"), "/", true); return; }
    var a = e.target.closest("#vs-app a[href]");
    if (a) { e.preventDefault(); var href = a.getAttribute("href"); if (href.charAt(0) === "/") go(state.role, href, true); return; }
    if (e.target.closest("#vs-app button")) { e.preventDefault(); toast("Dialoge und Speichern sind in der Vorschau noch nicht aktiv."); }
  });
  document.addEventListener("submit", function (e) { e.preventDefault(); });
  window.addEventListener("popstate", function () {
    var parts = decodeURIComponent(location.hash.slice(1)).split("|");
    if (parts.length === 2) { state.role = parts[0]; state.path = parts[1]; } else { state.role = "${ROLES[0].key}"; state.path = "/"; }
    render(false);
  });
  render(false);
})();
</script>
</body>
</html>`;

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, doc);
  console.log(`\n${templates.length} Seiten → ${OUT} (${(doc.length / 1024 / 1024).toFixed(1)} MB)`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
