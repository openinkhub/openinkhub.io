/**
 * E-E-A-T score for every built page: 24 checks, 345 points (Experience 80, Expertise 100, Authority 75, Trust 90).
 *   node tools/eeat-audit.mjs [folder]      folder of built pages (default: dist)
 * It reads what is on the page. Facts nobody has supplied (degrees, certificates, awards, registration numbers,
 * a named reviewer, events) count as missing until they are really there.
 */
import fs from "node:fs";
import path from "node:path";
const dir = process.argv[2] || "dist";
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (!/^(admin|assets|images|wp-content)$/.test(e.name)) walk(f); } else if (e.name.endsWith(".html") && e.name !== "404.html") files.push(f); } })(dir);
const text = (h) => h.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const OWN = /openinkhub|wa\.me|whatsapp\.com|facebook|instagram|linkedin|\/\/x\.com|google\.com\/maps|googletagmanager/;
const CHECKS = {
  Experience: [["Author bio", 15, (p) => p.author || p.team], ["Work history", 15, (p) => p.author || p.team], ["Publishing history", 15, (p) => p.author || /"datePublished"/.test(p.h)],
    ["First-hand experience", 15, (p) => /href="\/our-success-stories\/"|id="client-work"|case study/i.test(p.main)], ["Industry involvement", 10, (p) => /\b(speaker at|spoke at|member of the)\b/i.test(p.t)], ["Author photo", 10, (p) => /class="(author-box|person)[\s\S]{0,60}<img/.test(p.main)]],
  Expertise: [["Education", 15, (p) => /"alumniOf"|"credentialCategory": ?"degree"/.test(p.h)], ["Credentials", 15, (p) => /"hasCertification"/.test(p.h)], ["Affiliations", 15, (p) => /"worksFor"|"memberOf"|"publisher"|"provider"/.test(p.h)],
    ["Published works", 15, (p) => /href="\/author\//.test(p.main) || /\/author\//.test(p.f.replace(/\\/g, "/"))], ["Awards", 15, (p) => /"award"/.test(p.h)],
    ["Source citations", 15, (p) => [...p.main.matchAll(/href="(https?:[^"]+)"/g)].some((m) => !OWN.test(m[1]))], ["Content depth", 10, (p) => p.t.split(" ").length >= 600]],
  Authority: [["Organization verification", 15, (p) => /"(vatID|taxID|identifier|iso6523Code)"/.test(p.h)], ["Established publisher", 15, (p) => /"publishingPrinciples"/.test(p.h)],
    ["Expert review", 15, (p) => /"reviewedBy"/.test(p.h)], ["Social presence", 15, (p) => /"sameAs"/.test(p.h)], ["Industry expertise", 15, (p) => p.t.split(" ").length >= 300]],
  Trust: [["Contact details", 15, (p) => /mailto:|tel:/.test(p.h)], ["Author or organization", 15, (p) => /"@type": ?"Organization"/.test(p.h)], ["Structure", 15, (p) => /<h2/.test(p.h)],
    ["Social profiles", 15, (p) => /linkedin\.com\/company/.test(p.h)], ["Location", 15, (p) => /"addressLocality"/.test(p.h)], ["Dates", 15, (p) => /"dateModified"|<time /.test(p.h)]],
};
const sum = {}, miss = {}; let total = 0; const pages = [];
for (const f of files) {
  const h = fs.readFileSync(f, "utf8");
  if (/http-equiv="refresh"/i.test(h)) continue;
  const main = h.slice(h.indexOf("<main"), h.indexOf("</main>"));
  const p = { f, h, main, t: text(main), author: /rel="author"/.test(main) || /ProfilePage/.test(h), team: /class="person"/.test(main) };
  let s = 0;
  for (const [g, list] of Object.entries(CHECKS)) for (const [n, pts, fn] of list) { if (fn(p)) { s += pts; sum[g] = (sum[g] || 0) + pts; } else miss[`${g}: ${n}`] = (miss[`${g}: ${n}`] || 0) + 1; }
  total += s; pages.push([Math.round(s / 3.45), path.relative(dir, f)]);
}
const N = pages.length, max = { Experience: 80, Expertise: 100, Authority: 75, Trust: 90 };
console.log(`E-E-A-T: ${N} pages, average ${(total / N / 3.45).toFixed(1)}%`);
for (const g in max) console.log(`  ${g.padEnd(11)} ${Math.round((sum[g] || 0) / N / max[g] * 100)}%`);
console.log("Missing on (pages):"); for (const [k, v] of Object.entries(miss).sort((a, b) => b[1] - a[1])) console.log(`  ${String(v).padStart(4)}  ${k}`);
pages.sort((a, b) => a[0] - b[0]); console.log("Lowest:", pages.slice(0, 12).map((x) => x.join("% ")).join(" | "));
