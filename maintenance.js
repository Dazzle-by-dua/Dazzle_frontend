/* ==========================================================================
   DAZZLE BY DUA — Storefront Maintenance Mode Guard
   Runs in <head> before page paint to prevent content flash while ON,
   fails open (reveals storefront) if backend cannot be reached,
   always skips Admin Panel and active Razorpay payment verification callbacks.
   ========================================================================== */
(function () {
  "use strict";

  if (typeof window === "undefined" || typeof document === "undefined") return;

  var DEFAULT_API_BASE = "https://dazzle-backend-69un.onrender.com";
  var CHECK_TIMEOUT_MS = 1200;
  var PENDING_RZP_KEY = "dazzle_pending_rzp_order";
  var PENDING_RZP_TTL_MS = 2 * 60 * 60 * 1000;
  var STYLE_ID = "dazzle-maint-style";
  var SCREEN_ID = "dazzle-maintenance-screen";
  var DEFAULT_TEMPLATE = {
    heading: "We\u2019re polishing things up!",
    description: "We\u2019re currently making a few improvements to bring you a better shopping experience.",
    additionalMessage: "Our website will be back shortly. Thank you for your patience and understanding.",
    closingText: "With love, Team Dazzle by Dua."
  };

  var _active = false;
  var _checkPromise = null;
  var _bodyObserver = null;
  var _currentMessage = {
    heading: DEFAULT_TEMPLATE.heading,
    description: DEFAULT_TEMPLATE.description,
    additionalMessage: DEFAULT_TEMPLATE.additionalMessage,
    closingText: DEFAULT_TEMPLATE.closingText
  };

  function isAdminRoute() {
    try {
      var p = String(window.location && window.location.pathname || "").toLowerCase();
      if (/\/admin(?:\/|$|\.html)/.test(p) || p.indexOf("/admin/") !== -1) return true;
      if (window.AdminAuth || window.AdminApp) return true;
    } catch (e) {}
    return false;
  }

  function isPaymentCallbackFlow() {
    try {
      var p = String(window.location && window.location.pathname || "").toLowerCase();
      if (p.indexOf("checkout") === -1) return false;

      var merged = new URLSearchParams(window.location.search || "");
      var hash = window.location.hash || "";
      var qIdx = hash.indexOf("?");
      if (qIdx !== -1) {
        new URLSearchParams(hash.slice(qIdx + 1)).forEach(function (v, k) {
          if (!merged.has(k)) merged.set(k, v);
        });
      } else if (hash.indexOf("razorpay_") !== -1) {
        new URLSearchParams(hash.replace(/^#/, "")).forEach(function (v, k) {
          if (!merged.has(k)) merged.set(k, v);
        });
      }

      if (
        merged.get("razorpay_payment_id") ||
        merged.get("razorpay_order_id") ||
        merged.get("razorpay_signature") ||
        merged.get("order_success") ||
        merged.get("error_code") ||
        merged.get("error[code]") ||
        merged.get("error_description") ||
        merged.get("error[description]") ||
        merged.get("error_reason") ||
        merged.get("error[reason]")
      ) {
        return true;
      }

      var stores = [];
      try { if (typeof sessionStorage !== "undefined") stores.push(sessionStorage); } catch (e) {}
      try { if (typeof localStorage !== "undefined") stores.push(localStorage); } catch (e) {}
      for (var i = 0; i < stores.length; i++) {
        try {
          var raw = stores[i].getItem(PENDING_RZP_KEY);
          if (!raw) continue;
          var parsed = JSON.parse(raw);
          if (!parsed || typeof parsed !== "object") continue;
          if (parsed.created_at && (Date.now() - Number(parsed.created_at)) > PENDING_RZP_TTL_MS) continue;
          if (parsed.razorpay_order_id || parsed.order_id || parsed.pending_verification) {
            return true;
          }
        } catch (err) {}
      }
    } catch (e) {}
    return false;
  }

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent =
      "html.dazzle-maint-checking,html.dazzle-maint-checking body{background:#FAF5ED !important;}" +
      "html.dazzle-maint-checking body{visibility:hidden !important;opacity:0 !important;}" +
      "html.dazzle-maint-active,html.dazzle-maint-active body{background:#FAF5ED !important;height:100vh !important;height:100dvh !important;max-height:100vh !important;max-height:100dvh !important;overflow:hidden !important;overscroll-behavior:none !important;width:100% !important;margin:0 !important;padding:0 !important;}" +
      "html.dazzle-maint-active body{background:radial-gradient(circle at top,#FFFDF8 0%,#FAF5ED 55%,#F3E9D8 100%) !important;background-image:none !important;display:flex !important;align-items:center !important;justify-content:center !important;}" +
      "html.dazzle-maint-active body::before{display:none !important;}" +
      "html.dazzle-maint-active body>*:not(#" + SCREEN_ID + "){display:none !important;}" +
      "#" + SCREEN_ID + "{width:100%;height:100vh;height:100dvh;max-height:100vh;max-height:100dvh;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:clamp(0.5rem,2vh,1.5rem) clamp(0.65rem,3vw,1.5rem);box-sizing:border-box;font-family:'Montserrat',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1A1A1A;}" +
      "#" + SCREEN_ID + " .dm-card{width:100%;max-width:580px;max-height:100%;box-sizing:border-box;background:#FFFDF8;border:1px solid rgba(212,175,124,0.45);border-radius:clamp(14px,2.5vw,18px);box-shadow:0 20px 56px rgba(139,107,35,0.12);padding:clamp(1rem,3vh,2.35rem) clamp(1rem,4vw,2.5rem);text-align:center;position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;}" +
      "#" + SCREEN_ID + " .dm-card::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:linear-gradient(90deg,transparent,#D4AF7C,transparent);}" +
      "#" + SCREEN_ID + " .dm-logo{display:block;width:clamp(54px,11vh,88px);height:clamp(54px,11vh,88px);max-width:100%;margin:0 auto clamp(0.5rem,1.4vh,0.9rem);object-fit:contain;border-radius:50%;padding:4px;background:#FFFFFF;border:1px solid rgba(212,175,124,0.55);box-shadow:0 4px 14px rgba(139,107,35,0.08);box-sizing:border-box;flex-shrink:0;}" +
      "#" + SCREEN_ID + " .dm-contact{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0.3rem;margin:0 auto clamp(0.55rem,1.5vh,1rem);text-align:center;max-width:100%;flex-shrink:0;}" +
      "#" + SCREEN_ID + " .dm-contact-label{font-size:clamp(0.74rem,2vw,0.84rem);line-height:1.4;color:#5A554E;margin:0;letter-spacing:0.01em;}" +
      "#" + SCREEN_ID + " .dm-ig-link{display:inline-flex;align-items:center;justify-content:center;gap:0.4rem;padding:0.35rem 0.9rem;border-radius:999px;background:rgba(212,175,124,0.12);border:1px solid rgba(212,175,124,0.45);color:#8B6B23;font-size:clamp(0.78rem,2vw,0.86rem);font-weight:600;text-decoration:none;transition:background 0.2s ease,border-color 0.2s ease,color 0.2s ease;max-width:100%;overflow-wrap:anywhere;box-sizing:border-box;}" +
      "#" + SCREEN_ID + " .dm-ig-link:hover,#" + SCREEN_ID + " .dm-ig-link:focus-visible{background:rgba(212,175,124,0.22);border-color:#B99461;color:#6E5217;outline:none;}" +
      "#" + SCREEN_ID + " .dm-ig-icon{width:15px;height:15px;flex-shrink:0;color:#B99461;display:block;}" +
      "#" + SCREEN_ID + " .dm-divider{width:44px;height:1px;background:rgba(212,175,124,0.65);margin:0 auto clamp(0.6rem,1.6vh,1.1rem);flex-shrink:0;}" +
      "#" + SCREEN_ID + " .dm-title{font-family:'Playfair Display',Georgia,serif;font-size:clamp(1.3rem,3.6vw,2.2rem);font-weight:600;color:#1A1A1A;line-height:1.2;margin:0 0 clamp(0.5rem,1.4vh,0.9rem);overflow-wrap:anywhere;}" +
      "#" + SCREEN_ID + " .dm-copy{font-size:clamp(0.81rem,2vw,0.96rem);line-height:1.62;color:#5A554E;margin:0 0 clamp(0.42rem,1.1vh,0.72rem);white-space:pre-line;overflow-wrap:anywhere;max-width:100%;}" +
      "#" + SCREEN_ID + " .dm-signoff{font-family:'Playfair Display',Georgia,serif;font-style:italic;font-size:clamp(0.84rem,2.1vw,0.98rem);color:#8B6B23;margin:clamp(0.6rem,1.6vh,1.15rem) 0 0;padding-top:clamp(0.55rem,1.5vh,0.95rem);border-top:1px solid rgba(212,175,124,0.28);overflow-wrap:anywhere;width:100%;}" +
      "@media(max-width:480px){#" + SCREEN_ID + "{padding:0.5rem 0.65rem;}#" + SCREEN_ID + " .dm-card{padding:1.05rem 0.95rem;}#" + SCREEN_ID + " .dm-logo{width:56px;height:56px;}#" + SCREEN_ID + " .dm-title{font-size:1.35rem;}#" + SCREEN_ID + " .dm-copy{font-size:0.82rem;line-height:1.48;}}" +
      "@media(max-height:620px){#" + SCREEN_ID + "{padding:0.4rem 0.6rem;}#" + SCREEN_ID + " .dm-card{padding:0.85rem 0.9rem;}#" + SCREEN_ID + " .dm-logo{width:48px;height:48px;margin-bottom:0.4rem;}#" + SCREEN_ID + " .dm-contact{gap:0.2rem;margin-bottom:0.45rem;}#" + SCREEN_ID + " .dm-divider{margin-bottom:0.45rem;}#" + SCREEN_ID + " .dm-title{font-size:clamp(1.18rem,3.4vw,1.65rem);margin-bottom:0.4rem;}#" + SCREEN_ID + " .dm-copy{font-size:clamp(0.76rem,1.9vw,0.88rem);line-height:1.38;margin-bottom:0.35rem;}#" + SCREEN_ID + " .dm-signoff{font-size:0.82rem;margin-top:0.45rem;padding-top:0.45rem;}}";
    (document.head || document.documentElement).appendChild(style);
  }

  function resolveMessage(payload) {
    var data = (payload && typeof payload === "object") ? payload : null;
    if (data && data.maintenanceTemplate === "custom") {
      var custom = (data.maintenanceMessage && typeof data.maintenanceMessage === "object")
        ? data.maintenanceMessage
        : data.maintenanceCustomMessage;
      if (custom && typeof custom === "object") {
        var h = custom.heading != null ? String(custom.heading).trim() : "";
        var d = custom.description != null ? String(custom.description).trim() : "";
        var ex = custom.additionalMessage != null ? String(custom.additionalMessage).trim() : "";
        var cl = custom.closingText != null ? String(custom.closingText).trim() : "";
        if (h || d) {
          return {
            heading: h || DEFAULT_TEMPLATE.heading,
            description: d,
            additionalMessage: ex,
            closingText: cl
          };
        }
      }
    }
    return {
      heading: DEFAULT_TEMPLATE.heading,
      description: DEFAULT_TEMPLATE.description,
      additionalMessage: DEFAULT_TEMPLATE.additionalMessage,
      closingText: DEFAULT_TEMPLATE.closingText
    };
  }

  function createInstagramIconEl() {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "dm-ig-icon");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    var rect = document.createElementNS(ns, "rect");
    rect.setAttribute("x", "2");
    rect.setAttribute("y", "2");
    rect.setAttribute("width", "20");
    rect.setAttribute("height", "20");
    rect.setAttribute("rx", "5");
    rect.setAttribute("ry", "5");
    svg.appendChild(rect);

    var circle = document.createElementNS(ns, "circle");
    circle.setAttribute("cx", "12");
    circle.setAttribute("cy", "12");
    circle.setAttribute("r", "4");
    svg.appendChild(circle);

    var dot = document.createElementNS(ns, "circle");
    dot.setAttribute("cx", "17.5");
    dot.setAttribute("cy", "6.5");
    dot.setAttribute("r", "1");
    dot.setAttribute("fill", "currentColor");
    dot.setAttribute("stroke", "none");
    svg.appendChild(dot);

    return svg;
  }

  function renderCardContent(card, msg) {
    while (card.firstChild) {
      card.removeChild(card.firstChild);
    }

    var logo = document.createElement("img");
    logo.className = "dm-logo";
    logo.src = "logo.png";
    logo.alt = "Dazzle by Dua Logo";
    card.appendChild(logo);

    var contact = document.createElement("div");
    contact.className = "dm-contact";

    var contactLabel = document.createElement("p");
    contactLabel.className = "dm-contact-label";
    contactLabel.textContent = "For any queries, reach out to us";
    contact.appendChild(contactLabel);

    var igLink = document.createElement("a");
    igLink.className = "dm-ig-link";
    igLink.href = "https://www.instagram.com/dazzle.by.dua/";
    igLink.target = "_blank";
    igLink.rel = "noopener noreferrer";
    igLink.setAttribute("aria-label", "Reach out on Instagram @dazzle.by.dua");
    igLink.appendChild(createInstagramIconEl());

    var igHandle = document.createElement("span");
    igHandle.textContent = "@dazzle.by.dua";
    igLink.appendChild(igHandle);

    contact.appendChild(igLink);
    card.appendChild(contact);

    var divider = document.createElement("div");
    divider.className = "dm-divider";
    divider.setAttribute("aria-hidden", "true");
    card.appendChild(divider);

    var title = document.createElement("h1");
    title.className = "dm-title";
    title.textContent = msg.heading || DEFAULT_TEMPLATE.heading;
    card.appendChild(title);

    if (msg.description) {
      var desc = document.createElement("p");
      desc.className = "dm-copy dm-desc";
      desc.textContent = msg.description;
      card.appendChild(desc);
    }

    if (msg.additionalMessage) {
      var extra = document.createElement("p");
      extra.className = "dm-copy dm-extra";
      extra.textContent = msg.additionalMessage;
      card.appendChild(extra);
    }

    if (msg.closingText) {
      var signoff = document.createElement("p");
      signoff.className = "dm-signoff";
      signoff.textContent = msg.closingText;
      card.appendChild(signoff);
    }
  }

  function buildMaintenanceScreenEl() {
    var wrap = document.getElementById(SCREEN_ID);
    var card;
    if (!wrap) {
      wrap = document.createElement("main");
      wrap.id = SCREEN_ID;
      wrap.setAttribute("role", "main");
      wrap.setAttribute("aria-label", "Scheduled Maintenance");
      card = document.createElement("div");
      card.className = "dm-card";
      wrap.appendChild(card);
    } else {
      card = wrap.querySelector(".dm-card");
      if (!card) {
        card = document.createElement("div");
        card.className = "dm-card";
        wrap.appendChild(card);
      }
    }
    renderCardContent(card, _currentMessage);
    return wrap;
  }

  function mountScreenIntoBody() {
    if (!_active || !document.body) return;
    var existing = document.getElementById(SCREEN_ID);
    var built = buildMaintenanceScreenEl();
    if (!existing) {
      document.body.appendChild(built);
    }
    if (_bodyObserver) {
      try { _bodyObserver.disconnect(); } catch (e) {}
      _bodyObserver = null;
    }
  }

  function showMaintenanceScreen(payload) {
    if (isAdminRoute() || isPaymentCallbackFlow()) {
      hideMaintenanceScreen();
      return;
    }
    ensureStyles();
    _currentMessage = resolveMessage(payload);
    _active = true;
    document.documentElement.classList.remove("dazzle-maint-checking");
    document.documentElement.classList.add("dazzle-maint-active");

    if (document.body) {
      mountScreenIntoBody();
    } else if (!_bodyObserver && typeof MutationObserver === "function") {
      _bodyObserver = new MutationObserver(function () {
        if (document.body) {
          mountScreenIntoBody();
        }
      });
      _bodyObserver.observe(document.documentElement, { childList: true });
      document.addEventListener("DOMContentLoaded", mountScreenIntoBody, { once: true });
    }
  }

  function hideMaintenanceScreen() {
    _active = false;
    document.documentElement.classList.remove("dazzle-maint-checking");
    document.documentElement.classList.remove("dazzle-maint-active");
    if (_bodyObserver) {
      try { _bodyObserver.disconnect(); } catch (e) {}
      _bodyObserver = null;
    }
    var existing = document.getElementById(SCREEN_ID);
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }
    var styleEl = document.getElementById(STYLE_ID);
    if (styleEl && styleEl.parentNode) {
      styleEl.parentNode.removeChild(styleEl);
    }
  }

  function applyStatus(isMaintenance, payload) {
    if (isAdminRoute() || isPaymentCallbackFlow()) {
      hideMaintenanceScreen();
      return false;
    }
    if (isMaintenance === true) {
      showMaintenanceScreen(payload);
      return true;
    }
    hideMaintenanceScreen();
    return false;
  }

  function checkMaintenance() {
    if (isAdminRoute() || isPaymentCallbackFlow()) {
      hideMaintenanceScreen();
      return Promise.resolve(false);
    }
    if (_checkPromise) return _checkPromise;

    var apiBase = (window.API_BASE_URL && String(window.API_BASE_URL).trim()) || DEFAULT_API_BASE;
    var url = apiBase.replace(/\/+$/, "") + "/api/settings/maintenance?_t=" + Date.now();
    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, CHECK_TIMEOUT_MS) : null;

    _checkPromise = fetch(url, {
      method: "GET",
      cache: "no-store",
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) {
        if (!res || !res.ok) return null;
        return res.json();
      })
      .then(function (data) {
        if (data && typeof data === "object" && data.maintenanceMode === true) {
          return applyStatus(true, data);
        }
        // Explicitly OFF or unexpected shape -> reveal normal site safely
        return applyStatus(false, data);
      })
      .catch(function () {
        // Network error / unreachable backend -> fail open safely
        return applyStatus(false, null);
      })
      .finally(function () {
        if (timer) clearTimeout(timer);
        _checkPromise = null;
      });

    return _checkPromise;
  }

  window.DazzleMaintenance = {
    DEFAULT_TEMPLATE: {
      heading: DEFAULT_TEMPLATE.heading,
      description: DEFAULT_TEMPLATE.description,
      additionalMessage: DEFAULT_TEMPLATE.additionalMessage,
      closingText: DEFAULT_TEMPLATE.closingText
    },
    check: checkMaintenance,
    applyStatus: applyStatus,
    show: showMaintenanceScreen,
    hide: hideMaintenanceScreen,
    isActive: function () { return _active; },
    isPaymentCallbackFlow: isPaymentCallbackFlow
  };

  if (isAdminRoute() || isPaymentCallbackFlow()) {
    return;
  }

  // Pre-hide body immediately before HTML body renders so storefront content never flashes when Maintenance Mode is ON
  ensureStyles();
  document.documentElement.classList.add("dazzle-maint-checking");
  checkMaintenance();
})();
