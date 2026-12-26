/**
 * Compose the 100 "SEO by city" blog posts from per-city source files.
 *
 * Source:  content/city-posts/*.json   arrays of city entries (written by hand, one entry per URL)
 * Target:  content/pages/<file>.json    content_html, title/H1, SEO head tags, JSON-LD, FAQs
 *
 * URLs, canonical, publish date and author are never changed - only the content and head copy.
 *
 *   npm run city-posts     (then npm run build)
 *
 * Entry fields:
 *   file      page file / URL slug, e.g. "best-seo-agency-in-pune"
 *   city, state
 *   title     <title> / og / twitter title (<= ~62 chars)
 *   h1        on-page headline
 *   desc      meta description (<= ~158 chars)
 *   quick     40-60 word direct answer (AEO snippet)
 *   intro     [paragraph, paragraph]
 *   market    paragraph on the local economy and how people search
 *   sectors   [[sector, what search looks like for it here], x3]
 *   areas     business districts / localities
 *   seo       paragraph + tactics [x3]
 *   aeo       paragraph + questions [x3] people here actually ask
 *   geo, aio  paragraphs
 *   example   a worked local scenario
 *   faqs      [[question, answer], x3]
 *   near      nearby city slugs (link to /best-seo-agency-in-<slug>/)
 *   see       optional [href, link text]: the sister page for the same city (guide <-> service page)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeCover, coverFigure } from "./covers.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "content", "city-posts");
const PAGES = path.join(ROOT, "content", "pages");
const RETIRED = new Map(JSON.parse(fs.readFileSync(path.join(ROOT, "content", "seo", "retired.json"), "utf8")).redirects.map((r) => [r.from, r.to]));
const BASE = "https://openinkhub.io";
const CATEGORY = { name: "SEO by City", path: "/category/seo-agency-by-city/" };
const TODAY = new Date().toISOString().slice(0, 10) + "T09:00:00+05:30";
let MOD = TODAY; // modified date of the post being composed (see apply)

// Semrush monthly searches for 'seo agency / company / services / expert in <city>' (content/seo/city-search-volumes.json)
const VOL = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'seo', 'city-search-volumes.json'), 'utf8'));
const VOL_DATE = '3 December 2026';
const volFor = (c) => VOL[c.file.replace('best-seo-agency-in-', '').replace(/-/g, ' ')] || VOL[String(c.city).toLowerCase()] || null;
const DEMAND_H = [(c) => `SEO search demand in ${c}: the numbers`, (c) => `How many people in ${c} search for SEO help`,
  (c) => `Monthly Google searches for SEO in ${c}`, (c) => `${c} SEO demand at a glance`];
function demand(c, k) {
  const v = volFor(c);
  if (!v) return '';
  const city = c.city, lc = String(city).toLowerCase();
  const rows = [['company', 'seo company in'], ['services', 'seo services in'], ['agency', 'seo agency in'], ['expert', 'seo expert in']]
    .filter(([key]) => v[key] > 0).map(([key, p]) => [`${p} ${lc}`, v[key]]).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return '';
  const total = rows.reduce((t, [, n]) => t + n, 0);
  const fmt = (n) => n.toLocaleString('en-IN');
  const top = `<strong>"${E(rows[0][0])}"</strong>`, tot = `<strong>${fmt(total)}</strong>`;
  const intro = pick(k('dintro:' + total), [
    () => `Roughly ${tot} Google searches a month in India look for SEO help in ${E(city)}, according to Semrush (checked ${VOL_DATE}). Of those, ${top} is used most.`,
    () => `How big is the market? Semrush counts about ${tot} monthly searches across the phrases below (India database, ${VOL_DATE}), led by ${top}.`,
    () => `We checked Semrush on ${VOL_DATE}: businesses in ${E(city)} type ${top} more than any other SEO phrase, and the phrases below add up to around ${tot} searches every month.`,
    () => `Local buyers do search for this. On ${VOL_DATE}, Semrush put the monthly total at about ${tot} for ${E(city)}, with ${top} as the biggest single phrase.`,
    () => `Before planning any work, it helps to size demand. For ${E(city)}, Semrush (Google India, ${VOL_DATE}) reports close to ${tot} searches per month, mostly for ${top}.`,
  ])();
  const head = pick(k('dhead'), [['Search phrase', 'Monthly searches'], ['What people type', 'Searches per month'], ['Keyword', 'Volume (India, monthly)'], ['Phrase searched on Google', 'Approx. searches a month']]);
  const n1 = fmt(rows[0][1]), p1 = rows[0][0], n2 = rows[1] ? fmt(rows[1][1]) : null, p2 = rows[1] ? rows[1][0] : null;
  const also = p2 ? ` (${n2} for "${p2}")` : '';
  const big = [
    `${fmt(total)} searches make ${city} crowded: ${n1} a month for "${p1}" alone${also}. Reviews, a complete Google Business Profile and specific service pages decide who wins the enquiry.`,
    `Demand at ${fmt(total)} a month attracts competition. With ${n1} searches for "${p1}", page one in ${city} usually goes to firms with strong reviews and detailed service pages.`,
    `At ${fmt(total)} monthly searches, ${city} has real competition. Ranking for "${p1}" (${n1} a month) takes useful pages, local proof such as case studies, and steady link building.`,
  ];
  const mid = [
    `${fmt(total)} a month is healthy, steady demand. Besides "${p1}" (${n1})${p2 ? `, "${p2}" adds ${n2}` : ''}; many ${city} buyers also search for the job itself, such as "website designer".`,
    `It is a mid-sized market of ${fmt(total)} searches. ${n1} of them are for "${p1}", so one strong service page plus clear pricing and local reviews can capture a good share in ${city}.`,
    `${fmt(total)} searches a month bring regular leads. Pairing a page built for "${p1}" (${n1}) with Google Maps visibility usually beats many thin pages in ${city}.`,
  ];
  const small = [
    `Only ${fmt(total)} searches a month, so competition is light: a page for "${p1}" (${n1}) and an active Google Business Profile have a real chance to rank, and AI answers carry extra weight.`,
    `${fmt(total)} a month is modest, which helps you. Few ${city} firms target "${p1}" (${n1}), and people who search it are usually ready to talk.`,
    `With just ${fmt(total)} monthly searches, do not rely on "${p1}" (${n1}) alone. Rank for the service itself, nearby towns and AI assistants to reach more buyers in ${city}.`,
  ];
  const read = pick(k('dread:' + total), total >= 1000 ? big : total >= 200 ? mid : small);
  return [
    `<h2>${E(pick(k('demand'), DEMAND_H)(city))}</h2>`,
    `<p>${intro}</p>`,
    `<table><thead><tr><th>${head[0]}</th><th>${head[1]}</th></tr></thead><tbody>${rows.map(([p, n]) => `<tr><td>${E(p)}</td><td>${fmt(n)}</td></tr>`).join('')}</tbody></table>`,
    `<p>${E(read)}</p>`,
  ].join('\n');
}

const E = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** allow a little inline markup in source text: **bold** */
const T = (s) => E(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const pick = (key, arr) => arr[hash(key) % arr.length];

// Section headings vary per city so the 100 posts don't share an identical outline.
const H = {
  market: [(c) => `How ${c} searches for businesses`, (c) => `${c}'s local search landscape`, (c) => `What makes search in ${c} different`,
    (c) => `Reading the ${c} market before optimizing`, (c) => `Who is searching in ${c} — and for what`],
  seo: [(c) => `SEO priorities for ${c} businesses`, (c) => `Ranking on Google in ${c}`, (c) => `Search engine optimization that fits ${c}`,
    (c) => `Getting the fundamentals right in ${c}`, (c) => `Where ${c} websites usually lose rankings`],
  aeo: [(c) => `Answer engine optimization: being the answer in ${c}`, (c) => `AEO for ${c}: questions worth owning`,
    (c) => `Winning featured snippets and voice answers in ${c}`, (c) => `The questions ${c} customers ask first`],
  geo: [(c) => `Generative engine optimization for ${c} brands`, (c) => `Getting cited by ChatGPT, Gemini and Perplexity in ${c}`,
    (c) => `GEO: how AI assistants describe ${c} businesses`, (c) => `Making AI answers mention you in ${c}`],
  aio: [(c) => `AI optimization (AIO) and automation in ${c}`, (c) => `AIO: making your ${c} brand machine-readable`,
    (c) => `Where AI optimization pays off in ${c}`, (c) => `Using AI to scale search work in ${c}`],
  example: [(c) => `A worked example from ${c}`, (c) => `What this looks like for a ${c} business`, (c) => `Putting it together in ${c}`,
    (c) => `A ${c} scenario, step by step`],
  areas: [(c) => `Areas we cover in and around ${c}`, (c) => `Serving businesses across ${c}`, (c) => `${c} neighbourhoods and nearby markets`,
    (c) => `Localities to target in ${c}`, (c) => `Where in ${c} your customers search from`, (c) => `Mapping ${c} one locality at a time`,
    (c) => `Beyond central ${c}`],
  faq: [(c) => `${c} SEO, AEO, GEO and AIO — FAQs`, (c) => `Frequently asked questions about SEO in ${c}`, (c) => `Questions ${c} business owners ask us`],
};
const LINKS = {
  seo: [`For more detail, our <a href="/best-on-page-seo-services/">on-page and technical SEO process</a> covers each step.`,
    `Next, see how our <a href="/best-on-page-seo-services/">checklist-driven SEO service</a> handles these fixes.`,
    `In fact, this is the core of our <a href="/best-on-page-seo-services/">SEO service</a>.`,
    `In short, the full method is on our <a href="/best-on-page-seo-services/">SEO services page</a>.`,
    `As a result, we audit all of this in our <a href="/best-on-page-seo-services/">SEO engagements</a>.`],
  aeo: [`For more, read about our <a href="/best-answer-engine-optimization-services/">answer engine optimization</a> approach.`,
    `Next, read how we run <a href="/best-answer-engine-optimization-services/">AEO engagements</a>.`,
    `In fact, our <a href="/best-answer-engine-optimization-services/">AEO service</a> is built around exactly this.`,
    `In other words, <a href="/best-answer-engine-optimization-services/">answer engine optimization</a> turns questions like these into visibility.`,
    `So we map and answer questions like these in our <a href="/best-answer-engine-optimization-services/">AEO work</a>.`],
  geo: [`For more, learn about <a href="/generative-engine-optimization/">generative engine optimization</a>.`,
    `Next, our <a href="/generative-engine-optimization/">GEO service</a> explains the method.`,
    `In short, see the full <a href="/generative-engine-optimization/">GEO framework</a>.`,
    `In fact, that is what <a href="/generative-engine-optimization/">generative engine optimization</a> is for.`],
  aio: [`For more, explore <a href="/artificial-intelligence-optimization/">artificial intelligence optimization</a>.`,
    `Next, see how our <a href="/artificial-intelligence-optimization/">AIO work</a> fits together.`,
    `In addition, see details on our <a href="/artificial-intelligence-optimization/">AIO service</a>.`,
    `For more, read our guide to <a href="/artificial-intelligence-optimization/">AI optimization</a>.`],
};
// Opening line, areas line and CTA use the focus keyphrase "SEO agency in <city>" naturally (keyphrase + density checks).
const LEAD = [
  (c) => `Looking for an SEO agency in ${c}? This guide shows how local businesses can get found on Google, in answer boxes and in AI assistants.`,
  (c) => `Choosing an SEO agency in ${c} is easier when you know what local search really rewards. Here is how we approach it.`,
  (c) => `If you are comparing an SEO agency in ${c}, start with how your customers search. This guide explains it step by step.`,
  (c) => `A good SEO agency in ${c} should help you win on Google and in AI answers. Below, we explain how that works locally.`,
  (c) => `Hiring an SEO agency in ${c}? First, see how search, answer engines and AI tools shape local buying decisions.`,
];
// (c, areas list, sector, first area, other areas) - every line keeps the keyphrase "SEO agency in <city>"
const AREAS = [
  (c, a) => `As an SEO agency in ${c}, we also work with businesses in ${a}.`,
  (c, a) => `Beyond the city centre, our SEO agency in ${c} supports firms in ${a}.`,
  (c, a, s) => `For ${s} and other local trades, our work as an SEO agency in ${c} reaches ${a}.`,
  (c, a, s, f, r) => `${f} is only the start: as an SEO agency in ${c}, we also plan local pages for ${r}.`,
  (c, a) => `Search demand changes from one area to the next, so our SEO agency in ${c} plans for ${a}.`,
  (c, a) => `Local pages work best when they name real places, so as an SEO agency in ${c} we target ${a}.`,
  (c, a) => `If your customers come from ${a}, an SEO agency in ${c} should give each of those areas its own page.`,
  (c, a, s) => `Our SEO agency in ${c} plans ${s} content for buyers in ${a}.`,
  (c, a, s, f, r) => `Starting from ${f}, our plans as an SEO agency in ${c} also cover ${r}.`,
  (c, a) => `Each locality searches a little differently, which is why our SEO agency in ${c} treats ${a} as separate markets.`,
];
// Primary-source citations (authority signal), rotated per city
// Each source has several phrasings (most name the city), so no citation sentence repeats across the 100 guides
const A = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
const STARTER = (t) => A("https://developers.google.com/search/docs/fundamentals/seo-starter-guide", t);
const LOCALRANK = (t) => A("https://support.google.com/business/answer/7091", t);
const CWV = (t) => A("https://developers.google.com/search/docs/appearance/core-web-vitals", t);
const FAQPAGE = (t) => A("https://schema.org/FAQPage", t);
const SDGUIDE = (t) => A("https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data", t);
const HELPFUL = (t) => A("https://developers.google.com/search/docs/fundamentals/creating-helpful-content", t);
const CITE = {
  seo: [
    () => `In addition, Google's own ${STARTER("SEO starter guide")} sets out the same basics.`,
    (c) => `In fact, Google's ${STARTER("search starter guide")} lists the same fundamentals for ${c} sites.`,
    (c) => `Also, these are the basics Google recommends to every site owner, ${c} included, in its ${STARTER("SEO starter guide")}.`,
    () => `For example, Google's ${STARTER("beginner's guide to SEO")} covers titles, links and crawling.`,
    () => `Also, Google explains how relevance, distance and prominence decide local results in its ${LOCALRANK("local ranking guide")}.`,
    (c) => `In fact, map results in ${c} follow the three factors in Google's ${LOCALRANK("guide to local rankings")}.`,
    () => `In addition, Google's ${LOCALRANK("Business Profile ranking help page")} confirms that complete, active profiles rank better nearby.`,
    (c) => `Similarly, Google spells out what decides ${c} map listings in its ${LOCALRANK("local results guide")}.`,
    () => `Speed also matters, as Google's ${CWV("Core Web Vitals documentation")} explains.`,
    (c) => `Also, many ${c} visitors browse on mobile data. Google's ${CWV("Core Web Vitals guide")} sets the speed targets.`,
    () => `In addition, Google measures loading, response and layout shift, as its ${CWV("page experience documentation")} describes.`,
    (c) => `Besides, fast pages keep ${c} buyers from leaving, as Google's ${CWV("Web Vitals guidance")} shows.`,
  ],
  aeo: [
    () => `In practice, marking up answers with ${FAQPAGE("FAQPage structured data")} helps search engines read them.`,
    (c) => `Also, mark up these ${c} answers with the ${FAQPAGE("schema.org FAQPage type")} so machines can read them.`,
    () => `In addition, the ${FAQPAGE("FAQPage vocabulary")} tells search engines which text is a question and which is the answer.`,
    (c) => `For instance, ${FAQPAGE("FAQPage markup")} turns each ${c} answer into data search tools can read.`,
    () => `In addition, Google's ${SDGUIDE("structured data guide")} shows how to label answers for search.`,
    (c) => `Likewise, Google's ${SDGUIDE("introduction to structured data")} shows ${c} firms how to label services and FAQs.`,
    () => `Also, Google's ${SDGUIDE("structured data documentation")} lists the markup that can earn rich results.`,
    (c) => `Then, ${c} sites can follow Google's ${SDGUIDE("guide to structured data")} to label answers.`,
    () => `After that, clear, people-first answers are what Google's ${HELPFUL("helpful content guidance")} asks for.`,
    (c) => `Also, write for ${c} readers first, as Google's ${HELPFUL("guide to helpful content")} recommends.`,
    () => `In addition, Google's ${HELPFUL("people-first content advice")} favours answers written from real experience.`,
    (c) => `In short, answers from real ${c} experience match Google's ${HELPFUL("helpful content guidance")}.`,
  ],
};
// "Key steps" list: short, transition-led sentences built from each city's own data (readability + transitions)
const STEPS_H = [(c) => `Choosing an SEO agency in ${c}: key steps`, (c) => `Working with an SEO agency in ${c}: where to start`, (c) => `SEO agency in ${c}: a simple plan`, (c) => `Your first five SEO moves in ${c}`];
const STEP_GBP = ["After that, keep your Google Business Profile, photos and reviews up to date.",
  "After that, reply to reviews and post fresh photos on your Google Business Profile.",
  "After that, check that your name, address and phone match everywhere online."];
const STEP_TRACK = ["Finally, track calls, WhatsApp chats and form leads, not just rankings.",
  "Finally, measure enquiries and sales, not only traffic.",
  "Finally, review the results every month and fix the weakest page first."];
function steps(c, k) {
  const lc = (x) => x.charAt(0).toLowerCase() + x.slice(1);
  const sec = c.sectors.slice(0, 2).map(([n]) => lc(n));
  const q = c.questions[0].replace(/\*\*/g, "").trim();
  const [a1, a2] = [c.areas[0], c.areas[1]], s = sec.join(" and ");
  return [
    pick(k("st1"), [`First, focus on the searches that matter most here, such as ${s}.`, `First, start with the demand that is already there: ${s}.`,
      `To begin, list the services buyers look for most, such as ${s}.`, `First, rank for what people here need most, like ${s}.`]),
    pick(k("st2"), [`Next, name the areas you serve, like ${a1} and ${a2}, on your service pages.`, `Next, give ${a1} and ${a2} their own local pages.`,
      `After that, mention ${a1}, ${a2} and other localities wherever you describe a service.`, `Next, show the localities you cover, starting with ${a1} and ${a2}.`]),
    pick(k("st3"), [`Then answer the questions people ask, for example: “${q}”`, `Then write a clear answer to common questions, such as “${q}”`,
      `Then add an FAQ that covers questions like “${q}”`, `Then reply on your pages to what buyers really type, such as “${q}”`]),
    pick(k("sgbp"), STEP_GBP),
    pick(k("strk"), STEP_TRACK),
  ];
}
const DEMO = (t) => `<a href="https://calendly.com/openinkhub/30min/">${t}</a>`;
const CONTACT = (t) => `<a href="/contact-us/">${t}</a>`;
// Closing call to action: opener x contact x demo x joiner, picked per city, with the city's own sector and area.
// Every opener keeps the keyphrase "SEO agency in <city>" (keyphrase density), in a different sentence each time.
const CTA_OPEN = [
  (c, s) => `Want an SEO agency in ${c} to plan search for your ${s} business?`,
  (c, s, a) => `Ready to be found across ${a}? Our SEO agency in ${c} can help.`,
  (c) => `Need an SEO agency in ${c} that also covers AI answers?`,
  (c) => `Curious how an SEO agency in ${c} would rate your Google and ChatGPT presence?`,
  (c, s) => `Planning to grow your ${s} enquiries with an SEO agency in ${c}?`,
  (c) => `Not sure where your website is losing customers? An SEO agency in ${c} can find out.`,
  (c) => `Thinking about hiring an SEO agency in ${c}?`,
  (c, s, a) => `Running a business near ${a}? Start with a short chat with an SEO agency in ${c}.`,
];
const CTA_CONTACT = [(c) => `Talk to our team about ${c}`, (c) => `Send us your ${c} website`, (c) => `Ask about an SEO audit of your ${c} website for ₹2,999 + GST`,
  () => "Message the Openink Hub team", () => "Contact us", (c) => `Tell us about your ${c} market`, () => "Share your goals with us", () => "Get in touch"];
const CTA_DEMO = [() => "book a free 30-minute demo", () => "pick a slot for a free call", () => "schedule a short video call",
  () => "book a free strategy session", () => "choose a time on our calendar", () => "set up a 30-minute walkthrough",
  (c) => `book a call to go through your ${c} rankings`, () => "reserve a free consultation"];
const CTA_JOIN = [" or ", ", or ", ". You can also ", " — or "];
const CTA = { open: CTA_OPEN, contact: CTA_CONTACT, demo: CTA_DEMO, join: CTA_JOIN };

// keep acronyms ("NRI services") and drop "(Trichy)"-style asides from names used inside sentences
const lcFirst = (x) => (/^[A-Z][a-z]/.test(x) ? x.charAt(0).toLowerCase() + x.slice(1) : x);
const short = (x) => x.replace(/\s*\(.*?\)/g, "");
// "A, B and C" from up to five localities (long lists made the sentence hard to read)
const list = (a) => (a.length === 1 ? a[0] : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
function cta(c, k) {
  const city = short(c.city), s = lcFirst(short(c.sectors[0][0])), a = short(c.areas[0]);
  const j = pick(k("cj"), CTA.join), contact = pick(k("cc"), CTA.contact)(city), demo = pick(k("cd"), CTA.demo)(city);
  return `${E(pick(k("co"), CTA.open)(city, s, a))} ${CONTACT(E(contact))}${j}${DEMO(E(demo))}.`;
}
function areasLine(c, k) {
  const ar = c.areas.slice(0, 5).map(short);
  return pick(k("areas"), AREAS)(short(c.city), list(ar), lcFirst(short(c.sectors[0][0])), ar[0], list(ar.slice(1)));
}

function render(c, img) {
  const k = (s) => c.file + ":" + s;
  const h2 = (s) => `<h2>${E(pick(k(s), H[s])(c.city))}</h2>`;
  const near = (c.near || []).map((s) => {
    // a nearby city whose guide was retired (content/seo/retired.json) links to the page it moved to
    const moved = RETIRED.get(`/best-seo-agency-in-${s}/`);
    if (moved?.startsWith("/seo-company-in-")) return `<a href="${moved}">${E(s.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()))} SEO guide</a>`;
    if (moved?.startsWith("/digital-marketing-")) return `<a href="${moved}">Digital marketing in ${E(s.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()))}</a>`;
    if (moved) {
      const name = s === "tiruchirappalli" ? "Trichy" : s.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
      return `<a href="${moved}">${E(name)} website development guide</a>`;
    }
    const f = path.join(PAGES, `best-seo-agency-in-${s}.json`);
    if (!fs.existsSync(f)) throw new Error(`${c.file}: unknown nearby city "${s}"`);
    const name = JSON.parse(fs.readFileSync(f, "utf8")).citylabel || s.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
    return `<a href="/best-seo-agency-in-${s}/">${E(name)} SEO guide</a>`;
  });
  return [
    `<h1>${T(c.h1)}</h1>`,
    coverFigure(img),
    `<p>${E(pick(k("lead"), LEAD)(c.city))}</p>`,
    ...c.intro.map((p) => `<p>${T(p)}</p>`),
    `<blockquote><p><strong>Quick answer:</strong> ${T(c.quick)}</p></blockquote>`,
    // see: [href, text] — the sister page for the same city (guide <-> service page), so the two don't compete
    c.see ? `<p>Also read ${`<a href="${E(c.see[0])}">${E(c.see[1])}</a>`}.</p>` : "",
    h2("market"), `<p>${T(c.market)}</p>`,
    `<ul>${c.sectors.map(([s, d]) => `<li><strong>${E(s)}:</strong> ${T(d)}</li>`).join("")}</ul>`,
    demand(c, k),
    h2("seo"), `<p>${T(c.seo)}</p>`, `<ul>${c.tactics.map((t) => `<li>${T(t)}</li>`).join("")}</ul>`, `<p>${pick(k("cseo"), CITE.seo)(short(c.city))} ${pick(k("lseo"), LINKS.seo)}</p>`,
    h2("aeo"), `<p>${T(c.aeo)}</p>`, `<ul>${c.questions.map((q) => `<li>${T(q)}</li>`).join("")}</ul>`, `<p>${pick(k("caeo"), CITE.aeo)(short(c.city))} ${pick(k("laeo"), LINKS.aeo)}</p>`,
    h2("geo"), `<p>${T(c.geo)} ${pick(k("lgeo"), LINKS.geo)}</p>`,
    h2("aio"), `<p>${T(c.aio)} ${pick(k("laio"), LINKS.aio)}</p>`,
    h2("example"), `<p>${T(c.example)}</p>`,
    h2("areas"), `<p>${E(areasLine(c, k))}</p>`,
    near.length ? `<p>Also see nearby: ${near.join(", ")}.</p>` : "",
    `<h2>${E(pick(k("steps"), STEPS_H)(c.city))}</h2>`, `<ul>${steps(c, k).map((x) => `<li>${E(x)}</li>`).join("")}</ul>`,
    h2("faq"), ...c.faqs.flatMap(([q, a]) => [`<h3>${E(q)}</h3>`, `<p>${T(a)}</p>`]),
    `<p>${cta(c, k)}</p>`,
  ].filter(Boolean).join("\n");
}

function setMeta(head, attr, key, content) {
  const m = head.meta.find((x) => x.key === key);
  if (m) m.content = content; else head.meta.push({ attr, key, content });
}

function jsonld(rec, c) {
  const url = rec.url;
  const plain = (s) => s.replace(/\*\*/g, "");
  return [{
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Article", "@id": `${url}#article`, url, headline: c.title, description: c.desc, inLanguage: "en-IN",
        datePublished: rec.date + "+05:30", dateModified: MOD, articleSection: CATEGORY.name,
        about: [{ "@type": "Thing", name: "Search engine optimization" }, { "@type": "Thing", name: "Answer engine optimization" },
          { "@type": "Thing", name: "Generative engine optimization" }, { "@type": "Thing", name: "Artificial intelligence optimization" }],
        contentLocation: { "@type": "City", name: c.city, containedInPlace: { "@type": "State", name: c.state } },
        author: { "@type": "Person", name: rec.author || "Openink Hub" },
        publisher: { "@id": `${BASE}/#organization` }, mainEntityOfPage: { "@id": `${url}#webpage` } },
      { "@type": "WebPage", "@id": `${url}#webpage`, url, name: c.title, description: c.desc, isPartOf: { "@id": `${BASE}/#website` },
        breadcrumb: { "@id": `${url}#breadcrumb` }, inLanguage: "en-IN" },
      { "@type": "Service", "@id": `${url}#service`, name: `SEO, AEO, GEO and AIO services in ${c.city}`,
        serviceType: "Search engine optimization", provider: { "@id": `${BASE}/#organization` },
        areaServed: { "@type": "City", name: c.city, containedInPlace: { "@type": "State", name: c.state } } },
      { "@type": "FAQPage", "@id": `${url}#faq`, mainEntity: c.faqs.map(([q, a]) => ({ "@type": "Question", name: q,
        acceptedAnswer: { "@type": "Answer", text: plain(a) } })) },
      { "@type": "BreadcrumbList", "@id": `${url}#breadcrumb`, itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${BASE}/` },
        { "@type": "ListItem", position: 2, name: CATEGORY.name, item: `${BASE}${CATEGORY.path}` },
        { "@type": "ListItem", position: 3, name: c.title, item: url }] },
      { "@type": "Organization", "@id": `${BASE}/#organization`, name: "openink Hub", url: `${BASE}/`,
        logo: { "@type": "ImageObject", url: `${BASE}/wp-content/uploads/2026/07/openinkhub-2.webp`, width: 928, height: 234 },
        telephone: "+91-7366904004", email: "info@openinkhub.io",
        address: { "@type": "PostalAddress", streetAddress: "203, Liya Complex, Main Road", addressLocality: "Ranchi",
          addressRegion: "Jharkhand", postalCode: "834001", addressCountry: "IN" } },
      { "@type": "WebSite", "@id": `${BASE}/#website`, url: `${BASE}/`, name: "openink Hub", publisher: { "@id": `${BASE}/#organization` } },
    ],
  }];
}

