/* ========================================================
   DAZZLE BY DUA - Admin Authentication Layer
   Connects to Render Deployed REST API with HttpOnly Cookies & CSRF Protection
   ======================================================== */

window.API_BASE_URL = window.API_BASE_URL || "https://dazzle-backend-69un.onrender.com";
var API_BASE_URL = window.API_BASE_URL;

window.AdminAuth = window.AdminAuth || {

  STORAGE_KEY: "dazzle_admin_session",
  CSRF_STORAGE_KEY: "dazzle_csrf_token",
  API_BASE_URL: API_BASE_URL,

  sanitizeRedirect(target, fallback = "index.html") {
    if (!target || typeof target !== "string") return fallback;
    const trimmed = target.trim();
    if (!trimmed) return fallback;
    const compact = trimmed.replace(/[\u0000-\u0020]+/g, "");
    if (/^(?:javascript|vbscript|data|file):/i.test(compact) || trimmed.startsWith("//")) {
      return fallback;
    }
    try {
      const resolved = new URL(trimmed, window.location.href);
      if (resolved.origin !== window.location.origin) {
        return fallback;
      }
      return resolved.pathname + resolved.search + resolved.hash;
    } catch (e) {
      return fallback;
    }
  },

  setCsrfToken(token) {
    try {
      if (token) {
        sessionStorage.setItem(this.CSRF_STORAGE_KEY, String(token));
      } else {
        sessionStorage.removeItem(this.CSRF_STORAGE_KEY);
      }
    } catch (e) {}
  },

  getCsrfToken() {
    try {
      return sessionStorage.getItem(this.CSRF_STORAGE_KEY) || null;
    } catch (e) {
      return null;
    }
  },

  async ensureCsrfToken(forceRefresh = false) {
    if (!forceRefresh) {
      const existing = this.getCsrfToken();
      if (existing) return existing;
    }
    if (this._csrfRefreshPromise) {
      return this._csrfRefreshPromise;
    }
    this._csrfRefreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/csrf?scope=admin`, {
          method: "GET",
          credentials: "include",
          cache: "no-store"
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data && data.csrf_token) {
            this.setCsrfToken(data.csrf_token);
            return data.csrf_token;
          }
        }
      } catch (e) {}
      return forceRefresh ? null : this.getCsrfToken();
    })();
    try {
      return await this._csrfRefreshPromise;
    } finally {
      this._csrfRefreshPromise = null;
    }
  },

  _persistSessionMeta(userObj, rememberMe, csrfToken) {
    const cleanMeta = {
      user: (userObj && userObj.user) || "Dua",
      email: (userObj && userObj.email) || "",
      role: (userObj && userObj.role) || "Master Administrator",
      loginTime: (userObj && userObj.loginTime) || new Date().toISOString()
    };

    try {
      localStorage.removeItem(this.STORAGE_KEY);
      sessionStorage.removeItem(this.STORAGE_KEY);
      if (rememberMe) {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(cleanMeta));
      } else {
        sessionStorage.setItem(this.STORAGE_KEY, JSON.stringify(cleanMeta));
      }
    } catch (e) {}

    if (csrfToken) {
      this.setCsrfToken(csrfToken);
    }
    return cleanMeta;
  },

  // Read sanitized non-secret session metadata (and strip any legacy token field)
  getSession() {
    try {
      const sources = [
        { store: sessionStorage, isLocal: false },
        { store: localStorage, isLocal: true }
      ];
      for (const src of sources) {
        const raw = src.store.getItem(this.STORAGE_KEY);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          if (Object.prototype.hasOwnProperty.call(parsed, "token")) {
            const legacyToken = parsed.token;
            delete parsed.token;
            src.store.setItem(this.STORAGE_KEY, JSON.stringify(parsed));
            if (legacyToken) {
              this._legacyTokenPending = legacyToken;
              this._legacyRemember = src.isLocal;
            }
          }
          return parsed;
        }
      }
    } catch (e) {
      console.warn("Error reading session:", e);
    }
    return null;
  },

  // Never expose JWTs in JS storage
  getToken() {
    return null;
  },

  isAuthenticated() {
    return !!this.getSession();
  },

  async migrateLegacySessionIfNeeded() {
    this.getSession();
    const legacyToken = this._legacyTokenPending;
    if (!legacyToken) return false;
    this._legacyTokenPending = null;
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/session/migrate`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${legacyToken}`,
          "X-Auth-Mode": "cookie"
        },
        credentials: "include"
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data && data.user) {
          this._persistSessionMeta(data.user, !!this._legacyRemember, data.csrf_token);
          return true;
        }
      }
    } catch (e) {}
    return false;
  },

  async verifySession() {
    try {
      await this.migrateLegacySessionIfNeeded();
      const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
        method: "GET",
        credentials: "include"
      });
      if (!res.ok) {
        this._clearLocalSession();
        return false;
      }
      const userData = await res.json().catch(() => null);
      if (!userData) {
        this._clearLocalSession();
        return false;
      }
      const remember = !!localStorage.getItem(this.STORAGE_KEY);
      this._persistSessionMeta({
        user: userData.name || userData.user || userData.username || "Dua",
        email: userData.email || "",
        role: userData.role || "Master Administrator",
        loginTime: new Date().toISOString()
      }, remember, null);
      await this.ensureCsrfToken(true);
      return true;
    } catch (e) {
      return false;
    }
  },

  _clearLocalSession() {
    try {
      localStorage.removeItem(this.STORAGE_KEY);
      sessionStorage.removeItem(this.STORAGE_KEY);
      this.setCsrfToken(null);
    } catch (e) {}
  },

  // Perform login against Render FastAPI Backend (HttpOnly Cookie Mode)
  async login(identifier, password, rememberMe = false) {
    const cleanId = (identifier || "").trim();
    const cleanPass = (password || "").trim();

    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Auth-Mode": "cookie"
        },
        credentials: "include",
        body: JSON.stringify({
          username: cleanId,
          password: cleanPass,
          rememberMe: !!rememberMe
        })
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success) {
        if (data.requires_2fa) {
          return {
            success: false,
            requires_2fa: true,
            temp_token: data.temp_token,
            rememberMe: !!rememberMe,
            message: data.message || "Two-factor authentication code required."
          };
        }

        const sessionData = this._persistSessionMeta(
          {
            user: (data.user && data.user.user) || "Dua",
            email: (data.user && data.user.email) || cleanId,
            role: (data.user && data.user.role) || "Master Administrator",
            loginTime: data.loginTime || new Date().toISOString()
          },
          !!rememberMe,
          data.csrf_token
        );

        return {
          success: true,
          user: sessionData
        };
      } else {
        return {
          success: false,
          message: data.detail || data.message || "Invalid admin credentials. Please check your username/email and password."
        };
      }
    } catch (netErr) {
      console.warn("Backend authentication connection error:", netErr);
      return {
        success: false,
        message: "Failed to connect to authentication server at " + API_BASE_URL + ". Please check your network connection."
      };
    }
  },

  // Complete 2FA login verification
  async verify2FA(tempToken, code, rememberMe = false) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/login/2fa`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Auth-Mode": "cookie"
        },
        credentials: "include",
        body: JSON.stringify({
          temp_token: tempToken,
          code: String(code).trim(),
          rememberMe: !!rememberMe
        })
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        const sessionData = this._persistSessionMeta(
          {
            user: (data.user && data.user.user) || "Dua",
            email: (data.user && data.user.email) || "",
            role: (data.user && data.user.role) || "Master Administrator",
            loginTime: data.loginTime || new Date().toISOString()
          },
          !!rememberMe,
          data.csrf_token
        );

        return { success: true, user: sessionData };
      }
      return {
        success: false,
        message: data.detail || data.message || "Invalid two-factor authentication code."
      };
    } catch (err) {
      return { success: false, message: "Connection error during two-factor verification." };
    }
  },

  // Clear session and notify backend
  async logout() {
    try {
      const csrfTok = this.getCsrfToken() || (await this.ensureCsrfToken());
      const headers = {
        "Content-Type": "application/json",
        "X-Auth-Mode": "cookie"
      };
      if (csrfTok) {
        headers["X-CSRF-Token"] = csrfTok;
      }
      let logoutRes = await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: "POST",
        headers,
        credentials: "include"
      }).catch(() => null);
      if (logoutRes && logoutRes.status === 403) {
        const freshCsrf = await this.ensureCsrfToken(true);
        if (freshCsrf) {
          headers["X-CSRF-Token"] = freshCsrf;
          await fetch(`${API_BASE_URL}/api/auth/logout`, {
            method: "POST",
            headers,
            credentials: "include"
          }).catch(() => {});
        }
      }
    } catch (e) {
      console.warn("Logout notification error:", e);
    }

    this._clearLocalSession();

    const idx = window.location.pathname.indexOf("/admin");
    const prefix = idx >= 0 ? window.location.pathname.slice(0, idx) : "";
    window.location.replace(prefix + "/admin/login.html");
  },

  // Protect Admin pages: redirects unauthenticated users to login.html
  protectPage() {
    if (!this.isAuthenticated()) {
      const currentUrl = window.location.pathname + window.location.search + window.location.hash;
      const redirectTarget = encodeURIComponent(currentUrl);

      if (document.documentElement) {
        document.documentElement.style.visibility = "hidden";
      }

      const idx = window.location.pathname.indexOf("/admin");
      const prefix = idx >= 0 ? window.location.pathname.slice(0, idx) : "";
      window.location.replace(prefix + "/admin/login.html?redirect=" + redirectTarget);
      return false;
    }

    if (document.documentElement) {
      document.documentElement.style.visibility = "";
    }
    return true;
  }
};

