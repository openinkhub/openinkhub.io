/**
 * Publish the rebuilt city pages from content/articles/seo-company-posts/<city>.html as /seo-company-in-<city>/.
 * They replace guides Google had left as "crawled, not indexed" (old URLs 301 here: content/seo/retired.json).
 * Each page is written by hand with its own structure: do not turn these into a template.
 *
 *   node tools/seo-company-posts.mjs      (then npm test)
 *
 * "slug" in the first line keeps an existing address; its title, description and publish date are then kept too,
 * unless "title" / "desc" are given.
 *
 * First line of each file: <!--{"city","title","desc","near":[city slugs],"see":[href, text]}-->
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeCover } from "./covers.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "content", "articles", "seo-company-posts");
const PAGES = path.join(ROOT, "content", "pages");
const BASE = "https://openinkhub.io";
const CATEGORY = { name: "SEO by City", path: "/category/seo-agency-by-city/" };
const NOW = new Date().toISOString().slice(0, 10) + "T09:00:00+05:30";
const strip = (h) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const template = JSON.parse(fs.readFileSync(path.join(PAGES, "website-development-process.json"), "utf8"));
const RETIRED = new Map(JSON.parse(fs.readFileSync(path.join(ROOT, "content", "seo", "retired.json"), "utf8")).redirects.map((r) => [r.from, r.to]));
const files = fs.readdirSync(SRC).filter((f) => f.endsWith(".html"));
const own = new Map(files.map((f) => [f.replace(".html", ""), JSON.parse(/^<!--([\s\S]*?)-->/.exec(fs.readFileSync(path.join(SRC, f), "utf8"))[1]).slug || `seo-company-in-${f.replace(".html", "")}`]));

function nearLink(s) {
  const name = s.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
  if (own.has(s)) return `<a href="/${own.get(s)}/">SEO company in ${name}</a>`;
  const old = `/best-seo-agency-in-${s}/`;
  if (RETIRED.get(old)?.startsWith("/digital-marketing-")) return `<a href="${RETIRED.get(old)}">Digital marketing in ${name}</a>`;
  if (RETIRED.has(old)) return `<a href="${RETIRED.get(old)}">${name} website development guide</a>`;
  if (!fs.existsSync(path.join(PAGES, `best-seo-agency-in-${s}.json`))) throw new Error(`unknown nearby city ${s}`);
  return `<a href="${old}">${name} SEO guide</a>`;
}

for (const f of files) {
  const raw = fs.readFileSync(path.join(SRC, f), "utf8");
  const m = /^<!--([\s\S]*?)-->\s*/.exec(raw);
  const p = JSON.parse(m[1]);
  const slug = own.get(f.replace(".html", ""));
  const file = path.join(PAGES, `${slug}.json`);
  const prev = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
  p.title ||= prev.title;
  p.desc ||= prev.head.meta.find((x) => x.key === "description").content;
  let html = raw.slice(m[0].length).trim();
  const h1 = strip(/<h1>([\s\S]*?)<\/h1>/.exec(html)[1]);
  const url = `${BASE}/${slug}/`;
  const cover = makeCover({ dir: "articles", slug, title: p.title, label: CATEGORY.name });
  html = html.replace("</h1>", `</h1>\n<figure><img src="${cover.src}" alt="${cover.alt}" width="1200" height="630"></figure>`);
  const links = `<p>Nearby pages: ${p.near.map(nearLink).join(", ")}.${p.see ? ` You can also read about <a href="${p.see[0]}">${p.see[1]}</a>.` : ""}</p>\n`;
  html = html.replace("<h2>Frequently asked questions</h2>", links + "<h2>Frequently asked questions</h2>");
  const faqs = [...html.split("<h2>Frequently asked questions</h2>")[1].matchAll(/<h3>([\s\S]*?)<\/h3>\s*(<p>[\s\S]*?<\/p>)/g)].map((x) => ({ q: strip(x[1]), a: x[2] }));
  const firstP = strip(/<p>([\s\S]*?)<\/p>/.exec(html)[1]);
  const head = JSON.parse(JSON.stringify(template.head));
  head.title = p.title;
  head.meta = head.meta.filter((x) => /^(robots|googlebot|bingbot)$/.test(x.key));
  head.meta.push({ attr: "name", key: "description", content: p.desc }, { attr: "property", key: "og:url", content: url },
    { attr: "property", key: "og:type", content: "article" }, { attr: "name", key: "twitter:card", content: "summary_large_image" });
  if (slug.startsWith("best-seo-agency")) head.meta.find((x) => x.key === "robots").content = "index,follow"; // as on the live page (tools/verify.mjs)
  head.links = [{ rel: "canonical", href: url, hreflang: null, type: null, sizes: null }];
  head.jsonld = [];
  const same = prev && prev.content_html === html && prev.title === p.title;
  const rec = {
    url, path: `/${slug}/`, status: 200, type: "post", title: p.title, h1,
    date: prev?.date || NOW, modified: same ? prev.modified : NOW, author: template.author,
    excerpt: firstP.length > 200 ? firstP.slice(0, firstP.lastIndexOf(" ", 197)) + "…" : firstP,
    keyphrase_override: `seo company in ${p.city.toLowerCase()}`, keyphrase_secondary_override: [`seo agency in ${p.city.toLowerCase()}`, `seo services in ${p.city.toLowerCase()}`],
    categories: [CATEGORY], tags: [], faqs, featured_image: cover, citylabel: p.city, state: p.state, content_source: "seo-company-posts", head, content_html: html
  };
  fs.writeFileSync(file, JSON.stringify(rec, null, 2) + "\n");
  console.log(`${rec.path}  title ${p.title.length}  desc ${p.desc.length}  faqs ${faqs.length}`);
}