function apply(c) {
  const f = path.join(PAGES, c.file + ".json");
  if (!fs.existsSync(f)) throw new Error(`no page for ${c.file}`);
  for (const key of ["city", "state", "title", "h1", "desc", "quick", "intro", "market", "sectors", "areas", "seo", "tactics",
    "aeo", "questions", "geo", "aio", "example", "faqs"]) if (!c[key] || (Array.isArray(c[key]) && !c[key].length)) throw new Error(`${c.file}: missing ${key}`);
  const rec = JSON.parse(fs.readFileSync(f, "utf8"));
  rec.citylabel = c.city;
  if (c.keyphrase) { rec.keyphrase_override = c.keyphrase; rec.keyphrase_secondary_override = c.secondary || ["AEO", "GEO", "AIO"]; }
  else { delete rec.keyphrase_override; delete rec.keyphrase_secondary_override; }
  rec.title = c.title;
  rec.h1 = c.h1.replace(/\*\*/g, "");
  rec.excerpt = c.quick.replace(/\*\*/g, "");
  const img = makeCover({ dir: "articles", slug: c.file, title: c.title, label: `SEO · AEO · GEO · AIO · ${c.state}` });
  rec.featured_image = img;
  const html = render(c, img);
  // only a real content change moves the modified date (Google learns to ignore dates that change for nothing)
  const prevMod = (rec.head?.meta || []).find((m) => m.key === "article:modified_time")?.content;
  MOD = html !== rec.content_html || !prevMod ? TODAY : prevMod;
  rec.content_html = html;
  rec.content_source = "city-posts";
  rec.modified = MOD.slice(0, 19);
  rec.categories = [CATEGORY];
  rec.faqs = c.faqs.map(([q, a]) => ({ q, a: `<p>${T(a)}</p>` }));
  const hd = rec.head;
  hd.title = c.title;
  setMeta(hd, "name", "description", c.desc);
  setMeta(hd, "property", "og:title", c.title);
  setMeta(hd, "property", "og:description", c.desc);
  setMeta(hd, "property", "og:type", "article");
  setMeta(hd, "property", "article:modified_time", MOD);
  setMeta(hd, "property", "article:section", CATEGORY.name);
  setMeta(hd, "name", "twitter:title", c.title);
  setMeta(hd, "name", "twitter:description", c.desc);
  hd.jsonld = jsonld(rec, c);
  fs.writeFileSync(f, JSON.stringify(rec, null, 2) + "\n", "utf8");
}

const only = process.argv[2];
const entries = fs.readdirSync(SRC).filter((n) => n.endsWith(".json")).sort()
  .flatMap((n) => JSON.parse(fs.readFileSync(path.join(SRC, n), "utf8")));
// city labels first, so "near" links can use proper names
for (const c of entries) {
  const f = path.join(PAGES, c.file + ".json");
  if (fs.existsSync(f)) { const r = JSON.parse(fs.readFileSync(f, "utf8")); r.citylabel = c.city; fs.writeFileSync(f, JSON.stringify(r, null, 2) + "\n", "utf8"); }
}
let n = 0;
for (const c of entries) if (!only || c.file === only) { apply(c); n++; }
const titles = new Set(entries.map((c) => c.title)), descs = new Set(entries.map((c) => c.desc));
console.log(`composed ${n} city posts from ${entries.length} entries`);
if (titles.size !== entries.length || descs.size !== entries.length) { console.error("duplicate titles or descriptions!"); process.exit(1); }
for (const c of entries) {
  if (c.title.length > 65) console.warn(`  long title (${c.title.length}): ${c.file}`);
  if (c.desc.length > 160) console.warn(`  long description (${c.desc.length}): ${c.file}`);
}
