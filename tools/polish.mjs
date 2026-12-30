/**
 * Last clean-up steps used by the build:
 *   tidySchema()  one structured-data record per thing (called by fixRecord in seo-fix.mjs)
 *   polishHtml()  finished page: FAQ schema = visible answers, heading order, main image, tables, contents list
 *   toMarkdown()  finished page -> plain text for /llms-full.txt
 */
const is = (n, t) => [].concat(n["@type"] || []).includes(t);

/** Is this page named as reviewed (content/authors.json, _review)? Never the reviewer's own profile or articles. */
export const isReviewed = (rec, v, authors) => !!v && rec.path !== authors[v.reviewer]?.path && v.reviewer !== rec.author &&
  !v.skip_sources.includes(rec.content_source) && !(v.skip_paths || []).includes(rec.path);

/** The WordPress import left a second Organization, WebSite, Breadcrumb, Article and WebPage record on some pages. */
export function tidySchema(rec, url, image, SITE) {
  const org = SITE.url + "/#organization", site = SITE.url + "/#website";
  const all = rec.head.jsonld.flatMap((j) => j["@graph"] || [j]);
  const rename = new Map(), gone = new Set(); // old @id -> the @id that stays; records to drop
  const single = (list, keepId) => {
    if (!list.length) return null;
    const keep = list.find((n) => n["@id"] === keepId) || list[0];
    for (const n of list) {
      if (n["@id"] && n["@id"] !== keepId) rename.set(n["@id"], keepId);
      if (n !== keep) gone.add(n);
    }
    keep["@id"] = keepId;
    return keep;
  };
  const orgNode = single(all.filter((n) => is(n, "Organization") && /openink/i.test(n.name || "openink")), org);
  if (orgNode) { orgNode.name = SITE.name; if (!orgNode.logo) orgNode.logo = SITE.logo; }
  const web = single(all.filter((n) => is(n, "WebSite")), site);
  if (web) { web.name = SITE.name; web.publisher = { "@id": org }; delete web.alternateName; }
  single(all.filter((n) => is(n, "BreadcrumbList")), `${url}#breadcrumb`);
  const art = single(all.filter((n) => is(n, "Article") || is(n, "BlogPosting")), `${url}#article`);
  if (art && !art.image && image) art.image = image;
  const pages = all.filter((n) => is(n, "WebPage"));
  if (pages.length) {
    const main = pages.find((n) => n["@id"] !== `${url}#reviewed`) || pages[0];
    for (const n of pages) {
      if (n === main) continue;
      if (n.reviewedBy) main.reviewedBy = n.reviewedBy;
      if (n["@id"]) rename.set(n["@id"], main["@id"]);
      gone.add(n);
    }
    // service pages and the home page are not articles: the company is the author of the page itself, next to its dates
    if (!art && !main.author) main.author = { "@id": org };
  }
  const fix = (n) => {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) { n.forEach(fix); return; }
    if (rename.has(n["@id"])) n["@id"] = rename.get(n["@id"]);
    for (const k of ["name", "caption"]) if (/^openink hub$/i.test(n[k] || "")) n[k] = SITE.name;
    Object.values(n).forEach(fix);
  };
  rec.head.jsonld = rec.head.jsonld.map((j) => {
    if (!j["@graph"]) return gone.has(j) ? null : j;
    j["@graph"] = j["@graph"].filter((n) => !gone.has(n));
    return j["@graph"].length ? j : null;
  }).filter(Boolean);
  fix(rec.head.jsonld);
  rec.head = JSON.parse(JSON.stringify(rec.head).replaceAll("openink Hub", SITE.name)); // one spelling of the brand in titles, share cards and schema
}

const qKey = (h) => textOf(h).toLowerCase().replace(/^(?:q?\d+[.):]|q[.:])\s*/, ""); // a question without its number
const textOf = (h) => String(h).replace(/<(script|style)\b[\s\S]*?<\/\1>/g, " ").replace(/<\/(p|li|h\d|div|td|th|tr)>|<br\s*\/?>/g, " ")
  .replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;/g, "'")
  .replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

