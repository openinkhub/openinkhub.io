/**
 * POST /api/lead  (Cloudflare Pages Function), called by static/assets/js/lead.js
 *
 *  { credential, page, visit }          Google sign-in on the home page: the token is checked against Google's keys, and only
 *                                       the name and verified email inside it are used
 *  { name, phone, page, visit }         call-back form on service pages (shown after the cookie choice)
 *
 * The lead is emailed to LEAD_TO through Resend and is not stored anywhere else.
 * "visit" is sent only by visitors who accepted cookies. Same settings as /api/brochure: RESEND_API_KEY, MAIL_FROM, LEAD_TO.
 */
import { GOOGLE_CLIENT_ID } from "../_lib/google-client.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
const clean = (s, max) => String(s ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const bytes = (b64url) => Uint8Array.from(atob(b64url.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Check a Google ID token (signature, audience, issuer, expiry, verified email). Returns its claims or throws. */
export async function verifyGoogle(token, audience, now = Date.now() / 1000) {
  const [h, p, s, extra] = String(token).split(".");
  if (!audience || !h || !p || !s || extra !== undefined) throw new Error("bad token");
  const text = (x) => new TextDecoder().decode(bytes(x));
  const head = JSON.parse(text(h)), claims = JSON.parse(text(p));
  if (head.alg !== "RS256") throw new Error("bad algorithm");
  const { keys } = await (await fetch("https://www.googleapis.com/oauth2/v3/certs", { cf: { cacheTtl: 3600, cacheEverything: true } })).json();
  const jwk = keys.find((k) => k.kid === head.kid);
  if (!jwk) throw new Error("unknown key");
  const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, bytes(s), new TextEncoder().encode(`${h}.${p}`)))) throw new Error("bad signature");
  if (claims.aud !== audience) throw new Error("wrong audience");
  if (!["accounts.google.com", "https://accounts.google.com"].includes(claims.iss)) throw new Error("wrong issuer");
  if (!(claims.exp > now - 60)) throw new Error("expired");
  if (!claims.email || claims.email_verified !== true) throw new Error("email not verified");
  return claims;
}

export async function onRequestPost({ request, env }) {
  let d;
  try { d = await request.json(); } catch { return json({ ok: false, error: "Could not read the form." }, 400); }
  if (!d || typeof d !== "object") return json({ ok: false, error: "Could not read the form." }, 400);
  if (d.website) return json({ ok: true }); // honeypot: bots fill the hidden field

  let name, email = "", phone = "", source;
  if (d.credential) {
    let claims;
    try { claims = await verifyGoogle(d.credential, env.GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID); }
    catch (e) { console.log("google token refused:", e && e.message); return json({ ok: false, error: "Google sign-in could not be checked. Please try again." }, 401); }
    email = clean(claims.email, 120).toLowerCase();
    name = clean(claims.name, 80) || email.split("@")[0];
    source = "Google sign-in";
  } else {
    name = clean(d.name, 80); phone = clean(d.phone, 20);
    if (name.length < 2) return json({ ok: false, error: "Please enter your name." }, 400);
    const digits = phone.replace(/\D/g, "").length;
    if (digits < 10 || digits > 15) return json({ ok: false, error: "Please enter a valid WhatsApp number." }, 400);
    source = "Call-back request";
  }

  const v = d.visit && typeof d.visit === "object" ? d.visit : null;
  const rows = [
    ["Name", name], ["Email", email], ["WhatsApp", phone], ["Source", source], ["Page", clean(d.page, 200)],
    ...(v ? [["First visit", clean(v.first, 40)], ["Came from", clean(v.ref, 200)], ["Campaign", clean(v.utm, 200)],
      ["Pages seen", (Array.isArray(v.pages) ? v.pages : []).slice(-15).map((x) => clean(x, 100)).join(", ")]] : []),
    ["Time", new Date().toISOString()],
  ].filter(([, x]) => x);
  if (!env.RESEND_API_KEY) return json({ ok: false, error: "We could not save this right now. Please WhatsApp us on 7366904004." }, 503);
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: `Openink Hub <${env.MAIL_FROM || "info@openinkhub.io"}>`, to: [env.LEAD_TO || "info@openinkhub.io"], ...(email ? { reply_to: email } : {}),
        subject: `Website lead: ${name} (${source})`,
        text: rows.map(([k, x]) => `${k}: ${x}`).join("\n"),
        html: `<p><strong>New website lead</strong></p><table>${rows.map(([k, x]) => `<tr><td>${k}</td><td>${esc(x)}</td></tr>`).join("")}</table>`,
      }),
    });
    if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
  } catch (e) {
    console.log("lead mail failed:", e && e.message);
    return json({ ok: false, name, error: "We could not save this right now. Please WhatsApp us on 7366904004." }, 502);
  }
  return json({ ok: true, name });
}

export const onRequestGet = () => json({ ok: false, error: "POST only" }, 405);
export const onRequestHead = () => new Response(null, { status: 405, headers: { allow: "POST", "x-robots-tag": "noindex, nofollow" } });
