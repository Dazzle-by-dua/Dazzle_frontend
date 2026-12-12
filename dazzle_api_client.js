/* ==========================================================================
   DAZZLE BY DUA ? Production API Client & DazzleStore Bridge
   Seamless drop-in replacement / API connector for DazzleStore
   Enables 100% Admin -> API -> Database -> Storefront synchronization
   ========================================================================== */

(function (root, factory) {
  if (typeof define === "function" && define.amd) {
    define([], factory);
  } else if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.DazzleApi = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const API_BASE_URL = "https://dazzle-backend-69un.onrender.com";

  // Default API configuration
  const API_CONFIG = {
    BASE_URL: API_BASE_URL,
    STORAGE_AUTH_KEY: "dazzle_admin_session",
    STORAGE_CUSTOMER_KEY: "dazzle_customer_session",
    STORAGE_CSRF_KEY: "dazzle_csrf_token",
    TIMEOUT_MS: 10000
  };

  let _inMemoryCsrfToken = null;
  let _csrfRefreshPromise = null;
  let _migrationInFlight = { admin: null, customer: null };

  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/`/g, "&#96;");
  }

  function sanitizeUrl(url, allowRelative = true) {
    if (url === null || url === undefined) return "";
    const raw = String(url).trim();
    if (!raw) return "";
    // Reject ASCII control chars / whitespace inside schemes (e.g. "java\nscript:")
    const compact = raw.replace(/[\u0000-\u0020]+/g, "");
    if (/^(?:javascript|vbscript|data|file):/i.test(compact)) {
      return "";
    }
    if (/^https?:\/\//i.test(raw)) {
      return raw;
    }
    if (allowRelative && (raw.startsWith("/") || raw.startsWith("./") || raw.startsWith("../") || raw.startsWith("#") || !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(compact))) {
      // Disallow protocol-relative external redirects like "//evil.com"
      if (raw.startsWith("//")) return "";
      return raw;
    }
    return "";
  }

  function sanitizeRedirect(target, fallback = "index.html") {
    if (!target || typeof target !== "string") return fallback;
    const trimmed = target.trim();
    if (!trimmed) return fallback;
    try {
      const compact = trimmed.replace(/[\u0000-\u0020]+/g, "");
      if (/^(?:javascript|vbscript|data|file):/i.test(compact) || trimmed.startsWith("//")) {
        return fallback;
      }
      if (typeof window !== "undefined" && window.location) {
        const resolved = new URL(trimmed, window.location.href);
        if (resolved.origin !== window.location.origin) {
          return fallback;
        }
        return resolved.pathname + resolved.search + resolved.hash;
      }
    } catch (e) {
      return fallback;
    }
    return fallback;
  }

  function setCsrfToken(token) {
    _inMemoryCsrfToken = token ? String(token) : null;
    try {
      if (token) {
        sessionStorage.setItem(API_CONFIG.STORAGE_CSRF_KEY, String(token));
      } else {
        sessionStorage.removeItem(API_CONFIG.STORAGE_CSRF_KEY);
      }
    } catch (e) {}
  }

  function getCsrfToken() {
    if (_inMemoryCsrfToken) return _inMemoryCsrfToken;
    try {
      const stored = sessionStorage.getItem(API_CONFIG.STORAGE_CSRF_KEY);
      if (stored) {
        _inMemoryCsrfToken = stored;
        return stored;
      }
    } catch (e) {}
    return null;
  }

  async function ensureCsrfToken(forceRefresh = false) {
    if (!forceRefresh) {
      const existing = getCsrfToken();
      if (existing) return existing;
    }
    if (_csrfRefreshPromise) {
      return _csrfRefreshPromise;
    }
    const isAdmin = typeof window !== "undefined" && window.location && String(window.location.pathname || "").toLowerCase().includes("/admin");
    const scope = isAdmin ? "admin" : "customer";
    _csrfRefreshPromise = (async () => {
      try {
        const res = await fetch(`${API_CONFIG.BASE_URL}/api/auth/csrf?scope=${scope}`, {
          method: "GET",
          credentials: "include",
          cache: "no-store"
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data && data.csrf_token) {
            setCsrfToken(data.csrf_token);
            return data.csrf_token;
          }
        }
      } catch (e) {}
      return forceRefresh ? null : getCsrfToken();
    })();
    try {
      return await _csrfRefreshPromise;
    } finally {
      _csrfRefreshPromise = null;
    }
  }

  function _stripTokenFromStorageObj(key, storageObj) {
    try {
      const raw = storageObj.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && Object.prototype.hasOwnProperty.call(parsed, "token")) {
        const legacyToken = parsed.token || null;
        delete parsed.token;
        storageObj.setItem(key, JSON.stringify(parsed));
        return legacyToken;
      }
    } catch (e) {}
    return null;
  }

  async function migrateLegacySessionsIfNeeded() {
    if (typeof fetch !== "function") return;
    const checks = [
      { kind: "admin", key: API_CONFIG.STORAGE_AUTH_KEY, endpoint: "/api/auth/session/migrate" },
      { kind: "customer", key: API_CONFIG.STORAGE_CUSTOMER_KEY, endpoint: "/api/customer/auth/session/migrate" }
    ];
    for (const cfg of checks) {
      let legacyToken = null;
      try {
        legacyToken = _stripTokenFromStorageObj(cfg.key, sessionStorage) || _stripTokenFromStorageObj(cfg.key, localStorage) || legacyToken;
      } catch (e) {}
      if (legacyToken && !_migrationInFlight[cfg.kind]) {
        _migrationInFlight[cfg.kind] = fetch(`${API_CONFIG.BASE_URL}${cfg.endpoint}`, {
          method: "POST",
          headers: { "Authorization": `Bearer ${legacyToken}`, "X-Auth-Mode": "cookie" },
          credentials: "include"
        })
          .then(async (r) => {
            if (r.ok) {
              const d = await r.json().catch(() => ({}));
              if (d && d.csrf_token) setCsrfToken(d.csrf_token);
            }
          })
          .catch(() => {});
      }
      if (_migrationInFlight[cfg.kind]) {
        await _migrationInFlight[cfg.kind];
      }
    }
  }

  /**
   * Read sanitized session metadata without exposing any secret JWT
   */
  function getCustomerSessionMeta() {
    try {
      const sessStr = sessionStorage.getItem(API_CONFIG.STORAGE_CUSTOMER_KEY) || localStorage.getItem(API_CONFIG.STORAGE_CUSTOMER_KEY);
      if (sessStr) {
        const sess = JSON.parse(sessStr);
        if (sess && sess.token) {
          delete sess.token;
          try {
            if (sessionStorage.getItem(API_CONFIG.STORAGE_CUSTOMER_KEY)) sessionStorage.setItem(API_CONFIG.STORAGE_CUSTOMER_KEY, JSON.stringify(sess));
            if (localStorage.getItem(API_CONFIG.STORAGE_CUSTOMER_KEY)) localStorage.setItem(API_CONFIG.STORAGE_CUSTOMER_KEY, JSON.stringify(sess));
          } catch (err) {}
        }
        return sess;
      }
    } catch (e) {
      console.warn("Could not read customer auth session:", e);
    }
    return null;
  }

  function getAdminSessionMeta() {
    try {
      const sessStr = sessionStorage.getItem(API_CONFIG.STORAGE_AUTH_KEY) || localStorage.getItem(API_CONFIG.STORAGE_AUTH_KEY);
      if (sessStr) {
        const sess = JSON.parse(sessStr);
        if (sess && sess.token) {
          delete sess.token;
          try {
            if (sessionStorage.getItem(API_CONFIG.STORAGE_AUTH_KEY)) sessionStorage.setItem(API_CONFIG.STORAGE_AUTH_KEY, JSON.stringify(sess));
            if (localStorage.getItem(API_CONFIG.STORAGE_AUTH_KEY)) localStorage.setItem(API_CONFIG.STORAGE_AUTH_KEY, JSON.stringify(sess));
          } catch (err) {}
        }
        return sess;
      }
    } catch (e) {
      console.warn("Could not read auth session:", e);
    }
    return null;
  }

  /**
   * Core HTTP request handler (HttpOnly cookie authenticated + Double-Submit CSRF)
   */
  async function request(endpoint, options = {}) {
    await migrateLegacySessionsIfNeeded();

    const url = endpoint.startsWith("http") ? endpoint : `${API_CONFIG.BASE_URL}${endpoint}`;
    const method = String(options.method || "GET").toUpperCase();
    const isMutation = method === "POST" || method === "PUT" || method === "PATCH" || method === "DELETE";

    const headers = {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      "X-Auth-Mode": "cookie",
      ...(options.headers || {})
    };

    // Never leave stale Authorization tokens around unless caller passed an explicit one
    if (isMutation) {
      const csrfTok = getCsrfToken() || (await ensureCsrfToken());
      if (csrfTok && !headers["X-CSRF-Token"]) {
        headers["X-CSRF-Token"] = csrfTok;
      }
    }

    const fetchOptions = {
      ...options,
      method,
      headers,
      credentials: "include"
    };
    if (method === "GET" && !fetchOptions.cache) {
      fetchOptions.cache = "no-store";
    }

    if (options.body && typeof options.body === "object" && !(options.body instanceof FormData)) {
      fetchOptions.body = JSON.stringify(options.body);
    }

    let timeoutTimer = null;
    if (!fetchOptions.signal && typeof AbortController !== "undefined") {
      const controller = new AbortController();
      fetchOptions.signal = controller.signal;
      const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : (API_CONFIG.TIMEOUT_MS || 15000);
      timeoutTimer = setTimeout(() => controller.abort(), timeoutMs);
    }

    try {
      let response = await fetch(url, fetchOptions);
      let parsedErrorData = null;
      if (!response.ok && response.status === 403 && isMutation) {
        parsedErrorData = await response.json().catch(() => null);
        if (parsedErrorData && /csrf/i.test(String(parsedErrorData.detail || parsedErrorData.message || ""))) {
          const freshCsrf = await ensureCsrfToken(true);
          if (freshCsrf) {
            fetchOptions.headers["X-CSRF-Token"] = freshCsrf;
            response = await fetch(url, fetchOptions);
            parsedErrorData = null;
          }
        }
      }
      if (!response.ok) {
        const errorData = parsedErrorData || (await response.json().catch(() => ({ detail: response.statusText })));
        const apiErr = new Error(errorData.detail || `Request failed with status ${response.status}`);
        apiErr.status = response.status;
        throw apiErr;
      }
      const data = await response.json();
      if (data && typeof data === "object" && data.csrf_token) {
        setCsrfToken(data.csrf_token);
      }
      return data;
    } catch (err) {
      console.error(`API Error on ${url}:`, err);
      throw err;
    } finally {
      if (timeoutTimer) clearTimeout(timeoutTimer);
    }
  }

  // =========================================================================
  // Asynchronous API Services
  // =========================================================================
  const api = {
    config: API_CONFIG,
    security: {
      escapeHtml,
      sanitizeUrl,
      sanitizeRedirect,
      getCsrfToken,
      ensureCsrfToken,
      setCsrfToken,
      migrateLegacySessions: migrateLegacySessionsIfNeeded
    },

    // Authentication (HttpOnly cookies only; zero JWT stored in JS browser storage)
    auth: {
      async login(username, password, rememberMe = false) {
        const res = await request("/api/auth/login", {
          method: "POST",
          body: { username, password, rememberMe }
        });
        if (res && res.success && !res.requires_2fa && res.user) {
          const sessionData = {
            user: res.user.user,
            email: res.user.email,
            role: res.user.role,
            loginTime: res.loginTime
          };
          localStorage.removeItem(API_CONFIG.STORAGE_AUTH_KEY);
          sessionStorage.removeItem(API_CONFIG.STORAGE_AUTH_KEY);
          if (rememberMe) {
            localStorage.setItem(API_CONFIG.STORAGE_AUTH_KEY, JSON.stringify(sessionData));
          } else {
            sessionStorage.setItem(API_CONFIG.STORAGE_AUTH_KEY, JSON.stringify(sessionData));
          }
          if (res.csrf_token) setCsrfToken(res.csrf_token);
        }
        return res;
      },
      async me() {
        return await request("/api/auth/me");
      },
      async logout() {
        try {
          return await request("/api/auth/logout", { method: "POST" });
        } finally {
          localStorage.removeItem(API_CONFIG.STORAGE_AUTH_KEY);
          sessionStorage.removeItem(API_CONFIG.STORAGE_AUTH_KEY);
          setCsrfToken(null);
        }
      }
    },

    // Customer Authentication & Account Services
    customer: {
      async signupInitiate(name, email) {
        return await request("/api/customer/auth/signup/initiate", {
          method: "POST",
          body: { name, email }
        });
      },

      async signupResendOtp(email) {
        return await request("/api/customer/auth/signup/resend-otp", {
          method: "POST",
          body: { email }
        });
      },

      async signupVerifyOtp(email, otp) {
        return await request("/api/customer/auth/signup/verify-otp", {
          method: "POST",
          body: { email, otp }
        });
      },

      async signupComplete(email, signupToken, password, confirmPassword, rememberMe = false) {
        const res = await request("/api/customer/auth/signup/complete", {
          method: "POST",
          body: {
            email,
            signup_token: signupToken,
            password,
            confirm_password: confirmPassword
          }
        });
        if (res && res.success && res.user) {
          const sessionData = {
            user: res.user,
            loginTime: new Date().toISOString()
          };
          sessionStorage.setItem(API_CONFIG.STORAGE_CUSTOMER_KEY, JSON.stringify(sessionData));
          if (rememberMe) {
            localStorage.setItem(API_CONFIG.STORAGE_CUSTOMER_KEY, JSON.stringify(sessionData));
          } else {
            localStorage.removeItem(API_CONFIG.STORAGE_CUSTOMER_KEY);
          }
          if (res.csrf_token) setCsrfToken(res.csrf_token);
        }
        return res;
      },

      async login(email, password, rememberMe = false) {
        const res = await request("/api/customer/auth/login", {
          method: "POST",
          body: { email, password, remember_me: rememberMe }
        });
        if (res && res.success && res.user) {
          const sessionData = {
            user: res.user,
            loginTime: new Date().toISOString()
          };
          sessionStorage.setItem(API_CONFIG.STORAGE_CUSTOMER_KEY, JSON.stringify(sessionData));
          if (rememberMe) {
            localStorage.setItem(API_CONFIG.STORAGE_CUSTOMER_KEY, JSON.stringify(sessionData));
          } else {
            localStorage.removeItem(API_CONFIG.STORAGE_CUSTOMER_KEY);
          }
          if (res.csrf_token) setCsrfToken(res.csrf_token);
        }
        return res;
      },

      async me() {
        try {
          return await request("/api/customer/auth/me");
        } catch (e) {
          sessionStorage.removeItem(API_CONFIG.STORAGE_CUSTOMER_KEY);
          localStorage.removeItem(API_CONFIG.STORAGE_CUSTOMER_KEY);
          throw e;
        }
      },

      async logout() {
        try {
          await request("/api/customer/auth/logout", { method: "POST" });
        } finally {
          sessionStorage.removeItem(API_CONFIG.STORAGE_CUSTOMER_KEY);
          localStorage.removeItem(API_CONFIG.STORAGE_CUSTOMER_KEY);
        }
        return { success: true };
      },

      async forgotPassword(email) {
        return await request("/api/customer/auth/forgot-password", {
          method: "POST",
          body: { email }
        });
      },

      async verifyResetToken(token, email) {
        return await request(`/api/customer/auth/verify-reset-token?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`);
      },

      async resetPassword(token, email, newPassword, confirmPassword) {
        return await request("/api/customer/auth/reset-password", {
          method: "POST",
          body: {
            token,
            email,
            new_password: newPassword,
            confirm_password: confirmPassword
          }
        });
      },

      async getMyOrders() {
        return await request("/api/customer/orders");
      },

      async getOrders() {
        return await request("/api/customer/orders");
      },

      async getProfile() {
        return await request("/api/customer/profile");
      },

      async updateProfile(updates) {
        return await request("/api/customer/profile", {
          method: "PUT",
          body: updates
        });
      },

      getSession() {
        return getCustomerSessionMeta();
      },

      isLoggedIn() {
        const s = getCustomerSessionMeta();
        return Boolean(s && s.user);
      }
    },

    // Products
    products: {
      async getAll(filters = {}) {
        const params = new URLSearchParams();
        if (filters.category) params.append("category", filters.category);
        if (filters.inStock !== undefined) params.append("inStock", filters.inStock);
        if (filters.search) params.append("search", filters.search);
        if (filters.sort) params.append("sort", filters.sort);
        params.append("_t", String(Date.now()));
        const qs = params.toString() ? `?${params.toString()}` : "";
        return await request(`/api/products${qs}`, { cache: "no-store", timeoutMs: 15000 });
      },
      async getById(id) {
        return await request(`/api/products/${encodeURIComponent(id)}?_t=${Date.now()}`, { cache: "no-store", timeoutMs: 15000 });
      },
      async create(product) {
        return await request("/api/products", { method: "POST", body: product });
      },
      async update(id, updates) {
        return await request(`/api/products/${id}`, { method: "PUT", body: updates });
      },
      async toggleStock(id, inStock) {
        return await request(`/api/products/${id}/stock`, { method: "PATCH", body: { inStock } });
      },
      async delete(id) {
        return await request(`/api/products/${id}`, { method: "DELETE" });
      },
      async getDetailsMap() {
        return await request(`/api/products/details/map?_t=${Date.now()}`, { cache: "no-store", timeoutMs: 15000 });
      }
    },

    // Categories
    categories: {
      async getAll() {
        return await request("/api/categories");
      },
      async getById(id) {
        return await request(`/api/categories/${id}`);
      },
      async create(category) {
        return await request("/api/categories", { method: "POST", body: category });
      },
      async update(id, updates) {
        return await request(`/api/categories/${id}`, { method: "PUT", body: updates });
      },
      async delete(id) {
        return await request(`/api/categories/${id}`, { method: "DELETE" });
      }
    },

    // Orders
    orders: {
      async getAll(filters = {}) {
        const params = new URLSearchParams();
        if (filters.status) params.append("status", filters.status);
        if (filters.search) params.append("search", filters.search);
        const qs = params.toString() ? `?${params.toString()}` : "";
        return await request(`/api/orders${qs}`);
      },
      async getById(id) {
        return await request(`/api/orders/${id}`);
      },
      async create(order) {
        return await request("/api/orders", { method: "POST", body: order });
      },
      async updateStatus(id, status) {
        return await request(`/api/orders/${id}/status`, { method: "PATCH", body: { status } });
      },
      async delete(id) {
        return await request(`/api/orders/${id}`, { method: "DELETE" });
      },
      async createRazorpayOrder(payload) {
        return await request("/api/orders/razorpay/create-order", { method: "POST", body: payload });
      },
      async verifyRazorpayPayment(payload) {
        return await request("/api/orders/razorpay/verify", { method: "POST", body: payload });
      },
      async recordPaymentFailure(payload) {
        return await request("/api/orders/razorpay/payment-failed", { method: "POST", body: payload });
      },
      async getPaymentStatus(orderId, rzpOrderId = null) {
        const qs = rzpOrderId ? `?rzp_order_id=${encodeURIComponent(rzpOrderId)}` : "";
        return await request(`/api/orders/${encodeURIComponent(orderId)}/payment-status${qs}`);
      },
      async getDeliveryCharge(payload) {
        return await request("/api/orders/delivery-charge", { method: "POST", body: payload });
      },
      async getRazorpayConfig() {
        return await request("/api/orders/razorpay/config");
      }
    },


    // Customers
    customers: {
      async getAll() {
        return await request("/api/customers");
      },
      async getDetails(email) {
        return await request(`/api/customers/${encodeURIComponent(email)}`);
      }
    },

    // Reviews
    reviews: {
      async checkEligibility(productId) {
        return await request(`/api/reviews/eligibility?product_id=${encodeURIComponent(productId)}`);
      },
      async getAll(filters = {}) {
        const params = new URLSearchParams();
        if (filters.approvedOnly) params.append("approved_only", "true");
        if (filters.product) params.append("product", filters.product);
        const qs = params.toString() ? `?${params.toString()}` : "";
        return await request(`/api/reviews${qs}`);
      },
      async create(review) {
        return await request("/api/reviews", { method: "POST", body: review });
      },
      async update(id, updates) {
        return await request(`/api/reviews/${id}`, { method: "PUT", body: updates });
      },
      async toggleStatus(id, approved) {
        return await request(`/api/reviews/${id}/status`, { method: "PATCH", body: { approved } });
      },
      async delete(id) {
        return await request(`/api/reviews/${id}`, { method: "DELETE" });
      }
    },

    // Offers & Combos
    offers: {
      async getAll() {
        return await request("/api/offers");
      },
      async getCoupons() {
        return await request("/api/offers/coupons");
      },
      async getAvailableCoupons() {
        return await request("/api/offers/coupons/public");
      },
      async createCoupon(coupon) {
        return await request("/api/offers/coupons", { method: "POST", body: coupon });
      },
      async updateCoupon(id, updates) {
        return await request(`/api/offers/coupons/${id}`, { method: "PUT", body: updates });
      },
      async deleteCoupon(id) {
        return await request(`/api/offers/coupons/${id}`, { method: "DELETE" });
      },
      async validateCoupon(payload, orderTotal) {
        const body = (typeof payload === 'object' && payload !== null)
          ? payload
          : { code: payload, orderTotal: orderTotal || 0 };
        return await request("/api/offers/coupons/validate", {
          method: "POST",
          body
        });
      },
      async getCombos() {
        return await request("/api/offers/combos");
      },
      async getComboById(id) {
        return await request(`/api/offers/combos/${encodeURIComponent(id)}`);
      },
      async createCombo(combo) {
        return await request("/api/offers/combos", { method: "POST", body: combo });
      },
      async updateCombo(id, updates) {
        return await request(`/api/offers/combos/${encodeURIComponent(id)}`, { method: "PUT", body: updates });
      },
      async toggleComboStock(id, inStock) {
        return await request(`/api/offers/combos/${encodeURIComponent(id)}/stock`, { method: "PATCH", body: { inStock: Boolean(inStock) } });
      },
      async deleteCombo(id) {
        return await request(`/api/offers/combos/${encodeURIComponent(id)}`, { method: "DELETE" });
      }
    },

    // Homepage
    homepage: {
      async get() {
        return await request("/api/homepage");
      },
      async update(config) {
        return await request("/api/homepage", { method: "PUT", body: config });
      },
      async updateSection(section, data) {
        return await request(`/api/homepage/${section}`, { method: "PATCH", body: data });
      }
    },

    // Settings
    settings: {
      async get() {
        return await request(`/api/settings?_t=${Date.now()}`, { cache: "no-store" });
      },
      async update(settings) {
        return await request("/api/settings", { method: "PUT", body: settings });
      },
      async getMaintenance() {
        return await request(`/api/settings/maintenance?_t=${Date.now()}`, { cache: "no-store" });
      },
      async setMaintenance(payloadOrBool) {
        const body = (typeof payloadOrBool === "object" && payloadOrBool !== null)
          ? payloadOrBool
          : { maintenanceMode: Boolean(payloadOrBool) };
        return await request("/api/settings/maintenance", {
          method: "PATCH",
          body
        });
      }
    },

    // Navigation
    navigation: {
      async get() {
        return await request("/api/navigation");
      },
      async update(navigation) {
        return await request("/api/navigation", { method: "PUT", body: navigation });
      },
      async addItem(section, item) {
        return await request(`/api/navigation/${section}`, { method: "POST", body: item });
      },
      async deleteItem(section, index) {
        return await request(`/api/navigation/${section}/${index}`, { method: "DELETE" });
      }
    },

    // Pages & Policies
    pages: {
      async get() {
        return await request("/api/pages");
      },
      async update(content) {
        return await request("/api/pages", { method: "PUT", body: content });
      }
    },

    // Media
    media: {
      async getAll() {
        return await request("/api/media");
      },
      async upload(file, title, assetType = "Product Asset") {
        const formData = new FormData();
        formData.append("file", file);
        if (title) formData.append("title", title);
        formData.append("asset_type", assetType);

        const csrfTok = getCsrfToken() || (await ensureCsrfToken());
        const headers = { "X-Auth-Mode": "cookie" };
        if (csrfTok) headers["X-CSRF-Token"] = csrfTok;

        let res = await fetch(`${API_CONFIG.BASE_URL}/api/media/upload`, {
          method: "POST",
          headers,
          credentials: "include",
          body: formData
        });
        let parsedErr = null;
        if (!res.ok && res.status === 403) {
          parsedErr = await res.json().catch(() => null);
          if (parsedErr && /csrf/i.test(String(parsedErr.detail || parsedErr.message || ""))) {
            const freshCsrf = await ensureCsrfToken(true);
            if (freshCsrf) {
              headers["X-CSRF-Token"] = freshCsrf;
              res = await fetch(`${API_CONFIG.BASE_URL}/api/media/upload`, {
                method: "POST",
                headers,
                credentials: "include",
                body: formData
              });
              parsedErr = null;
            }
          }
        }
        if (!res.ok) {
          const errData = parsedErr || (await res.json().catch(() => ({ detail: "Upload failed" })));
          throw new Error(errData.detail || "Upload failed");
        }
        return await res.json();
      },
      async delete(filename) {
        return await request(`/api/media/${encodeURIComponent(filename)}`, { method: "DELETE" });
      }
    },

    // Dashboard
    dashboard: {
      async getStats() {
        return await request("/api/dashboard/stats");
      }
    },

    // Database Backup & Restore
    backup: {
      async export() {
        return await request("/api/backup/export");
      },
      async import(jsonData, adminPassword = null) {
        const body = typeof jsonData === "string" ? JSON.parse(jsonData) : jsonData;
        const headers = { "X-Admin-Confirm": "true" };
        if (adminPassword) headers["X-Admin-Password"] = adminPassword;
        return await request("/api/backup/import", { method: "POST", headers, body });
      },
      async reset(adminPassword = null) {
        const headers = { "X-Admin-Confirm": "true" };
        if (adminPassword) headers["X-Admin-Password"] = adminPassword;
        return await request("/api/backup/reset", { method: "POST", headers });
      }
    },

    // Full LocalStore Bootstrapper & Synchronizer
    // Pulls all data from backend API and writes into local DazzleStore / localStorage
    async syncFromBackend() {
      try {
        const exportData = await request("/api/backup/export");
        if (exportData && window.DazzleStore && typeof window.DazzleStore.importAll === "function") {
          window.DazzleStore.importAll(JSON.stringify(exportData));
          console.log("? DazzleStore successfully synchronized with backend database!");
          return true;
        }
      } catch (e) {
        console.warn("Unable to sync from backend, using current local cache:", e);
      }
      return false;
    }
  };

  return api;
});
