/**
 * Articles, guest posts and business profiles sent by the Engine ("Publish on openinkhub.io").
 *
 * The Engine writes one file per item, content/engine/<article|guest-post|business-profile>/<slug>.json, and at most one
 * picture, static/images/engine/<slug>.webp. Nothing in those files is trusted: text is escaped, HTML is reduced to a short
 * list of tags, links are checked, and an item that cannot be used is left out with a warning, so it never blocks the site.
 *
 *   engineRecords(known)  -> page records for build.mjs and seo-audit.mjs (known = paths of all other pages)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = process.env.ENGINE_CONTENT || path.join(ROOT, "content", "engine"); // the variable is for tests
const BASE = "https://openinkhub.io";
const BLOG = { name: "Blogs", path: "/category/best-seo-content-agency/" };
export const GUEST_HUB = "/guest-posts/", PROFILE_HUB = "/business-profiles/";
// the topics an article or guest post can be filed under (existing categories only)
export const TOPICS = { "seo-services": "SEO", aeo: "AEO", geo: "GEO", aio: "AIO", gmb: "GMB", backlinks: "Backlinks", "website-development": "Website Development",
  "whatsapp-automation": "WhatsApp Automation", articles: "AI Tools" };
const OWN_AUTHORS = ["Hiten Neotia", "Tanya Raj"];

const E = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const un = (s) => String(s).replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const text = (h) => un(String(h ?? "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const line = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const words = (h) => text(h).split(" ").filter(Boolean).length;
const webUrl = (v) => { try { const u = new URL(String(v || "").trim()); return /^https?:$/.test(u.protocol) && u.hostname.includes(".") && !u.username ? u.href : ""; } catch { return ""; } };
const phoneOf = (v) => { const d = String(v || "").replace(/[^\d+]/g, ""); return /^\+?\d{8,15}$/.test(d) ? d : ""; };
const mailOf = (v) => (/^[^@\s<>"']+@[^@\s<>"']+\.[a-z]{2,}$/i.test(String(v || "").trim()) ? String(v).trim() : "");

const TAGS = new Set(["h2", "h3", "p", "ul", "ol", "li", "strong", "em", "a", "blockquote", "table", "thead", "tbody", "tr", "th", "td", "br"]);
const SAME = { b: "strong", i: "em", h1: "h2", h4: "h3", h5: "h3", h6: "h3" };
const GENERIC = /^(click here|here|read more|learn more|more|link)$/i;

/** Only the tags above, no attributes except a checked href. */
export function cleanHtml(html, { known, rel = "noopener", maxExternal = 99 }) {
  let external = 0;
  const open = [], out = [];
  const s = String(html ?? "").replace(/<!--[\s\S]*?(-->|$)/g, "").replace(/<(script|style|iframe|object|svg|math|template|noscript|form|textarea|select|button)\b[\s\S]*?(<\/\1\s*>|$)/gi, "");
  const re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+|<)/g;
  for (let m; (m = re.exec(s));) {
    if (m[4] !== undefined) { out.push(E(un(m[4]))); continue; }
    const tag = SAME[m[2].toLowerCase()] || m[2].toLowerCase();
    if (!TAGS.has(tag)) continue;
    if (m[1]) {
      const i = open.map((o) => o.tag).lastIndexOf(tag);
      if (i >= 0) while (open.length > i) out.push(open.pop().end);
      continue;
    }
    if (tag === "br") { out.push("<br>"); continue; }
    if (tag === "a") {
      const label = text(s.slice(re.lastIndex).split(/<\/a\s*>/i)[0]);
      const href = un((/\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(m[3]) || []).slice(1).find((x) => x !== undefined) || "").trim();
      let attr = "";
      if (label && !GENERIC.test(label) && !/^https?:\/\//i.test(label) && !open.some((o) => o.tag === "a")) {
        const own = href.replace(/^https?:\/\/(www\.)?openinkhub\.io(?=\/|$)/i, "") || "/";
        if (/^\/(?!\/)/.test(own)) { const p = own.split(/[?#]/)[0].replace(/\/?$/, "/"); if (known.has(p)) attr = ` href="${E(p)}"`; }
        else { const u = webUrl(href); if (u && external < maxExternal) { external++; attr = ` href="${E(u)}" target="_blank" rel="${rel}"`; } }
      }
      if (!attr) { open.push({ tag, end: "" }); continue; } // an unusable link keeps its words
      out.push(`<a${attr}>`); open.push({ tag, end: "</a>" }); continue;
    }
    out.push(`<${tag}>`); open.push({ tag, end: `</${tag}>` });
  }
  while (open.length) out.push(open.pop().end);
  return out.join("").replace(/<(p|li|h2|h3|strong|em)>(\s|&nbsp;|<br>)*<\/\1>/g, "").replace(/<table>([\s\S]*?)<\/table>/g, '<div class="table-wrap"><table>$1</table></div>').trim();
}

const head = (url, title, desc, type) => ({ title, meta: [{ attr: "name", key: "robots", content: "index,follow" }, { attr: "name", key: "description", content: desc },
  { attr: "property", key: "og:url", content: url }, { attr: "property", key: "og:type", content: type }, { attr: "name", key: "twitter:card", content: "summary_large_image" }],
  links: [{ rel: "canonical", href: url, hreflang: null, type: null, sizes: null }], jsonld: [], lang: "en-US" });

/** The item's own picture, if the file really is there. */
function picture(j, slug) {
  const alt = line(j.image_alt, 140);
  return j.image && alt.length > 4 && fs.existsSync(path.join(ROOT, "static", "images", "engine", `${slug}.webp`)) ? { src: `/images/engine/${slug}.webp`, alt } : null;
}
const figure = (p, size) => (p ? `<figure><img src="${p.src}" alt="${E(p.alt)}"${size(p.src)}></figure>` : "");

function common(j, file, kind) {
  const slug = path.basename(file, ".json");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 80) throw new Error("bad address");
  const title = line(j.title, 110), desc = line(j.description, 160), keyphrase = line(j.keyphrase, 80).toLowerCase();
  if (title.length < 10 || desc.length < 50) throw new Error("title or description is too short");
  const date = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(j.date || "") ? j.date : "";
  if (!date) throw new Error("no publish date");
  const modified = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(j.modified || "") && j.modified > date ? j.modified : date;
  // "engine" is in _review.skip_sources (content/authors.json): the reviewer is only named when the Engine says the text was read
  return { slug, title, desc, keyphrase, date, modified, content_source: j.reviewed === true ? "engine-reviewed" : "engine", kind, status: 200 };
}

function postRecord(j, file, kind, known, size) {
  const c = common(j, file, kind), guest = kind === "guest-post", p = `/${c.slug}/`, url = BASE + p;
  if (!TOPICS[j.topic]) throw new Error("unknown topic");
  const author = guest ? line(j.writer?.name, 60) : OWN_AUTHORS.find((a) => a === j.author);
  if (!author) throw new Error("no author");
  const paid = j.paid !== false; // paid unless the Engine says otherwise
  const rel = guest && paid ? "sponsored noopener" : "noopener";
  let body = cleanHtml(j.html, { known, rel, maxExternal: guest ? 3 : 20 });
  if (words(body) < 300) throw new Error("text is too short");
  const pic = figure(picture(j, c.slug), size);
  if (pic) body = body.includes("</p>") ? body.replace("</p>", `</p>\n${pic}`) : `${pic}\n${body}`;
  const faqPart = body.split(/<h2>\s*(?:Frequently asked questions|FAQs?)\s*<\/h2>/i)[1]?.split("<h2>")[0] || "";
  const faqs = [...faqPart.matchAll(/<h3>([\s\S]*?)<\/h3>\s*(<p>[\s\S]*?<\/p>)/g)].map((m) => ({ q: text(m[1]), a: m[2] }));
  if (guest) {
    const site = webUrl(j.writer?.url), bio = line(j.writer?.bio, 400), siteName = line(j.writer?.site, 60);
    body = `<p class="guest-note"><strong>${paid ? "Sponsored guest post." : "Guest post."}</strong> Written by ${E(author)}${siteName ? ` of ${E(siteName)}` : ""}, not by the Openink Hub team.${paid ? " Openink Hub was paid to publish it." : ""}</p>\n${body}\n` +
      `<h2>About the guest writer</h2>\n<p><strong>${E(author)}</strong>${bio ? `: ${E(bio)}` : ""}${site ? ` Visit <a href="${E(site)}" target="_blank" rel="${rel}">${E(siteName || new URL(site).hostname.replace(/^www\./, ""))}</a>.` : ""}</p>`;
  }
  const first = text((/<p>([\s\S]*?)<\/p>/.exec(body) || [])[1]);
  return { url, path: p, status: 200, type: "post", title: c.title, h1: c.title, date: c.date, modified: c.modified, author, guest, as_written: guest,
    excerpt: c.desc || first, keyphrase_override: c.keyphrase || c.title.toLowerCase(), keyphrase_secondary_override: [], categories: [{ name: TOPICS[j.topic], path: `/category/${j.topic}/` }, BLOG],
    tags: [], faqs, content_source: c.content_source, head: head(url, c.title, c.desc, "article"), content_html: `<h1>${E(c.title)}</h1>\n${body}` };
}

function profileRecord(j, file, known, size) {
  const c = common(j, file, "business-profile"), p = `${PROFILE_HUB}${c.slug}/`, url = BASE + p, b = j.business || {};
  const name = line(b.name, 90), activity = line(b.activity, 80), city = line(b.city, 50), state = line(b.state, 50);
  if (!name || !activity || !city) throw new Error("name, activity or city is missing");
  const site = webUrl(b.website), phone = phoneOf(b.phone), mail = mailOf(b.email), address = line(b.address, 200), hours = line(b.hours, 120), paid = j.paid !== false;
  const rel = paid ? "sponsored noopener" : "noopener";
  const about = cleanHtml(j.html, { known, rel, maxExternal: 2 });
  if (words(about) < 80) throw new Error("description is too short");
  const services = (Array.isArray(b.services) ? b.services : []).map((s) => line(s, 90)).filter(Boolean).slice(0, 15);
  const where = [address, city, state].filter(Boolean).join(", "), pic = picture(j, c.slug);
  const row = (k, v) => (v ? `<tr><th scope="row">${k}</th><td>${v}</td></tr>` : "");
  const html = `<h1>${E(name)}</h1>\n<p>${E(c.desc)}</p>\n${figure(pic, size)}\n<h2>About ${E(name)}</h2>\n${about}\n` +
    (services.length ? `<h2>What does ${E(name)} offer?</h2>\n<ul>${services.map((s) => `<li>${E(s)}</li>`).join("")}</ul>\n` : "") +
    `<h2>How to contact ${E(name)}</h2>\n<div class="table-wrap"><table><tbody>${row("Business type", E(activity))}${row("Address", E(where))}${row("Phone", phone && `<a href="tel:${phone}">${E(line(b.phone, 24))}</a>`)}` +
    `${row("Email", mail && `<a href="mailto:${E(mail)}">${E(mail)}</a>`)}${row("Opening hours", E(hours))}${row("Website", site && `<a href="${E(site)}" target="_blank" rel="${rel}">${E(name)} website</a>`)}</tbody></table></div>\n` +
    `<p>${paid ? "This is a paid listing. " : ""}${E(name)} gave these details to Openink Hub. Please check prices and opening hours with the business. <a href="${PROFILE_HUB}">See all business profiles</a>.</p>`;
  const h = head(url, c.title, c.desc, "website");
  h.jsonld.push({ "@context": "https://schema.org", "@type": "LocalBusiness", "@id": `${url}#business`, name, description: c.desc, url: site || url, ...(pic ? { image: BASE + pic.src } : {}), ...(phone ? { telephone: phone } : {}), ...(mail ? { email: mail } : {}),
    address: { "@type": "PostalAddress", ...(address ? { streetAddress: address } : {}), addressLocality: city, ...(state ? { addressRegion: state } : {}), addressCountry: "IN" } });
  return { url, path: p, status: 200, type: "page", title: c.title, h1: name, date: c.date, modified: c.modified, profile: { name, activity, city, phone }, categories: [{ name: "Business Profiles", path: PROFILE_HUB }], as_written: true, faqs: [], excerpt: c.desc,
    keyphrase_override: c.keyphrase || name.toLowerCase(), keyphrase_secondary_override: [], content_source: c.content_source, head: h, content_html: html };
}

/** The two list pages exist only while they have something to list. */
function hub(p, title, desc, keyphrase, h1, intro, items, after) {
  const url = BASE + p, newest = items.map((r) => r.modified).sort().pop();
  return { url, path: p, status: 200, type: "page", title, h1, date: newest, modified: newest, faqs: [], excerpt: desc, keyphrase_override: keyphrase, keyphrase_secondary_override: [], content_source: "engine",
    head: head(url, title, desc, "website"), content_html: `<h1>${h1}</h1>\n<p>${intro}</p>\n${after[0]}\n<ul>${items.map((r) => `<li><a href="${r.path}">${E(r.profile?.name || r.title)}</a>${r.profile ? `: ${E(r.profile.activity)}, ${E(r.profile.city)}` : ` by ${E(r.author)}`}</li>`).join("")}</ul>\n${after[1]}` };
}

export function engineRecords(known, size = () => "") {
  const out = [], taken = new Set(known), titles = new Set();
  const files = ["article", "guest-post", "business-profile"].flatMap((k) => (fs.existsSync(path.join(SRC, k)) ? fs.readdirSync(path.join(SRC, k)).filter((f) => f.endsWith(".json")).sort().map((f) => [k, f]) : []));
  const all = new Set([...known, ...files.map(([k, f]) => `${k === "business-profile" ? PROFILE_HUB : "/"}${f.slice(0, -5)}/`)]);
  for (const [kind, f] of files) {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(SRC, kind, f), "utf8"));
      const r = kind === "business-profile" ? profileRecord(j, f, all, size) : postRecord(j, f, kind, all, size);
      if (taken.has(r.path)) throw new Error("another page has this address");
      if (titles.has(r.title.toLowerCase())) throw new Error("another item has this title");
      r.content_html += `\n<!--engine ${r.modified}-->`; // the Engine looks for this mark to see that this version is live
      taken.add(r.path); titles.add(r.title.toLowerCase()); out.push(r);
    } catch (e) { console.warn(`WARNING engine ${kind}/${f} left out: ${e.message}`); }
  }
  // a link to an item that was left out would be a broken link: keep its words only
  const bad = [...all].filter((p) => !taken.has(p));
  for (const r of out) for (const p of bad) r.content_html = r.content_html.replaceAll(new RegExp(`<a href="${p}">([\\s\\S]*?)</a>`, "g"), "$1");
  const by = (t) => out.filter(t).sort((a, b) => b.date.localeCompare(a.date)), guests = by((r) => r.guest), profiles = by((r) => r.profile);
  if (guests.length) out.push(hub(GUEST_HUB, "Guest Posts on Openink Hub: Articles by Other Writers", "Guest posts on Openink Hub: articles by writers and businesses outside our team. Each one names its writer and says if it was paid for.",
    "guest posts", "Guest Posts", "Guest posts are articles written by people outside the Openink Hub team. Each one names its writer.", guests,
    ["<h2>Which guest posts can you read?</h2>", `<h2>How do we label guest posts?</h2>\n<p>The first line of every guest post names the writer. It also says when Openink Hub was paid to publish the post. Links in a paid post are marked as sponsored, as Google asks.</p>\n<h2>Would you like to write for us?</h2>\n<p>Send us your topic on the <a href="/contact-us/">contact page</a>. We accept useful articles about search, websites, WhatsApp automation and AI tools.</p>`]));
  if (profiles.length) out.push(hub(PROFILE_HUB, "Business Profiles: Services, Address and Contact Details", "Business profiles on Openink Hub: what each business offers, where it is and how to contact it. The details come from the businesses themselves.",
    "business profiles", "Business Profiles", "Each business profile shows what a business offers, where it is and how to contact it.", profiles,
    ["<h2>Which businesses are listed?</h2>", `<h2>Where do the details come from?</h2>\n<p>Each business gave us its own details and agreed to show them here. A paid listing says so on its page. Please confirm prices and opening hours with the business before you visit.</p>\n<h2>How can you add or correct a profile?</h2>\n<p>Write to us on the <a href="/contact-us/">contact page</a>. You can also read about <a href="/google-my-business/">Google Business Profile optimization</a>, which is a separate service for your listing on Google Maps.</p>`]));
  return out;
}
