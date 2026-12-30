/**
 * Publish stand-alone articles from content/articles/extra-posts/<slug>.html as blog posts.
 *
 *   node tools/extra-posts.mjs [slug ...]     (then npm test; no slug = all)
 *
 * Each article's metadata lives in POSTS below; the body (with its <h1> and a plain FAQ section) in the HTML file.
 * Output: content/pages/<slug>.json (type "post"), FAQs parsed from the "Frequently asked questions" section.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeCover } from "./covers.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "content", "articles", "extra-posts");
const PAGES = path.join(ROOT, "content", "pages");
const BASE = "https://openinkhub.io";
const BLOG = { name: "Blogs", path: "/category/best-seo-content-agency/" };
const cat = (slug, name) => ({ name, path: `/category/${slug}/` });

const POSTS = [
  { slug: "seo-package-prices-india-study", date: "2026-12-31T03:00:00",
    title: "SEO Package Prices in India 2026: 84 Agencies Compared",
    desc: "We compared SEO package prices in India on 84 agency websites. Median starting price: ₹10,000 a month. See price bands, AEO and GEO pricing, and the data.",
    keyphrase: "seo package prices in india", secondary: ["seo cost in india", "monthly seo packages", "geo pricing"],
    categories: [cat("seo-services", "SEO"), BLOG], tags: [] },
  { slug: "best-rated-ats-for-small-business-scaling", date: "2026-11-14T19:00:00",
    title: "Best-Rated ATS for Small Business Scaling: How to Pick",
    desc: "The best-rated ATS for small business scaling: how to read ATS ratings, top-rated tools to shortlist, features for growth and a 6-step way to choose.",
    keyphrase: "best rated ats for small business scaling", secondary: ["top rated ats", "ats ratings", "ats for scaling"],
    categories: [cat("articles", "AI Tools"), BLOG], tags: [] },
  { slug: "best-ats-software-for-growing-small-businesses", date: "2026-11-14T19:05:00",
    title: "Best ATS Software for Growing Small Businesses",
    desc: "The best ATS software for growing small businesses, by growth stage: features and tools to look at, a 6-step choice guide and a switching checklist.",
    keyphrase: "best ats software for growing small businesses", secondary: ["ats by growth stage", "applicant tracking", "switching ats"],
    categories: [cat("articles", "AI Tools"), BLOG], tags: [] },
  { slug: "geo-framework", date: "2026-11-14T19:10:00",
    title: "GEO Framework: 6 Steps to Get Cited by AI Answers",
    desc: "A 6-step GEO framework to get your brand cited by ChatGPT, Gemini and Perplexity: audit, entity, answers, evidence, structure and tracking.",
    keyphrase: "geo framework", secondary: ["generative engine optimization", "ai citations", "ai visibility"],
    categories: [cat("geo", "GEO"), BLOG], tags: [] },
  { slug: "best-answer-engine-optimization-solutions-for-ai-tech", date: "2026-11-14T19:15:00",
    title: "Best Answer Engine Optimization Solutions for AI Tech",
    desc: "The best answer engine optimization solutions for AI tech companies: AEO tools and partners compared, what to look for and how to choose.",
    keyphrase: "best answer engine optimization solutions for ai tech", secondary: ["aeo tools", "aeo for saas", "featured snippets"],
    categories: [cat("aeo", "AEO"), BLOG], tags: [] },
  { slug: "whatsapp-opt-in", date: "2026-12-26T17:00:00",
    title: "WhatsApp Opt-In: How to Get Customer Consent",
    desc: "WhatsApp opt-in made simple: what Meta requires, eight places to collect consent, wording you can copy, record keeping and how to handle opt-outs.",
    keyphrase: "whatsapp opt-in", secondary: ["whatsapp consent", "whatsapp marketing permission", "opt-in message examples"],
    categories: [cat("whatsapp-automation", "WhatsApp Automation"), BLOG], tags: [] },
  { slug: "website-optimization", date: "2026-12-26T21:30:00",
    title: "Website Optimization: What to Fix First",
    desc: "Website optimization explained: the five parts of the work, what to fix first in eight industries, Google's speed targets and a simple 30-day plan.",
    keyphrase: "website optimization", secondary: ["website speed", "website optimization by industry", "core web vitals"],
    categories: [{"name":"SEO","path":"/category/seo-services/"}, BLOG], tags: [] },
  { slug: "google-business-profile-posts", date: "2026-12-31T10:00:00",
    title: "How Often to Post on Google Business Profile",
    desc: "How often to post on Google Business Profile, which of the three post types to use, what to write, and why Google may not approve a post.",
    keyphrase: "google business profile posts", secondary: ["gmb posts","google business profile post types","google posts schedule"],
    categories: [cat("gmb", "GMB"), BLOG], tags: [] },
  { slug: "hrms-vs-payroll-software", date: "2026-12-31T10:05:00",
    title: "HRMS vs Payroll Software: Which One to Choose",
    desc: "HRMS vs payroll software compared task by task: salaries, attendance, leave, PF and ESI, with clear signs that show which one your business needs.",
    keyphrase: "hrms vs payroll software", secondary: ["payroll software","hrms","attendance and payroll"],
    categories: [cat("articles", "AI Tools"), BLOG], tags: [] },
  { slug: "how-to-choose-hrms-software", date: "2026-12-31T10:10:00",
    title: "How to Choose HRMS Software for a Small Business",
    desc: "How to choose HRMS software: the features a small business needs, questions to ask in a demo, data safety checks and a six-step way to decide.",
    keyphrase: "choose hrms software", secondary: ["hrms software","hrms features","hrms for small business"],
    categories: [cat("articles", "AI Tools"), BLOG], tags: [] },
  { slug: "ai-voice-agent-vs-ivr", date: "2026-12-31T10:15:00",
    title: "AI Voice Agent vs IVR: Key Differences",
    desc: "AI voice agent vs IVR compared: how each one works, what it can answer, the risks, and which system suits the calls your business gets.",
    keyphrase: "ai voice agent vs ivr", secondary: ["ai voice agent","ivr system","ai ivr"],
    categories: [cat("articles", "AI Tools"), BLOG], tags: [] },
  { slug: "how-to-set-up-ai-voice-agent", date: "2026-12-31T10:20:00",
    title: "How to Set Up an AI Voice Agent for Business Calls",
    desc: "How to set up an AI voice agent in seven steps: which calls to start with, what it should say, how to test it and when a person takes over.",
    keyphrase: "ai voice agent", secondary: ["set up ai voice agent","ai phone agent","ai call answering"],
    categories: [cat("articles", "AI Tools"), BLOG], tags: [] },
  { slug: "what-is-social-media-optimization", date: "2026-12-31T10:25:00",
    title: "What Is Social Media Optimization? SMO vs SMM",
    desc: "What is social media optimization? A simple answer, how SMO differs from SMM, a seven-step profile checklist and what to measure each month.",
    keyphrase: "social media optimization", secondary: ["smo","smo vs smm","optimize social media profile"],
    categories: [cat("seo-services", "SEO"), BLOG], tags: [] },
  { slug: "best-social-media-platform-for-business", date: "2026-12-31T10:30:00",
    title: "Best Social Media Platform for Your Business",
    desc: "Find the best social media platform for your business: LinkedIn, Instagram, Facebook, YouTube and Threads compared by trade, effort and audience.",
    keyphrase: "best social media platform for business", secondary: ["social media platform","linkedin vs instagram for business","social media for small business"],
    categories: [cat("seo-services", "SEO"), BLOG], tags: [] },
  { slug: "how-often-to-post-on-social-media", date: "2026-12-31T10:35:00",
    title: "How Often to Post on Social Media for Business",
    desc: "How often to post on social media: a starting pace for each platform, a simple weekly plan and a way to find the best number for your business.",
    keyphrase: "how often to post on social media", secondary: ["social media posting schedule","best time to post","weekly social media plan"],
    categories: [cat("seo-services", "SEO"), BLOG], tags: [] }
];

const strip = (h) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const template = JSON.parse(fs.readFileSync(path.join(PAGES, "website-development-process.json"), "utf8"));

const only = process.argv.slice(2);
for (const p of POSTS) {
  if (only.length && !only.includes(p.slug)) continue;
  const file = path.join(SRC, `${p.slug}.html`);
  let html = fs.readFileSync(file, "utf8").trim();
  const h1 = strip((/<h1>([\s\S]*?)<\/h1>/.exec(html) || [])[1] || p.title);
  const url = `${BASE}/${p.slug}/`;
  // keep the publish date set by tools/set-dates.mjs once the page exists
  const prevFile = path.join(PAGES, `${p.slug}.json`);
  const prev = fs.existsSync(prevFile) ? JSON.parse(fs.readFileSync(prevFile, "utf8")) : null;
  const cover = makeCover({ dir: "articles", slug: p.slug, title: p.title, label: p.categories[0].name });
  html = html.replace(/(<\/h1>)/, `$1\n<figure><img src="${cover.src}" alt="${cover.alt}" width="1200" height="630"></figure>`);
  // FAQs from the plain FAQ section (h3 question + p answer)
  const faqPart = html.split(/<h2>Frequently asked questions<\/h2>/i)[1] || "";
  const faqs = [...faqPart.matchAll(/<h3>([\s\S]*?)<\/h3>\s*(<p>[\s\S]*?<\/p>)/g)].map((m) => ({ q: strip(m[1]), a: m[2] }));
  const firstP = strip((/<p>([\s\S]*?)<\/p>/.exec(html) || [])[1] || "");
  const head = JSON.parse(JSON.stringify(template.head));
  head.title = p.title;
  head.meta = head.meta.filter((m) => /^(robots|googlebot|bingbot)$/.test(m.key));
  head.meta.push({ attr: "name", key: "description", content: p.desc }, { attr: "property", key: "og:url", content: url },
    { attr: "property", key: "og:type", content: "article" }, { attr: "name", key: "twitter:card", content: "summary_large_image" });
  head.links = [{ rel: "canonical", href: url, hreflang: null, type: null, sizes: null }];
  head.jsonld = [];
  const rec = {
    url, path: `/${p.slug}/`, status: 200, type: "post",
    title: p.title, h1, date: prev?.date || p.date, modified: prev?.modified || p.date, author: template.author,
    excerpt: firstP.length > 200 ? firstP.slice(0, firstP.lastIndexOf(" ", 197)) + "…" : firstP,
    keyphrase_override: p.keyphrase, keyphrase_secondary_override: p.secondary,
    categories: p.categories, tags: p.tags, faqs,
    featured_image: cover, content_source: "extra-posts", head, content_html: html
  };
  fs.writeFileSync(path.join(PAGES, `${p.slug}.json`), JSON.stringify(rec, null, 2) + "\n");
  console.log(`${rec.path}  faqs ${faqs.length}  words ${strip(html).split(" ").length}`);
}
