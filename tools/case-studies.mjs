/**
 * Client case studies on city pages (content/city-case-studies.json), built from the client's work item in
 * content/home.json (screenshot, services, PageSpeed scores, referring domains). Inserted into the page content
 * before the FAQ heading (or before the last H2), so it is part of the page copy and becomes a card like the rest.
 */
const E = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function caseStudyHtml(cs, w) {
  const p = w.pagespeed || {};
  const t = /^(\d{4})-(\d{2})-(\d{2})/.exec(w.pagespeed_tested || "");
  const when = t ? `${+t[3]} ${MON[+t[2] - 1]} ${t[1]}` : "";
  const scores = ["performance", "accessibility", "best_practices", "seo"].filter((k) => p[k] != null)
    .map((k) => `${k.replace("_", " ")} ${p[k]}`).join(", ");
  const items = [
    `<li><strong>What we did:</strong> ${E(w.services.join(", "))}</li>`,
    scores ? `<li><strong>Mobile PageSpeed:</strong> ${E(scores)}${w.pagespeed_report ? ` (<a href="${E(w.pagespeed_report)}" target="_blank" rel="noopener">${E(w.name)} PageSpeed report${when ? `, ${when}` : ""}</a>)` : ""}</li>` : "",
    p.rd ? `<li><strong>Referring domains:</strong> ${E(p.rd)}</li>` : "",
  ].filter(Boolean).join("");
  return `<h2>${E(cs.h2)}</h2>
<figure><img src="${E(w.img)}" alt="${E(w.alt)}" width="1280" height="800" loading="lazy"></figure>
${cs.story.map((s) => `<p>${E(s)}</p>`).join("\n")}
<ul>${items}</ul>
<p>See the live <a href="${E(w.url)}" target="_blank" rel="noopener">${E(w.name)} website</a>, or browse more client work in <a href="/our-success-stories/">our success stories</a>.</p>`;
}

/** Adds the case study to rec.content_html (once). */
export function addCaseStudy(rec, studies, work) {
  const cs = studies[rec.path];
  if (!cs || !rec.content_html || rec.content_html.includes(`href="${cs.url}"`)) return;
  const w = work.find((x) => x.url === cs.url);
  if (!w) throw new Error(`case study for ${rec.path}: no work item for ${cs.url} in home.json`);
  const html = caseStudyHtml(cs, w);
  const h2s = [...rec.content_html.matchAll(/<h2[\s>][\s\S]*?<\/h2>/g)];
  const faq = h2s.find((m) => /faq|question/i.test(m[0])) || h2s[h2s.length - 1];
  rec.content_html = faq ? rec.content_html.slice(0, faq.index) + html + "\n" + rec.content_html.slice(faq.index) : rec.content_html + "\n" + html;
}
