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
      "html.dazzle-maint-active{background:#FAF5ED !important;overflow:auto !important;}" +
      "html.dazzle-maint-active body{background:radial-gradient(circle at top,#FFFDF8 0%,#FAF5ED 55%,#F3E9D8 100%) !important;background-image:none !important;min-height:100vh !important;margin:0 !important;padding:0 !important;display:flex !important;align-items:center !important;justify-content:center !important;}" +
      "html.dazzle-maint-active body::before{display:none !important;}" +
      "html.dazzle-maint-active body>*:not(#" + SCREEN_ID + "){display:none !important;}" +
      "#" + SCREEN_ID + "{width:100%;max-width:620px;padding:clamp(1.25rem,4vw,2rem);box-sizing:border-box;font-family:'Montserrat',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1A1A1A;}" +
      "#" + SCREEN_ID + " .dm-card{background:#FFFDF8;border:1px solid rgba(212,175,124,0.45);border-radius:18px;box-shadow:0 20px 56px rgba(139,107,35,0.12);padding:clamp(2rem,5vw,3.5rem) clamp(1.35rem,5vw,3rem);text-align:center;position:relative;overflow:hidden;}" +
      "#" + SCREEN_ID + " .dm-card::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:linear-gradient(90deg,transparent,#D4AF7C,transparent);}" +
      "#" + SCREEN_ID + " .dm-ornament{width:54px;height:54px;border-radius:50%;margin:0 auto 1.25rem;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,rgba(212,175,124,0.2),rgba(212,175,124,0.06));border:1px solid rgba(212,175,124,0.5);color:#B99461;font-size:1.35rem;}" +
      "#" + SCREEN_ID + " .dm-brand{font-size:0.78rem;font-weight:700;letter-spacing:0.24em;text-transform:uppercase;color:#B99461;margin-bottom:0.85rem;}" +
      "#" + SCREEN_ID + " .dm-divider{width:44px;height:1px;background:rgba(212,175,124,0.65);margin:0 auto 1.4rem;}" +
      "#" + SCREEN_ID + " .dm-title{font-family:'Playfair Display',Georgia,serif;font-size:clamp(1.65rem,4.5vw,2.4rem);font-weight:600;color:#1A1A1A;line-height:1.22;margin:0 0 1.1rem;overflow-wrap:anywhere;}" +
      "#" + SCREEN_ID + " .dm-copy{font-size:0.96rem;line-height:1.75;color:#5A554E;margin:0 0 0.85rem;white-space:pre-line;overflow-wrap:anywhere;}" +
      "#" + SCREEN_ID + " .dm-signoff{font-family:'Playfair Display',Georgia,serif;font-style:italic;font-size:1rem;color:#8B6B23;margin:1.5rem 0 0;padding-top:1.25rem;border-top:1px solid rgba(212,175,124,0.28);overflow-wrap:anywhere;}" +
      "@media(max-width:360px){#" + SCREEN_ID + "{padding:0.85rem;}#" + SCREEN_ID + " .dm-card{padding:1.75rem 1.1rem;}#" + SCREEN_ID + " .dm-copy{font-size:0.88rem;}}";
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

  function renderCardContent(card, msg) {
    while (card.firstChild) {
      card.removeChild(card.firstChild);
    }

    var ornament = document.createElement("div");
    ornament.className = "dm-ornament";
    ornament.setAttribute("aria-hidden", "true");
    ornament.textContent = "\u2726";
    card.appendChild(ornament);

    var brand = document.createElement("div");
    brand.className = "dm-brand";
    brand.textContent = "DAZZLE BY DUA";
    card.appendChild(brand);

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
