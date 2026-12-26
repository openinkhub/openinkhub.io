/**
 * POST /api/brochure  (Cloudflare Pages Function)
 *
 * Takes { name, email, phone, plan } from the brochure forms (AI SEO plans, website development), emails the brochure (PDF attached
 * plus a download link) to the visitor from info@openinkhub.io, and emails the lead to info@openinkhub.io.
 * Leads are not stored anywhere else.
 *
 * Sent through Resend (resend.com), with openinkhub.io verified there as a sending domain.
 * Settings (Cloudflare dashboard > Pages project > Settings > Variables and secrets):
 *   RESEND_API_KEY  secret, the Resend API key                                  required
 *   MAIL_FROM       default info@openinkhub.io (sender, on the verified domain)
 *   LEAD_TO         default info@openinkhub.io (where lead alerts go)
 */

const PLANS = {
  basic: { name: "Basic AI SEO plan", file: "/brochures/openink-hub-basic-ai-seo-plan.pdf", page: "/affordable-seo-packages/" },
  standard: { name: "Standard AI SEO plan", file: "/brochures/openink-hub-standard-ai-seo-plan.pdf", page: "/seo-pricing-packages/" },
  premium: { name: "Premium AI SEO plan", file: "/brochures/openink-hub-premium-ai-seo-plan.pdf", page: "/monthly-seo-packages/" },
  website: { name: "Website Development", file: "/brochures/openink-hub-website-development-brochure.pdf", page: "/website-design-agency/", topic: "website development" },
};

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
const clean = (s, max) => String(s ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, max);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function onRequestPost({ request, env }) {
  let d;
  try { d = request.headers.get("content-type")?.includes("json") ? await request.json() : Object.fromEntries(await request.formData()); }
  catch { return json({ ok: false, error: "Could not read the form." }, 400); }
  if (d.website) return json({ ok: true }); // honeypot: bots fill the hidden field
  const name = clean(d.name, 80), email = clean(d.email, 120).toLowerCase(), phone = clean(d.phone, 20);
  const keys = String(d.plan || "").split(",").map((k) => k.trim()).filter((k) => PLANS[k]);
  if (!keys.length) keys.push(...Object.keys(PLANS).filter((k) => !PLANS[k].topic)); // all AI SEO brochures
  if (name.length < 2) return json({ ok: false, error: "Please enter your name." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return json({ ok: false, error: "Please enter a valid email address." }, 400);
  if (phone.replace(/\D/g, "").length < 10) return json({ ok: false, error: "Please enter a valid phone number." }, 400);
  if (!env.RESEND_API_KEY) return json({ ok: false, error: "Email is not set up yet. Please write to info@openinkhub.io." }, 503);

  const origin = new URL(request.url).origin;
  const files = [];
  for (const k of keys) {
    const p = PLANS[k];
    try {
      const r = await (env.ASSETS ? env.ASSETS.fetch(new URL(p.file, origin)) : fetch(new URL(p.file, origin)));
      if (r.ok) files.push({ filename: p.file.split("/").pop(), data: new Uint8Array(await r.arrayBuffer()) });
    } catch { /* the email still carries the download link */ }
  }
  const list = keys.map((k) => PLANS[k]);
  const topic = list.every((p) => p.topic) ? list[0].topic : "AI SEO";
  const from = env.MAIL_FROM || "info@openinkhub.io";
  const leadTo = env.LEAD_TO || "info@openinkhub.io";
  const linksHtml = list.map((p) => `<li><a href="${origin}${p.file}">${esc(p.name)} brochure (PDF)</a> · <a href="${origin}${p.page}">${p.topic ? "prices and details" : "plan page"}</a></li>`).join("");
  const linksText = list.map((p) => `- ${p.name}: ${origin}${p.file}`).join("\n");
  try {
    await sendMail(env, from, [
      {
        to: email, replyTo: from,
        subject: list.length > 1 ? `Your Openink Hub ${topic} brochures` : `Your Openink Hub ${list[0].name} brochure`,
        text: `Hi ${name},\n\nThank you for your interest in Openink Hub ${topic}. Your brochure${list.length > 1 ? "s are" : " is"} attached. You can also download ${list.length > 1 ? "them" : "it"} here:\n${linksText}\n\nReply to this email or WhatsApp us to book a free 30-minute strategy call.\n\nOpenink Hub\n${origin}`,
        html: `<p>Hi ${esc(name)},</p><p>Thank you for your interest in Openink Hub ${topic}. Your brochure${list.length > 1 ? "s are" : " is"} attached. You can also download ${list.length > 1 ? "them" : "it"} here:</p><ul>${linksHtml}</ul><p>Reply to this email to book a free 30-minute strategy call.</p><p>Openink Hub<br><a href="${origin}">${origin.replace(/^https?:\/\//, "")}</a></p>`,
        files,
      },
      {
        to: leadTo, replyTo: email,
        subject: `Brochure lead: ${name} (${list.map((p) => p.name.split(" ")[0]).join(", ")})`,
        text: `New ${topic} brochure request\n\nName: ${name}\nEmail: ${email}\nPhone: ${phone}\nBrochure: ${list.map((p) => p.name).join(", ")}\nPage: ${clean(d.page, 200) || request.headers.get("referer") || ""}\nTime: ${new Date().toISOString()}\n`,
        html: `<p><strong>New ${topic} brochure request</strong></p><table><tr><td>Name</td><td>${esc(name)}</td></tr><tr><td>Email</td><td><a href="mailto:${esc(email)}">${esc(email)}</a></td></tr><tr><td>Phone</td><td><a href="tel:${esc(phone)}">${esc(phone)}</a></td></tr><tr><td>Brochure</td><td>${esc(list.map((p) => p.name).join(", "))}</td></tr><tr><td>Page</td><td>${esc(clean(d.page, 200) || request.headers.get("referer") || "")}</td></tr></table>`,
        files: [],
      },
    ]);
  } catch (e) {
    console.log("brochure mail failed:", e && e.message);
    return json({ ok: false, error: "We could not send the email right now. Please try again, or write to info@openinkhub.io.", downloads: list.map((p) => p.file) }, 502);
  }
  return json({ ok: true, downloads: list.map((p) => p.file) });
}

export const onRequestGet = () => json({ ok: false, error: "POST only" }, 405);
export const onRequestHead = () => new Response(null, { status: 405, headers: { allow: "POST", "x-robots-tag": "noindex, nofollow" } });

/* ---------- Resend (HTTPS API). Hostinger SMTP cannot be used: its servers sit on Cloudflare's network,
   which Pages Functions are not allowed to open sockets to. ---------- */
const b64 = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };

async function sendMail(env, from, messages) {
  for (const m of messages) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: `Openink Hub <${from}>`, to: [m.to], reply_to: m.replyTo, subject: m.subject, text: m.text, html: m.html,
        attachments: m.files.map((f) => ({ filename: f.filename, content: b64(f.data) })),
      }),
    });
    if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
  }
}
