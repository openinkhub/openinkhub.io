/**
 * Titles and meta descriptions for the 100 city guides, from search data (content/seo/city-search-volumes.json).
 * Each guide's title uses the phrase people search most in that city ("SEO company in Pune", "SEO services in
 * Delhi"...), in one of several title shapes, with the city's own angle kept from its current title. Descriptions
 * are built from the city's own sectors and localities. Writes title + desc into content/city-posts/*.json;
 * then run npm run city-posts.
 *
 *   node tools/city-titles.mjs [--dry]
 *
 * Skipped: entries with their own keyphrase (the Patna and Ranchi guides target "SEO in <city>" on purpose).
 * The description always contains "SEO agency" and the city, the guides' keyphrase.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "content", "city-posts");
const VOL = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "seo", "city-search-volumes.json"), "utf8"));
const YEAR = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "seo", "rules.json"), "utf8")).titleYear.blogYear;
const MAX_T = 60, MAX_D = 158, MIN_D = 120;
const dry = process.argv.includes("--dry");
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const TERMS = {
  company: { label: "SEO Company", lc: "SEO company", looking: "an SEO company", hire: "Hire an SEO company", plural: "SEO companies" },
  services: { label: "SEO Services", lc: "SEO services", looking: "SEO services", hire: "Get SEO services", plural: "SEO services" },
  agency: { label: "SEO Agency", lc: "SEO agency", looking: "an SEO agency", hire: "Choose an SEO agency", plural: "SEO agencies" },
  expert: { label: "SEO Experts", lc: "SEO experts", looking: "SEO experts", hire: "Work with SEO experts", plural: "SEO experts" },
};
const NO_DATA = ["company", "services", "company", "agency"]; // most Indian city searches say "company"
function termFor(file, city) {
  const key = city.toLowerCase().replace(/\s*\(.*?\)/, "").replace(/ and .*$/, "");
  const v = VOL[key];
  if (v) return Object.entries(v).sort((a, b) => b[1] - a[1] || (a[0] === "company" ? -1 : 1))[0][0];
  return NO_DATA[hash(file) % NO_DATA.length];
}

// title shapes: N = name as used in titles, T = term label, A = the city's angle
const SHAPES = [
  (N, T, A) => `${T} in ${N}: ${A}`,
  (N, T, A) => `${N} ${T}: ${A}`,
  (N, T, A) => `Top ${T} in ${N}: ${A}`,
  (N, T, A) => `Best ${T} in ${N}: ${A}`,
  (N, T, A) => `${N} ${T} for ${A}`,
];
// angle segments, minus generic words ("Local", "AI Search"...) so titles keep what is specific to the city
const GENERIC = /^(local|lead|voice|ai|seo|aeo|geo|aio|growth|search|local search|local seo|ai search|b2b search|local business seo|travel search|ai travel search|ai trip search)$/i;
const segs = (a) => a.split(/\s*,\s*|\s+&\s+/).map((x) => x.replace(/\s+(Local|Search|SEO)$/i, "").trim()).filter((x) => x && !GENERIC.test(x));
const joinSegs = (s) => (s.length === 1 ? s[0] : `${s.slice(0, -1).join(", ")} & ${s[s.length - 1]}`);

function title(c, term) {
  const old = c.title;
  const m = /^SEO Agency (?:in|for) (.+?):\s*(.+)$/.exec(old);
  if (!m) return null;
  let [, name, angle] = m;
  name = name.replace(/\s*\((Allahabad)\)/, "").replace(/^Aurangabad \(Sambhajinagar\)$/, "Sambhajinagar").replace(/, Chhattisgarh$/, "");
  angle = angle.replace(/\s+Growth$/, "");
  if (!segs(angle).length) angle = "Local & AI Search";
  const T = TERMS[term].label, h = hash(c.file);
  for (let k = 0; k < SHAPES.length; k++) {
    const shape = SHAPES[(h + k) % SHAPES.length];
    // the "for" shape reads badly with angles that already say "Search"/"SEO" twice; skip it when the angle has a city word
    for (let n = segs(angle).length; n >= 1; n--) {
      const t = `${shape(name, T, joinSegs(segs(angle).slice(0, n)))} in ${YEAR}`;
      if (t.length <= MAX_T && !/\bin\b.*\bin\b.*\bin \d{4}$/.test(t.replace(/ in \d{4}$/, "") + "")) return t;
    }
  }
  return `${T} in ${name} in ${YEAR}`.length <= MAX_T ? `${T} in ${name}: Local SEO in ${YEAR}` : null;
}

// lower-case a sector name, but keep acronyms (NRI, IT, MSME) as they are
const lc = (x) => (/^[A-Z][a-z]/.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x);
// two sectors: "a and b", or "a, b" when either already contains "and"
const both = (a, b) => (/ and /.test(a + b) ? `${a}, ${b}` : `${a} and ${b}`);
const DESCS = [
  (t, C, s1, s2, a1, a2) => `Looking for ${t.looking} in ${C}? Our SEO agency helps ${both(s1, s2)} in ${a1} and ${a2} win on Google, Maps and AI answers.`,
  (t, C, s1, s2, a1) => `${t.label} in ${C} for ${both(s1, s2)}: local SEO around ${a1}, AEO and GEO, from an SEO agency that tracks leads.`,
  (t, C, s1, s2, a1, a2) => `${t.hire} in ${C} from a team that knows ${a1} and ${a2}. Openink Hub is an SEO agency for ${both(s1, s2)} and AI search.`,
  (t, C, s1, s2, a1, a2) => `${C} ${t.lc} guide for ${both(s1, s2)}: ranking on Google and in ChatGPT, with SEO agency tips for ${a1} and ${a2}.`,
  (t, C, s1, s2, a1) => `Comparing ${t.plural} in ${C}? See what an SEO agency should do for ${both(s1, s2)}, from Google Business Profile in ${a1} to AI answers.`,
  (t, C, s1, s2, a1, a2) => `Need ${t.looking} in ${C}? See how our SEO agency grows enquiries for ${both(s1, s2)} across ${a1} and ${a2}.`,
  // shorter shapes (one sector, one locality) for cities with long sector names
  (t, C, s1, s2, a1) => `${t.label} in ${C} for ${s1}: Google Maps, local pages for ${a1}, AEO and GEO, explained by Openink Hub, an SEO agency.`,
  (t, C, s1, s2, a1) => `Searching for ${t.looking} in ${C}? A practical SEO agency guide for ${s1}, local SEO in ${a1} and AI search.`,
  (t, C, s1, s2, a1) => `${C} ${t.lc} for ${s1}: be found on Google, Maps, ChatGPT and Gemini around ${a1}, with help from an SEO agency.`,
];
function desc(c, term) {
  const t = TERMS[term], C = c.city.replace(/\s*\(.*?\)/, "");
  // keep place names capitalised ("Kundli manufacturing"): only lower-case when the first word is not a local name
  const local = (w) => [c.city, ...c.areas].join(" ").includes(w);
  const sec = c.sectors.map(([s]) => s.replace(/\s*\(.*?\)/, "")).map((s) => (local(s.split(/\s+/)[0]) ? s : lc(s)));
  const ar = c.areas.map((a) => a.replace(/\s*\(.*?\)/, ""));
  const h = hash(c.file + "d");
  const pairs = [[0, 1], [0, 2], [1, 2], [1, 0], [2, 0]].filter(([x, y]) => sec[x] && sec[y]);
  // pick a shape by hash among the shapes that fit this city, so no single shape dominates
  const fits = DESCS.map((f) => {
    for (const [x, y] of pairs) for (const [p, q] of [[0, 1], [1, 2], [2, 0]]) {
      const d = ar[p] && ar[q] ? f(t, C, sec[x], sec[y], ar[p], ar[q]) : "";
      if (d.length >= MIN_D && d.length <= MAX_D) return d;
    }
    return null;
  }).filter(Boolean);
  return fits.length ? fits[h % fits.length] : null;
}

// hand-set titles where the automatic angle reads poorly (same search phrase the data picks)
const OVERRIDES = {
  "best-seo-agency-in-allahabad": `Prayagraj SEO Company: Coaching & Hostels in ${YEAR}`,
  "best-seo-agency-in-bareilly": `Bareilly SEO Company for Crafts & Retail in ${YEAR}`,
  "best-seo-agency-in-bilaspur": `Bilaspur SEO Company: Legal, Trade & B2B in ${YEAR}`,
  "best-seo-agency-in-chandigarh": `SEO Company in Chandigarh: Tricity & Immigration in ${YEAR}`,
  "best-seo-agency-in-kota": `Top SEO Company in Kota: Coaching & Hostels in ${YEAR}`,
  "best-seo-agency-in-shimla": `Top SEO Agency in Shimla: Hotels & Apples in ${YEAR}`,
  "best-seo-agency-in-andaman": `Andaman SEO Company: Island Tourism & Resorts in ${YEAR}`,
  "best-seo-agency-in-navi-mumbai": `Best SEO Company in Navi Mumbai: Local & B2B in ${YEAR}`,
  "best-seo-agency-in-bhopal": `Bhopal SEO Company for Education & Healthcare in ${YEAR}`,
  "best-seo-agency-in-faridabad": `Top SEO Company in Faridabad: Industry & Real Estate in ${YEAR}`,
  "best-seo-agency-in-thane": `Thane SEO Company for Real Estate & Local Services in ${YEAR}`,
  "best-seo-agency-in-guwahati": `Guwahati SEO Services: Northeast Trade & B2B in ${YEAR}`,
};
const out = [], used = new Set();
for (const n of fs.readdirSync(SRC).filter((x) => x.endsWith(".json")).sort()) {
  const f = path.join(SRC, n), list = JSON.parse(fs.readFileSync(f, "utf8"));
  for (const c of list) {
    if (c.keyphrase) continue;
    const term = termFor(c.file, c.city), t = OVERRIDES[c.file] || title(c, term), d = desc(c, term);
    if (t && t.length > MAX_T) throw new Error(`title too long: ${t}`);
    if (!t || !d) { console.warn(`  skipped ${c.file}: ${!t ? "title" : "description"} would not fit`); continue; }
    if (used.has(t)) throw new Error(`duplicate title ${t}`);
    used.add(t);
    out.push([c.file, term, t, d.length, d]);
    c.title = t; c.desc = d;
  }
  if (!dry) fs.writeFileSync(f, JSON.stringify(list, null, 2) + "\n", "utf8");
}
for (const r of out) console.log(r.join(" | "));
console.log(`${out.length} titles${dry ? " (dry run)" : " written"}`);
