/**
 * Publish the city service pages from content/articles/city-service-posts/<slug>.html as /<slug>/.
 * Each page leads with one service (digital marketing, website development or WhatsApp) for one city.
 * They replace noindexed SEO city guides (old URLs 301 here: content/seo/retired.json).
 * The cities still to do, with their planned addresses: content/seo/city-rebuild-plan.json
 * Each page is written by hand with its own structure: do not turn these into a template.
 *
 *   node tools/city-service-posts.mjs      (then npm test)
 *
 * First line of each file: <!--{"city","state","service","keyphrase","secondary":[],"title","desc","near":[[href, text]]}-->
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeCover } from "./covers.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "content", "articles", "city-service-posts");
const PAGES = path.join(ROOT, "content", "pages");
const BASE = "https://openinkhub.io";
const CITY = { name: "SEO by City", path: "/category/seo-agency-by-city/" };
const WEB = { name: "Website Development", path: "/category/website-development/" };
const NOW = new Date().toISOString().slice(0, 10) + "T09:00:00+05:30";
const strip = (h) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const template = JSON.parse(fs.readFileSync(path.join(PAGES, "website-development-process.json"), "utf8"));

for (const f of fs.readdirSync(SRC).filter((x) => x.endsWith(".html"))) {
  const raw = fs.readFileSync(path.join(SRC, f), "utf8");
  const m = /^<!--([\s\S]*?)-->\s*/.exec(raw);
  const p = JSON.parse(m[1]);
  const slug = f.replace(".html", "");
  const file = path.join(PAGES, `${slug}.json`);
  const prev = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
  const url = `${BASE}/${slug}/`;
  const category = p.service === "website" ? WEB : CITY;
  let html = raw.slice(m[0].length).trim();
  const h1 = strip(/<h1>([\s\S]*?)<\/h1>/.exec(html)[1]);
  const cover = makeCover({ dir: "articles", slug, title: p.title, label: p.service === "website" ? WEB.name : p.service === "digital" ? "Digital Marketing" : "WhatsApp Marketing" });
  html = html.replace("</h1>", `</h1>\n<figure><img src="${cover.src}" alt="${cover.alt}" width="1200" height="630"></figure>`);
  html = html.replace("<h2>Frequently asked questions</h2>", `<p>Nearby pages: ${p.near.map(([h, t]) => `<a href="${h}">${t}</a>`).join(", ")}.</p>\n<h2>Frequently asked questions</h2>`);
  const faqs = [...html.split("<h2>Frequently asked questions</h2>")[1].matchAll(/<h3>([\s\S]*?)<\/h3>\s*(<p>[\s\S]*?<\/p>)/g)].map((x) => ({ q: strip(x[1]), a: x[2] }));
  const firstP = strip(/<p>([\s\S]*?)<\/p>/.exec(html)[1]);
  const head = JSON.parse(JSON.stringify(template.head));
  head.title = p.title;
  head.meta = head.meta.filter((x) => /^(robots|googlebot|bingbot)$/.test(x.key));
  head.meta.push({ attr: "name", key: "description", content: p.desc }, { attr: "property", key: "og:url", content: url },
    { attr: "property", key: "og:type", content: "article" }, { attr: "name", key: "twitter:card", content: "summary_large_image" });
  head.links = [{ rel: "canonical", href: url, hreflang: null, type: null, sizes: null }];
  head.jsonld = [];
  const same = prev && prev.content_html === html && prev.title === p.title;
  const rec = {
    url, path: `/${slug}/`, status: 200, type: "post", title: p.title, h1,
    date: prev?.date || NOW, modified: same ? prev.modified : NOW, author: template.author,
    excerpt: firstP.length > 200 ? firstP.slice(0, firstP.lastIndexOf(" ", 197)) + "…" : firstP,
    keyphrase_override: p.keyphrase, keyphrase_secondary_override: p.secondary,
    categories: [category], tags: [], faqs, featured_image: cover, citylabel: p.city, state: p.state, content_source: "city-service-posts", head, content_html: html
  };
  fs.writeFileSync(file, JSON.stringify(rec, null, 2) + "\n");
  console.log(`${rec.path}  title ${p.title.length}  desc ${p.desc.length}  faqs ${faqs.length}`);
}