// Immediate protection + background server session check when auth.js loads on protected admin pages
(function() {
  const path = window.location.pathname.toLowerCase();
  if (path.includes("/admin") && !path.endsWith("login.html") && !path.endsWith("login")) {
    if (window.AdminAuth.protectPage()) {
      window.AdminAuth.verifySession().then((ok) => {
        if (!ok) {
          const currentUrl = window.location.pathname + window.location.search + window.location.hash;
          const idx = window.location.pathname.indexOf("/admin");
          const prefix = idx >= 0 ? window.location.pathname.slice(0, idx) : "";
          window.location.replace(prefix + "/admin/login.html?redirect=" + encodeURIComponent(currentUrl));
        }
      });
    }
  }
})();

// Cross-tab logout synchronization: if another tab logs out, redirect to login
window.addEventListener("storage", function(e) {
  if (e.key === "dazzle_admin_session" && !e.newValue) {
    const path = window.location.pathname.toLowerCase();
    if (path.includes("/admin") && !path.endsWith("login.html") && !path.endsWith("login")) {
      const idx = window.location.pathname.indexOf("/admin");
      const prefix = idx >= 0 ? window.location.pathname.slice(0, idx) : "";
      window.location.replace(prefix + "/admin/login.html");
    }
  }
});

// Expose globally
var AdminAuth = window.AdminAuth;
window.AdminAuth = AdminAuth;