export function polishHtml(html, { path: p = "", type = "", firstHeadings = {} } = {}) {
  // FAQ answers in the structured data = the answers shown on the page
  const shown = new Map();
  for (const m of html.matchAll(/<(h3|summary)\b[^>]*>((?:(?!<\/\1>)[\s\S])*)<\/\1>\s*<div class="faq-a">([\s\S]*?)<\/div>\s*<\/(?:div|details)>/g)) shown.set(qKey(m[2]), textOf(m[3]));
  if (shown.size) {
    const body = textOf(html.slice(html.indexOf("<main"), html.indexOf("</main>")));
    html = html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g, (all, a, json, z) => {
      if (!json.includes("FAQPage")) return all;
      const j = JSON.parse(json);
      let changed = false;
      for (const n of j["@graph"] || [j]) {
        if (!is(n, "FAQPage")) continue;
        // a question answered nowhere on the page does not belong in the schema
        const list = [].concat(n.mainEntity || []), seen = list.filter((q) => shown.has(qKey(q.name || "")) || body.includes(textOf(q.acceptedAnswer?.text || "")));
        if (seen.length >= 2 && seen.length < list.length) { n.mainEntity = seen; changed = true; }
        for (const q of [].concat(n.mainEntity || [])) {
          const t = shown.get(qKey(q.name || ""));
          if (t && q.acceptedAnswer && textOf(q.acceptedAnswer.text || "") !== t) { q.acceptedAnswer.text = t; changed = true; }
        }
      }
      return changed ? a + JSON.stringify(j).replaceAll("</", "<\\/") + z : all;
    });
  }
  // H3s before the first H2 (rules.json first_headings): "h2" = real headings, "p" = dates and figures; the look stays the same
  const mode = firstHeadings[p];
  if (mode) {
    const from = html.indexOf("</h1>"), to = html.indexOf("<h2", from), tag = mode === "h2" ? "h2" : "p";
    if (from > 0 && to > from) {
      html = html.slice(0, from) + html.slice(from, to).replace(/<h3\b([^>]*)>([\s\S]*?)<\/h3>/g,
        (m, a, t) => `<${tag} class="as-h3"${a.replace(/\sclass="[^"]*"/, "")}>${t}</${tag}>`) + html.slice(to);
    }
  }
  html = html.replace(/<img\b[^>]*fetchpriority="high"[^>]*>/g, (t) => t.replace(/\sloading="lazy"/, "").replace(/\sdecoding="async"/, ""));
  html = html.replace(/<div class="table-wrap">/g, '<div class="table-wrap" tabindex="0" role="group" aria-label="Table">');
  html = html.replace(/<th([^>]*)>\s*<\/th>/g, '<th$1><span class="sr-only">Compared item</span></th>'); // empty corner of a comparison table
  return ["post", "guide"].includes(type) ? contentsList(html) : ["page", "category"].includes(type) ? sectionList(html) : html;
}

const wordCount = (html) => textOf(html.slice(html.indexOf("<main"), html.indexOf("</main>"))).split(" ").length;
const tocHtml = (items) => `<details class="toc"><summary>On this page</summary><ol>${items.join("")}</ol></details>`;
/** Gives every H2 an id and returns [html, list items]. */
function linkHeadings(part, whole) {
  const items = [], used = new Set([...whole.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  const out = part.replace(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/g, (m, attrs, t) => {
    const label = textOf(t);
    if (!label) return m;
    let id = /\sid="([^"]+)"/.exec(attrs)?.[1];
    if (!id) {
      const base = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "part";
      id = base;
      for (let i = 2; used.has(id); i++) id = `${base}-${i}`;
      used.add(id);
      attrs += ` id="${id}"`;
    }
    items.push(`<li><a href="#${id}">${label.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</a></li>`);
    return `<h2${attrs}>${t}</h2>`;
  });
  return [out, items];
}

/** Service and category pages over 1,500 words get the same closed list under their first section. */
function sectionList(html) {
  const h1 = html.indexOf("</h1>"), end = html.indexOf("</main>"), at = html.indexOf("</section>", h1) + 10;
  if (h1 < 0 || at < 10 || at > end || wordCount(html) < 1500) return html;
  const [rest, items] = linkHeadings(html.slice(at, end), html);
  if (items.length < 4) return html;
  return html.slice(0, at) + `<div class="wrap toc-wrap">${tocHtml(items)}</div>` + rest + html.slice(end);
}

/** Articles over 1,500 words get a closed "On this page" list after the direct answer. */
function contentsList(html) {
  const a = html.indexOf("<!--seo:content-->"), z = html.lastIndexOf("<!--/seo:content-->");
  if (a < 0 || z < a) return html;
  const zone = html.slice(a, z);
  if (wordCount(html) < 1500) return html;
  const q = /<div class="quick-answer">[\s\S]*?<\/div>/.exec(zone);
  if (!q) return html;
  const at = q.index + q[0].length;
  const [rest, items] = linkHeadings(zone.slice(at), html);
  if (items.length < 4) return html;
  return html.slice(0, a) + zone.slice(0, at) + tocHtml(items) + rest + html.slice(z);
}

/** The page's own content as Markdown, without menus, buttons, forms and pictures. */
export function toMarkdown(html) {
  const main = html.slice(html.indexOf("</h1>") + 5, html.indexOf("</main>")).replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|svg|form|nav|figure|picture)\b[\s\S]*?<\/\1>/g, "").replace(/<details class="toc">[\s\S]*?<\/details>/g, "");
  return main.replace(/<h([2-6])\b[^>]*>([\s\S]*?)<\/h\1>/g, (m, n, t) => `\n\n${"#".repeat(+n)} ${textOf(t)}\n\n`)
    .replace(/<li\b[^>]*>/g, "\n- ").replace(/<\/t[dh]>\s*<t[dh]\b[^>]*>/g, " | ").replace(/<\/(p|div|tr|ul|ol|table|section|summary)>/g, "\n")
    .split("\n").map(textOf).join("\n").replace(/^-\s*$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
}
