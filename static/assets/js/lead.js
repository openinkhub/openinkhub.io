// openink Hub — leads by permission. Nothing is read from the visitor's device or Google account unless they choose to share it.
//   every page:    cookie choice on the first visit
//   home page:     after "Accept", Google One Tap + "Continue with Google" button, then "Welcome, <name>"
//   service pages: after "Accept", an optional call-back form
// Cookie oih_consent = yes | no (180 days). Browser storage: oih_name (name they shared), oih_visit (only after "Accept"),
// oih_later (when they closed a box).
(function () {
  var me = document.currentScript, mode = me.getAttribute("data-lead"), client = me.getAttribute("data-client") || "";
  var DAY = 864e5, box = null;
  var get = function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  var set = function (k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var consent = function () { return (/(?:^|; )oih_consent=(yes|no)/.exec(document.cookie) || [])[1] || ""; };
  var first = function (n) { return String(n || "").trim().split(/\s+/)[0]; };
  var later = function () { set("oih_later", Date.now()); };
  var recent = function () { return Date.now() - (get("oih_later") || 0) < 30 * DAY; };

  function show(html, label) {
    if (box) box.remove();
    box = document.createElement("section");
    box.className = "lead-box"; box.setAttribute("role", "region"); box.setAttribute("aria-label", label);
    box.innerHTML = html;
    document.body.appendChild(box);
    return box;
  }
  function hide() { if (box) { box.remove(); box = null; } }
  function on(sel, fn) { var e = box && box.querySelector(sel); if (e) e.addEventListener("click", fn); }
  function welcome(name, text) {
    show('<p class="lead-title" role="status"></p><p></p><button type="button" class="lead-x" aria-label="Close">×</button>', "Welcome");
    box.querySelector(".lead-title").textContent = "Welcome, " + first(name) + "!";
    box.querySelectorAll("p")[1].textContent = text;
    on(".lead-x", hide);
    setTimeout(hide, 9000);
  }
  function send(data) {
    data.page = location.pathname;
    if (consent() === "yes") data.visit = get("oih_visit");
    return fetch("/api/lead", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) })
      .then(function (r) { return r.json(); });
  }
  // visit notes for the lead email; written only after "Accept"
  function note() {
    if (consent() !== "yes") return;
    var v = get("oih_visit") || { first: new Date().toISOString().slice(0, 10), ref: (document.referrer || "").split(/[?#]/)[0], utm: "", pages: [] };
    var utm = location.search.slice(1).split("&").filter(function (x) { return /^utm_(source|medium|campaign)=/.test(x); }).join(" ");
    if (utm) v.utm = utm;
    if (v.pages[v.pages.length - 1] !== location.pathname) v.pages = v.pages.concat(location.pathname).slice(-15);
    set("oih_visit", v);
  }

  /* ---------- home page: Google ---------- */
  function google() {
    var known = get("oih_name");
    if (known) { if (!sessionStorage.getItem("oih_hi")) { sessionStorage.setItem("oih_hi", "1"); welcome(known, "Good to see you again."); } return; }
    if (!client || recent() || consent() !== "yes") return; // Google's script sets a cookie, so it loads only after "Accept"
    var s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = function () {
      var id = window.google && google_id(); if (!id) return;
      id.initialize({ client_id: client, callback: signed, auto_select: false, cancel_on_tap_outside: false, context: "use", use_fedcm_for_prompt: true });
      show('<p class="lead-title">Welcome to Openink Hub</p><p>Continue with Google to share your name and email. We will contact you about our services. <a href="/privacy-policy/">Privacy policy</a></p><div class="lead-g"></div><p class="lead-status" role="status"></p><button type="button" class="lead-x" aria-label="Close">×</button>', "Continue with Google");
      on(".lead-x", function () { later(); id.cancel(); hide(); });
      id.renderButton(box.querySelector(".lead-g"), { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "pill" });
      id.prompt();
    };
    document.head.appendChild(s);
  }
  function google_id() { return window.google.accounts && window.google.accounts.id; }
  function signed(res) {
    var st = box && box.querySelector(".lead-status"); if (st) st.textContent = "One moment…";
    send({ credential: res.credential }).then(function (r) {
      if (!r.ok) { if (st) st.textContent = r.error || "Something went wrong. Please try again."; return; }
      set("oih_name", r.name); welcome(r.name, "Thank you. Our team will contact you soon.");
    }, function () { if (st) st.textContent = "Network error. Please try again."; });
  }

  /* ---------- every page: cookie choice; service pages: then an optional call-back form ---------- */
  function choose(v) {
    document.cookie = "oih_consent=" + v + "; Max-Age=" + 180 * 86400 + "; Path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
    var state = v === "yes" ? "granted" : "denied";
    if (window.gtag) window.gtag("consent", "update", { ad_storage: state, ad_user_data: state, ad_personalization: state, analytics_storage: state });
    if (v === "no") { set("oih_visit", null); hide(); return; }
    note();
    if (mode === "home") { hide(); google(); } else callback();
  }
  function ask() {
    show('<p class="lead-title">We use cookies</p><p>We use cookies to remember your visit, measure our website and show relevant ads. If you contact us, we also see the pages you visited. <a href="/cookie/">Cookie policy</a></p><div class="lead-btns"><button type="button" class="btn btn-primary btn-sm" data-yes>Accept</button><button type="button" class="btn btn-ghost btn-sm" data-no>Reject</button></div>', "Cookie choice");
    on("[data-yes]", function () { choose("yes"); });
    on("[data-no]", function () { choose("no"); });
  }
  function callback() {
    if (mode !== "service" || get("oih_name") || recent()) { hide(); return; }
    show('<p class="lead-title">Talk to our team</p><p>Share your name and WhatsApp number and we will contact you about our services. This is optional. <a href="/privacy-policy/">Privacy policy</a></p><form novalidate><label>Your name<input name="name" autocomplete="name" maxlength="80" required></label><label>WhatsApp number<input name="phone" type="tel" autocomplete="tel" maxlength="20" required></label><input class="lead-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><p class="lead-status" role="status"></p><div class="lead-btns"><button class="btn btn-primary btn-sm">Contact me</button><button type="button" class="btn btn-ghost btn-sm" data-skip>No thanks</button></div></form>', "Call-back request");
    on("[data-skip]", function () { later(); hide(); });
    box.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, st = f.querySelector(".lead-status"), b = f.querySelector(".btn-primary");
      b.disabled = true; st.textContent = "Sending…";
      send({ name: f.elements.name.value, phone: f.elements.phone.value, website: f.elements.website.value }).then(function (r) {
        if (!r.ok) { st.textContent = r.error || "Something went wrong. Please try again."; b.disabled = false; return; }
        set("oih_name", f.elements.name.value); welcome(f.elements.name.value, "Thank you. Our team will contact you soon.");
      }, function () { st.textContent = "Network error. Please try again."; b.disabled = false; });
    });
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href="#cookie-settings"]');
    if (a) { e.preventDefault(); ask(); }
  });
  note();
  // wait until the page has settled, so the box never slows down or moves the content
  var start = function () { setTimeout(!consent() ? ask : mode === "home" ? google : function () {}, consent() ? 3000 : 1500); };
  if (document.readyState === "complete") start(); else window.addEventListener("load", start);
})();
