/* ========================================================
   DAZZLE BY DUA - Admin CMS Application Logic
   Centralized Control Center for Store Operations
   ======================================================== */

window.API_BASE_URL = window.API_BASE_URL || "https://dazzle-backend-69un.onrender.com";
var API_BASE_URL = window.API_BASE_URL;

// Global Admin State
window.AdminApp = window.AdminApp || {

  // Exposed on window below for inline event handlers
  currentView: "dashboard",
  currentProductGallery: [],
  currentColorVariants: [],
  currentComboGallery: [],
  editingProductId: null,
  _savingProduct: false,
  _activeUploads: 0,
  editingReviewId: null,
  editingCouponId: null,
  editingComboId: null,
  viewingOrderId: null,
  productFilter: "all",
  productSearch: "",
  orderFilter: "all",
  orderSearch: "",
  reviewFilter: "all",
  maintenanceMode: false,
  maintenanceTemplate: "default",
  savedCustomMaintenanceMessage: null,
  _customMaintDirty: false,
  _pendingMaintenanceState: null,
  _togglingMaintenance: false,
  DEFAULT_MAINTENANCE_TEMPLATE: {
    heading: "We\u2019re polishing things up!",
    description: "We\u2019re currently making a few improvements to bring you a better shopping experience.",
    additionalMessage: "Our website will be back shortly. Thank you for your patience and understanding.",
    closingText: "With love, Team Dazzle by Dua."
  },

  init() {
    this.setupNavigation();
    this.handleRouting();
    this.setupEventListeners();
    const cachedSets = DazzleStore.getSettings() || {};
    this._applyMaintenancePayload(cachedSets);
    this.renderCurrentView();
    this.updateSidebarBadges();
    this.refreshMaintenanceStatus({ silent: true });

    // Live sync with Render MongoDB backend
    if (window.DazzleStore && typeof window.DazzleStore.syncFromBackend === "function") {
      window.DazzleStore.syncFromBackend().then(() => {
        this._applyMaintenancePayload(DazzleStore.getSettings() || {});
        this.renderCurrentView();
        this.updateSidebarBadges();
      });
    }

    // Poll for new orders every 30 seconds so admin dashboard stays live
    this._startOrderPolling();
  },

  _esc(val) {
    if (window.DazzleUtils && typeof window.DazzleUtils.escapeHtml === "function") {
      return window.DazzleUtils.escapeHtml(val);
    }
    if (val === null || val === undefined) return "";
    return String(val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/`/g, "&#96;");
  },

  _safeUrl(url, fallback = "product_flower_necklace.jpg") {
    if (window.DazzleUtils && typeof window.DazzleUtils.sanitizeUrl === "function") {
      return window.DazzleUtils.sanitizeUrl(url, fallback);
    }
    if (url === null || url === undefined) return fallback;
    const raw = String(url).trim();
    if (!raw) return fallback;
    const compact = raw.replace(/[\u0000-\u0020]+/g, "");
    if (/^(?:javascript|vbscript|data|file):/i.test(compact) || raw.startsWith("//")) {
      return fallback;
    }
    return raw;
  },

  _setStatusHtml(el, iconClass, msg) {
    if (!el) return;
    el.textContent = "";
    const ic = document.createElement("i");
    ic.className = iconClass;
    el.appendChild(ic);
    el.appendChild(document.createTextNode(" " + (msg == null ? "" : String(msg))));
  },

  _startOrderPolling() {
    if (this._orderPollInterval) clearInterval(this._orderPollInterval);
    this._orderPollInterval = setInterval(async () => {
      try {
        if (typeof AdminAuth !== "undefined" && !AdminAuth.isAuthenticated()) return;
        const res = await fetch(window.DazzleStore.API_BASE_URL + '/api/orders', {
          credentials: "include",
          headers: { 'Content-Type': 'application/json', 'X-Auth-Mode': 'cookie' }
        });
        if (!res.ok) return;
        const orders = await res.json();
        if (Array.isArray(orders)) {
          const current = window.DazzleStore.getOrders();
          const currentIds = new Set(current.map(o => o.id));
          const hasNew = orders.some(o => !currentIds.has(o.id));
          window.DazzleStore._set(window.DazzleStore.KEYS.ORDERS, orders);
          // Only re-render if there are new orders or current view is orders
          if (hasNew || window.location.hash === '#orders') {
            this.renderCurrentView();
            this.updateSidebarBadges();
            if (hasNew) {
              const badge = document.getElementById('orders-sidebar-badge');
              if (badge) {
                badge.style.animation = 'none';
                badge.offsetHeight; // reflow
                badge.style.animation = 'pulse 0.6s ease 3';
              }
            }
          }
        }
      } catch (e) {
        // silently ignore polling errors
      }
    }, 30000); // every 30 seconds
  },

  // ---- Routing & Navigation ----
  setupNavigation() {
    window.addEventListener("hashchange", () => {
      this.handleRouting();
    });

    document.querySelectorAll(".sidebar-item").forEach(item => {
      item.addEventListener("click", () => {
        const view = item.dataset.view;
        if (view) {
          this.navigateTo(view);
        }
      });
    });

    // Mobile sidebar toggle, close button, backdrop & Escape key
    const toggleBtn = document.getElementById("sidebar-toggle");
    const closeBtn = document.getElementById("sidebar-close");
    const backdrop = document.getElementById("sidebar-backdrop");
    const sidebar = document.querySelector(".admin-sidebar");
    if (toggleBtn && sidebar) {
      toggleBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.toggleMobileSidebar();
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener("click", () => this.closeMobileSidebar());
    }
    if (backdrop) {
      backdrop.addEventListener("click", () => this.closeMobileSidebar());
    }
    if (sidebar) {
      document.addEventListener("click", (e) => {
        if (!sidebar.classList.contains("mobile-open")) return;
        const clickedToggle = toggleBtn && toggleBtn.contains(e.target);
        if (!sidebar.contains(e.target) && !clickedToggle) {
          this.closeMobileSidebar();
        }
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && sidebar.classList.contains("mobile-open")) {
          this.closeMobileSidebar();
        }
      });
    }
  },

  openMobileSidebar() {
    const sidebar = document.querySelector(".admin-sidebar");
    const backdrop = document.getElementById("sidebar-backdrop");
    const toggleBtn = document.getElementById("sidebar-toggle");
    if (sidebar) sidebar.classList.add("mobile-open");
    if (backdrop) backdrop.classList.add("open");
    if (document.body) document.body.classList.add("sidebar-open");
    if (toggleBtn) toggleBtn.setAttribute("aria-expanded", "true");
  },

  closeMobileSidebar() {
    const sidebar = document.querySelector(".admin-sidebar");
    const backdrop = document.getElementById("sidebar-backdrop");
    const toggleBtn = document.getElementById("sidebar-toggle");
    if (sidebar) sidebar.classList.remove("mobile-open");
    if (backdrop) backdrop.classList.remove("open");
    if (document.body) document.body.classList.remove("sidebar-open");
    if (toggleBtn) toggleBtn.setAttribute("aria-expanded", "false");
  },

  toggleMobileSidebar() {
    const sidebar = document.querySelector(".admin-sidebar");
    if (!sidebar) return;
    if (sidebar.classList.contains("mobile-open")) {
      this.closeMobileSidebar();
    } else {
      this.openMobileSidebar();
    }
  },

    navigateTo(view) {
    if (view) {
      try {
        if (window.location.hash !== "#" + view) {
          window.location.hash = view;
        }
      } catch (e) {}
      this.handleRouting(view);
    }
  },

  handleRouting(explicitView) {
    const rawHash = (window.location.hash || "#dashboard").replace("#", "");
    const hash = explicitView || rawHash;
    const validViews = ["dashboard", "products", "categories", "orders", "reviews", "offers", "homepage", "pages", "navigation", "media", "settings"];
    this.currentView = validViews.includes(hash) ? hash : "dashboard";

    // Update Sidebar Active state
    document.querySelectorAll(".sidebar-item").forEach(item => {
      item.classList.toggle("active", item.dataset.view === this.currentView);
    });

    // Update Views
    document.querySelectorAll(".admin-view").forEach(view => {
      view.classList.toggle("active", view.id === `view-${this.currentView}`);
    });

    // Update Topbar
    const titleMap = {
      dashboard: "Dashboard Overview",
      products: "Product Management",
      categories: "Categories Manager",
      orders: "Orders & Fulfillment",
      reviews: "Customer Reviews",
      offers: "Offers, Coupons & Combos",
      homepage: "Homepage Layout Manager",
      pages: "Pages & Static Content",
      navigation: "Navigation Menus",
      media: "Media Asset Gallery",
      settings: "Store & Brand Settings"
    };

    const topTitle = document.getElementById("topbar-page-title");
    const topCrumb = document.getElementById("topbar-breadcrumb");
    if (topTitle) topTitle.textContent = titleMap[this.currentView] || "Admin Panel";
    if (topCrumb) topCrumb.textContent = `Dazzle CMS / ${titleMap[this.currentView] || ""}`;

    this.renderCurrentView();
    this.updateSidebarBadges();

    // Close mobile sidebar on nav
    this.closeMobileSidebar();
  },

  renderCurrentView() {
    switch (this.currentView) {
      case "dashboard":
        this.renderDashboard();
        break;
      case "products":
        this.renderProducts();
        break;
      case "categories":
        this.renderCategories();
        break;
      case "orders":
        this.renderOrders();
        break;
      case "reviews":
        this.renderReviews();
        break;
      case "offers":
        this.renderOffers();
        break;
      case "homepage":
        this.renderHomepageManager();
        break;
      case "pages":
        this.renderPages();
        break;
      case "navigation":
        this.renderNavigation();
        break;
      case "media":
        this.renderMedia();
        break;
      case "settings":
        this.renderSettings();
        break;
    }
  },

  updateSidebarBadges() {
    const products = DazzleStore.getProducts();
    const orders = DazzleStore.getOrders();
    const reviews = DazzleStore.getReviews();
    const offers = DazzleStore.getOffers();
    const categories = DazzleStore.getCategories();

    const pendingOrders = orders.filter(o => (o.status || "").toLowerCase() === "processing" || (o.status || "").toLowerCase() === "packed").length;
    const pendingReviews = reviews.filter(r => r.approved === false).length;
    const activeCoupons = (offers.coupons || []).filter(c => c.active !== false).length;

    const prodBadge = document.getElementById("badge-products-count");
    const orderBadge = document.getElementById("badge-orders-count");
    const reviewBadge = document.getElementById("badge-reviews-count");
    const offerBadge = document.getElementById("badge-offers-count");
    const catBadge = document.getElementById("badge-categories-count");

    if (prodBadge) prodBadge.textContent = products.length;
    if (orderBadge) orderBadge.textContent = pendingOrders || orders.length;
    if (reviewBadge) reviewBadge.textContent = pendingReviews || reviews.length;
    if (offerBadge) offerBadge.textContent = activeCoupons;
    if (catBadge) catBadge.textContent = categories.length;
  },

  formatImgUrl(url, fallback = 'product_flower_necklace.jpg') {
    const cleanFb = this._safeUrl(fallback, 'product_flower_necklace.jpg');
    const fb = cleanFb.startsWith('http') || cleanFb.startsWith('../') || cleanFb.startsWith('/uploads/') ? cleanFb : `../${cleanFb}`;
    if (!url) return fb;
    const cleaned = this._safeUrl(url, "");
    if (!cleaned) return fb;
    if (cleaned.startsWith('http://') || cleaned.startsWith('https://') || cleaned.startsWith('/uploads/') || cleaned.startsWith('../')) {
      return cleaned;
    }
    return `../${cleaned.replace(/^\/+/, '')}`;
  },

  async uploadToCloudinary(file, folder = "dazzle_by_dua") {
    if (!file) throw new Error("No file selected.");

    // Validate image MIME type / extension (supports JPEG, PNG, WEBP, GIF, AVIF, and SVG converted server-side to WEBP)
    const lowerName = String(file.name || "").toLowerCase();
    const isSvgFile = file.type === "image/svg+xml" || (!file.type && lowerName.endsWith(".svg"));
    if (file.type && !file.type.startsWith("image/") && !isSvgFile) {
      throw new Error(`File "${file.name}" is not a supported image (${file.type}). Allowed formats: JPEG, PNG, WEBP, GIF, AVIF, SVG.`);
    }
    if (!file.type && lowerName && !/\.(?:jpe?g|png|webp|gif|avif|svg)$/i.test(lowerName)) {
      throw new Error(`File "${file.name}" is not a supported image format. Allowed formats: JPEG, PNG, WEBP, GIF, AVIF, SVG.`);
    }

    // Validate size (10 MB max)
    const MAX_SIZE = 10 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      throw new Error(`"${file.name}" exceeds the 10 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB). Please select a smaller image.`);
    }

    // Verify admin authentication session (HttpOnly cookie + CSRF)
    if (typeof AdminAuth !== 'undefined' && !AdminAuth.isAuthenticated()) {
      throw new Error("Admin session not found or expired. Please sign in to upload images.");
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", folder);

    const headers = { "X-Auth-Mode": "cookie" };
    if (typeof AdminAuth !== 'undefined' && AdminAuth.ensureCsrfToken) {
      const csrfTok = await AdminAuth.ensureCsrfToken();
      if (csrfTok) headers["X-CSRF-Token"] = csrfTok;
    }

    let res;
    try {
      res = await fetch(`${API_BASE_URL}/api/upload/image`, {
        method: "POST",
        headers: headers,
        credentials: "include",
        body: formData
      });
    } catch (netErr) {
      console.error("Network / CORS error during upload:", netErr);
      throw new Error(`Cannot reach backend at ${API_BASE_URL}. Verify network connection and server status.`);
    }

    if (!res.ok) {
      let detail = "";
      try {
        const errJson = await res.json();
        detail = errJson.detail || errJson.message || "";
      } catch (e) {
        detail = await res.text().catch(() => "");
      }

      if (res.status === 401) {
        throw new Error("Admin session has expired. Please sign in again.");
      } else if (res.status === 413) {
        throw new Error(`File is too large for the server (limit: 10 MB).`);
      } else if (res.status === 502 || res.status === 504) {
        throw new Error(detail || "Cloudinary gateway connection timed out. Please try again.");
      } else {
        throw new Error(detail || `Image upload failed (HTTP ${res.status}).`);
      }
    }

    return await res.json();
  },

  async handleImageUpload(e, inputId, previewId, statusId, folder = "dazzle_by_dua") {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const statusEl = document.getElementById(statusId);
    const previewEl = document.getElementById(previewId);
    const inputEl = document.getElementById(inputId);
    const previousInputVal = inputEl ? inputEl.value : "";
    const previousPreviewSrc = previewEl ? previewEl.src : "";

    const isSvg = (file.type === "image/svg+xml") || String(file.name || "").toLowerCase().endsWith(".svg");
    if (statusEl) {
      statusEl.className = "upload-status loading";
      this._setStatusHtml(
        statusEl,
        "fa fa-spinner fa-spin",
        isSvg
          ? `Validating & converting SVG "${file.name}" to WEBP...`
          : `Uploading "${file.name}" to Cloudinary...`
      );
    }

    // Instant local preview while uploading for raster images only (NEVER render raw SVG locally in browser)
    let objectUrl = null;
    if (!isSvg) {
      try {
        objectUrl = URL.createObjectURL(file);
        if (previewEl) previewEl.src = objectUrl;
      } catch (err) {}
    }

    this._activeUploads = (this._activeUploads || 0) + 1;
    try {
      const data = await this.uploadToCloudinary(file, folder);
      const uploadedUrl = data.secure_url || data.url;
      if (!uploadedUrl) {
        throw new Error("Upload succeeded but server did not return an image URL.");
      }
      if (inputEl) inputEl.value = uploadedUrl;
      if (previewEl) previewEl.src = this.formatImgUrl(uploadedUrl);

      // Keep product gallery and inherited primary colour variant synchronized
      if (inputId === "prod-img") {
        if (!Array.isArray(this.currentProductGallery)) this.currentProductGallery = [];
        const oldIdx = previousInputVal ? this.currentProductGallery.indexOf(previousInputVal) : -1;
        if (oldIdx >= 0) {
          this.currentProductGallery[oldIdx] = uploadedUrl;
        } else {
          if (this.currentProductGallery.length === 1 && this.currentProductGallery[0] === "product_flower_necklace.jpg") {
            this.currentProductGallery = [uploadedUrl];
          } else if (!this.currentProductGallery.includes(uploadedUrl)) {
            this.currentProductGallery.unshift(uploadedUrl);
          }
        }
        this.renderProductGallery();

        if (this.currentColorVariants && this.currentColorVariants[0] && this.currentColorVariants[0]._inheritedFromPrimary) {
          this.currentColorVariants[0].img = uploadedUrl;
          this.renderColorVariants();
        }
      }

      if (statusEl) {
        statusEl.className = "upload-status success";
        this._setStatusHtml(statusEl, "fa fa-check-circle", `Uploaded to Cloudinary (${data.format || 'img'}, ${((data.size || 0) / 1024).toFixed(1)} KB)`);
      }
      this.showToast(`✦ "${file.name}" uploaded to Cloudinary successfully!`);
    } catch (err) {
      console.error("Cloudinary upload error:", err);
      if (inputEl) inputEl.value = previousInputVal;
      if (previewEl && previousPreviewSrc) previewEl.src = previousPreviewSrc;
      if (statusEl) {
        statusEl.className = "upload-status error";
        this._setStatusHtml(statusEl, "fa fa-exclamation-circle", err.message || 'Upload failed');
      }
      this.showToast(err.message || "Failed to upload image to Cloudinary", "error");
    } finally {
      this._activeUploads = Math.max(0, (this._activeUploads || 1) - 1);
      if (objectUrl) {
        try { URL.revokeObjectURL(objectUrl); } catch (err) {}
      }
      e.target.value = "";
    }
  },

  removeImage(inputId, previewId, fallback = "product_flower_necklace.jpg") {
    const inputEl = document.getElementById(inputId);
    const previewEl = document.getElementById(previewId);
    const oldVal = inputEl ? inputEl.value : "";
    if (inputEl) inputEl.value = fallback;
    if (previewEl) previewEl.src = this.formatImgUrl(fallback);

    if (inputId === "prod-img") {
      const statusEl = document.getElementById("prod-upload-status");
      if (statusEl) {
        statusEl.className = "upload-status";
        statusEl.innerHTML = `<span class="status-hint"><i class="fa fa-info-circle"></i> Reset to default placeholder. Upload to replace.</span>`;
      }
      if (oldVal && oldVal !== fallback && Array.isArray(this.currentProductGallery)) {
        const idx = this.currentProductGallery.indexOf(oldVal);
        if (idx >= 0) {
          this.currentProductGallery.splice(idx, 1);
          this.renderProductGallery();
        }
      }
      if (this.currentColorVariants && this.currentColorVariants[0] && this.currentColorVariants[0]._inheritedFromPrimary && this.currentColorVariants[0].img === oldVal) {
        this.currentColorVariants[0].img = "";
        this.renderColorVariants();
      }
    }
    this.showToast("Image reset to default placeholder.");
  },

  renderProductGallery() {
    const listEl = document.getElementById("prod-gallery-list");
    if (!listEl) return;

    if (!this.currentProductGallery || !this.currentProductGallery.length) {
      listEl.innerHTML = `<span style="font-size:0.75rem;color:var(--text-muted);font-style:italic">No gallery photography added yet. Click below to add multiple images.</span>`;
      return;
    }

    listEl.innerHTML = this.currentProductGallery.map((imgUrl, idx) => `
      <div class="gallery-thumb-item" style="position:relative">
        <img src="${this._esc(this.formatImgUrl(imgUrl))}" alt="Gallery ${idx + 1}">
        <button type="button" class="gallery-thumb-remove" onclick="AdminApp.removeProductGalleryImage(${Number(idx)})" title="Remove this photo">&times;</button>
        <button type="button" style="position:absolute;bottom:2px;left:2px;background:rgba(26,26,26,0.85);color:var(--gold);border:none;border-radius:2px;font-size:0.65rem;padding:2px 4px;cursor:pointer" onclick="AdminApp.setAsPrimaryProductImage(${Number(idx)})" title="Make this the main product card photo">&#9733; Main</button>
      </div>
    `).join("");
  },

  async handleGalleryUpload(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const statusEl = document.getElementById("prod-gallery-status");
    if (statusEl) {
      statusEl.className = "upload-status loading";
      statusEl.innerHTML = `<i class="fa fa-spinner fa-spin"></i> Uploading ${files.length} secondary image(s) to Cloudinary...`;
    }

    let successCount = 0;
    const errors = [];
    if (!this.currentProductGallery) this.currentProductGallery = [];

    this._activeUploads = (this._activeUploads || 0) + 1;
    try {
      for (const file of files) {
        try {
          const data = await this.uploadToCloudinary(file, "dazzle_by_dua/products");
          const uploadedUrl = data.secure_url || data.url;
          if (!uploadedUrl) {
            throw new Error("Server did not return an image URL.");
          }
          this.currentProductGallery.push(uploadedUrl);
          successCount++;

          // Auto-update primary product image so uploaded gallery images reflect on main cards
          const prodImgInput = document.getElementById("prod-img");
          const prodImgPreview = document.getElementById("prod-img-preview");
          if (prodImgInput && (!prodImgInput.value || !prodImgInput.value.startsWith("http") || prodImgInput.value === "product_flower_necklace.jpg")) {
            prodImgInput.value = uploadedUrl;
            if (prodImgPreview) prodImgPreview.src = this.formatImgUrl(uploadedUrl);
            const primaryStatusEl = document.getElementById("prod-upload-status");
            if (primaryStatusEl) {
              primaryStatusEl.className = "upload-status success";
              primaryStatusEl.innerHTML = `<i class="fa fa-cloud"></i> Main display image updated`;
            }
          }

          this.renderProductGallery();
        } catch (err) {
          console.error("Gallery upload error:", err);
          errors.push(`${file.name}: ${err.message}`);
          this.showToast(`Upload failed (${file.name}): ${err.message}`, "error");
        }
      }
    } finally {
      this._activeUploads = Math.max(0, (this._activeUploads || 1) - 1);
    }

    if (statusEl) {
      if (successCount > 0 && errors.length === 0) {
        statusEl.className = "upload-status success";
        this._setStatusHtml(statusEl, "fa fa-check-circle", `Added ${successCount} secondary image(s) to gallery.`);
        this.showToast(`Added ${successCount} gallery image(s).`);
      } else if (successCount > 0 && errors.length > 0) {
        statusEl.className = "upload-status error";
        this._setStatusHtml(statusEl, "fa fa-exclamation-triangle", `Added ${successCount} photo(s), ${errors.length} failed.`);
        this.showToast(`Added ${successCount} photo(s), but ${errors.length} failed.`, "error");
      } else {
        statusEl.className = "upload-status error";
        this._setStatusHtml(statusEl, "fa fa-exclamation-circle", `Upload failed: ${errors[0] || 'Unknown error'}`);
      }
    }
    e.target.value = "";
  },

  setAsPrimaryProductImage(idx) {
    if (idx >= 0 && idx < this.currentProductGallery.length) {
      const selected = this.currentProductGallery[idx];
      if (idx > 0) {
        this.currentProductGallery.splice(idx, 1);
        this.currentProductGallery.unshift(selected);
        this.renderProductGallery();
      }
      const prodImgInput = document.getElementById("prod-img");
      const prodImgPreview = document.getElementById("prod-img-preview");
      if (prodImgInput) prodImgInput.value = selected;
      if (prodImgPreview) prodImgPreview.src = this.formatImgUrl(selected);

      const statusEl = document.getElementById("prod-upload-status");
      if (statusEl) {
        const isCloud = typeof selected === "string" && selected.startsWith("http");
        statusEl.className = "upload-status" + (isCloud ? " success" : "");
        statusEl.innerHTML = isCloud
          ? `<i class="fa fa-check-circle"></i> Main display image updated`
          : `<span class="status-hint"><i class="fa fa-info-circle"></i> Main display image updated</span>`;
      }

      if (this.currentColorVariants && this.currentColorVariants[0] && this.currentColorVariants[0]._inheritedFromPrimary) {
        this.currentColorVariants[0].img = selected;
        this.renderColorVariants();
      }
      this.showToast("Set as main display image for product cards!");
    }
  },

  removeProductGalleryImage(idx) {
    if (idx >= 0 && idx < this.currentProductGallery.length) {
      const removedUrl = this.currentProductGallery[idx];
      this.currentProductGallery.splice(idx, 1);
      this.renderProductGallery();

      const prodImgInput = document.getElementById("prod-img");
      const prodImgPreview = document.getElementById("prod-img-preview");
      if (prodImgInput && prodImgInput.value === removedUrl) {
        const nextImg = this.currentProductGallery[0] || "product_flower_necklace.jpg";
        prodImgInput.value = nextImg;
        if (prodImgPreview) prodImgPreview.src = this.formatImgUrl(nextImg);
        const statusEl = document.getElementById("prod-upload-status");
        if (statusEl) {
          const isCloud = typeof nextImg === "string" && nextImg.startsWith("http");
          statusEl.className = "upload-status" + (isCloud ? " success" : "");
          statusEl.innerHTML = isCloud
            ? `<i class="fa fa-cloud"></i> Hosted on Cloudinary`
            : `<span class="status-hint"><i class="fa fa-info-circle"></i> Upload to replace with Cloudinary image</span>`;
        }
      }
      this.showToast("Gallery image removed.");
    }
  },

  // ========================================================
  // Colour Variants Management (Image-Based)
  // ========================================================
  addColorVariant(initial = null) {
    if (!this.currentColorVariants) this.currentColorVariants = [];
    this.currentColorVariants.push(initial || {
      color: "",
      img: "",
      images: [],
      _autoFromLegacy: false
    });
    this.renderColorVariants();
  },

  removeColorVariant(idx) {
    if (this.currentColorVariants && idx >= 0 && idx < this.currentColorVariants.length) {
      this.currentColorVariants.splice(idx, 1);
      this.renderColorVariants();
      this.showToast("Colour variant removed.");
    }
  },

  updateColorVariantName(idx, val) {
    if (this.currentColorVariants && this.currentColorVariants[idx]) {
      this.currentColorVariants[idx].color = val;
    }
  },

  async handleColorVariantPrimaryUpload(e, idx) {
    const file = e.target.files && e.target.files[0];
    if (!file || !this.currentColorVariants || !this.currentColorVariants[idx]) return;

    const statusEl = document.getElementById("cv-status-" + idx);
    if (statusEl) {
      statusEl.className = "upload-status loading";
      this._setStatusHtml(statusEl, "fa fa-spinner fa-spin", `Uploading "${file.name}" to Cloudinary...`);
    }

    this._activeUploads = (this._activeUploads || 0) + 1;
    try {
      const data = await this.uploadToCloudinary(file, "dazzle_by_dua/products");
      const uploadedUrl = data.secure_url || data.url;
      if (!uploadedUrl) throw new Error("Server did not return an image URL.");
      this.currentColorVariants[idx].img = uploadedUrl;
      this.currentColorVariants[idx]._autoFromLegacy = false;
      this.currentColorVariants[idx]._inheritedFromPrimary = false;
      this.renderColorVariants();
      this.showToast('✦ "' + file.name + '" uploaded for colour variant!');

      // If main product image was placeholder, also adopt this photo
      const prodImgInput = document.getElementById("prod-img");
      const prodImgPreview = document.getElementById("prod-img-preview");
      if (prodImgInput && (!prodImgInput.value || prodImgInput.value === "product_flower_necklace.jpg" || !prodImgInput.value.startsWith("http"))) {
        prodImgInput.value = uploadedUrl;
        if (prodImgPreview) prodImgPreview.src = this.formatImgUrl(uploadedUrl);
      }
    } catch (err) {
      console.error("Color variant primary upload error:", err);
      if (statusEl) {
        statusEl.className = "upload-status error";
        this._setStatusHtml(statusEl, "fa fa-exclamation-circle", err.message || 'Upload failed');
      }
      this.showToast("Upload failed: " + (err.message || err), "error");
    } finally {
      this._activeUploads = Math.max(0, (this._activeUploads || 1) - 1);
      e.target.value = "";
    }
  },

  removeColorVariantPrimary(idx) {
    if (this.currentColorVariants && this.currentColorVariants[idx]) {
      this.currentColorVariants[idx].img = "";
      this.currentColorVariants[idx]._inheritedFromPrimary = false;
      this.renderColorVariants();
      this.showToast("Variant photo reset.");
    }
  },

  async handleColorVariantGalleryUpload(e, idx) {
    const files = Array.from(e.target.files || []);
    if (!files.length || !this.currentColorVariants || !this.currentColorVariants[idx]) return;

    if (!Array.isArray(this.currentColorVariants[idx].images)) {
      this.currentColorVariants[idx].images = [];
    }

    const statusEl = document.getElementById("cv-gallery-status-" + idx);
    if (statusEl) {
      statusEl.className = "upload-status loading";
      statusEl.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Uploading ' + files.length + ' angle photo(s)...';
    }

    let successCount = 0;
    const errors = [];
    this._activeUploads = (this._activeUploads || 0) + 1;
    try {
      for (const file of files) {
        try {
          const data = await this.uploadToCloudinary(file, "dazzle_by_dua/products");
          const uploadedUrl = data.secure_url || data.url;
          if (!uploadedUrl) throw new Error("Server did not return an image URL.");
          this.currentColorVariants[idx].images.push(uploadedUrl);
          this.currentColorVariants[idx]._autoFromLegacy = false;
          successCount++;
          this.renderColorVariants();
        } catch (err) {
          console.error("Variant gallery upload error:", err);
          errors.push(err.message || "Upload failed");
          this.showToast("Upload failed (" + file.name + "): " + err.message, "error");
        }
      }
    } finally {
      this._activeUploads = Math.max(0, (this._activeUploads || 1) - 1);
    }

    const updatedStatusEl = document.getElementById("cv-gallery-status-" + idx);
    if (updatedStatusEl) {
      if (successCount > 0 && errors.length === 0) {
        updatedStatusEl.className = "upload-status success";
        this._setStatusHtml(updatedStatusEl, "fa fa-check-circle", `Added ${successCount} angle photo(s).`);
      } else if (successCount > 0) {
        updatedStatusEl.className = "upload-status error";
        this._setStatusHtml(updatedStatusEl, "fa fa-exclamation-triangle", `Added ${successCount}, ${errors.length} failed.`);
      } else {
        updatedStatusEl.className = "upload-status error";
        this._setStatusHtml(updatedStatusEl, "fa fa-exclamation-circle", errors[0] || 'Upload failed');
      }
    }

    if (successCount > 0) {
      this.showToast("Added " + successCount + " angle photo(s) to colour variant.");
    }
    e.target.value = "";
  },

  removeColorVariantGalleryImage(vIdx, imgIdx) {
    if (this.currentColorVariants && this.currentColorVariants[vIdx] && this.currentColorVariants[vIdx].images) {
      this.currentColorVariants[vIdx].images.splice(imgIdx, 1);
      this.renderColorVariants();
      this.showToast("Angle photo removed.");
    }
  },

  renderColorVariants() {
    const listEl = document.getElementById("prod-color-variants-list");
    if (!listEl) return;

    if (!this.currentColorVariants || !this.currentColorVariants.length) {
      listEl.innerHTML = '<div style="font-size:0.8rem;color:var(--text-muted);font-style:italic;padding:0.9rem;background:#fff;border-radius:6px;border:1px dashed #d8cfc4;text-align:center">No colour versions added yet. If this product comes in different colours (e.g. Gold, Silver, Rose Gold), click <strong>"+ Add Colour Variant"</strong> above to upload photos for each colour.</div>';
      return;
    }

    listEl.innerHTML = this.currentColorVariants.map((cv, idx) => {
      const nIdx = Number(idx) || 0;
      const hasImg = cv.img && cv.img.trim().length > 0;
      const imgSrc = hasImg ? this._esc(this.formatImgUrl(cv.img)) : '';
      const gallery = Array.isArray(cv.images) ? cv.images : [];
      const safeColorAttr = this._esc(cv.color || '');

      return '<div class="color-variant-card" style="background:#fff;border:1px solid #E0D6C8;border-radius:8px;padding:0.95rem;box-shadow:0 1px 4px rgba(0,0,0,0.03);position:relative;">' +
        '<div class="color-variant-head">' +
          '<div class="color-variant-name-wrap">' +
            '<span style="font-size:0.75rem;font-weight:700;color:var(--gold);background:#FAF5ED;padding:3px 8px;border-radius:4px;border:1px solid #ECD9C2;">#' + (nIdx + 1) + '</span>' +
            '<input type="text" class="form-control js-cv-name-input" data-cv-idx="' + nIdx + '" style="font-size:0.85rem;font-weight:600;padding:0.4rem 0.65rem;" placeholder="e.g. 18K Champagne Gold, Rose Gold, Sterling Silver" value="' + safeColorAttr + '">' +
          '</div>' +
          '<button type="button" class="btn btn-outline btn-sm" style="color:#C62828;border-color:rgba(198,40,40,0.25);padding:0.35rem 0.65rem;" onclick="AdminApp.removeColorVariant(' + nIdx + ')" title="Remove this colour variant">' +
            '<i class="fa fa-trash"></i> Remove' +
          '</button>' +
        '</div>' +
        '<div class="color-variant-grid">' +
          '<div style="background:#FAF8F5;border:1px solid #ECE3D7;border-radius:6px;padding:0.7rem;min-width:0;">' +
            '<div style="font-size:0.75rem;font-weight:600;color:var(--text-dark);margin-bottom:0.4rem;display:flex;align-items:center;gap:0.3rem;">' +
              '<i class="fa fa-camera" style="color:var(--gold);font-size:0.7rem;"></i> Primary Photo for this Colour <span style="color:#C62828">*</span>' +
            '</div>' +
            '<div class="color-variant-media-row">' +
              '<div style="width:64px;height:64px;border-radius:6px;border:1px solid #D5C7B4;background:#fff;overflow:hidden;display:flex;align-items:center;justify-content:center;flex-shrink:0;">' +
                (hasImg ? '<img src="' + imgSrc + '" style="width:100%;height:100%;object-fit:cover" alt="Variant ' + (nIdx + 1) + '">' : '<span style="font-size:0.65rem;color:var(--text-muted);text-align:center;padding:2px;">No photo</span>') +
              '</div>' +
              '<div style="flex:1;min-width:0;">' +
                '<input type="file" id="cv-file-input-' + nIdx + '" accept="image/*,.svg" style="display:none" onchange="AdminApp.handleColorVariantPrimaryUpload(event, ' + nIdx + ')">' +
                '<div style="display:flex;gap:0.35rem;flex-wrap:wrap;">' +
                  '<button type="button" class="btn btn-gold btn-sm" style="font-size:0.72rem;padding:0.35rem 0.65rem;" onclick="document.getElementById(\'cv-file-input-' + nIdx + '\').click()">' +
                    '<i class="fa fa-cloud-upload-alt"></i> ' + (hasImg ? 'Change Photo' : 'Upload Photo') +
                  '</button>' +
                  (hasImg ? '<button type="button" class="btn btn-outline btn-sm" style="font-size:0.72rem;padding:0.35rem 0.5rem;" onclick="AdminApp.removeColorVariantPrimary(' + nIdx + ')" title="Reset photo"><i class="fa fa-times"></i></button>' : '') +
                '</div>' +
                '<div id="cv-status-' + nIdx + '" class="upload-status" style="margin-top:0.3rem;font-size:0.7rem;">' +
                  (hasImg ? '<span style="color:#2E7D32"><i class="fa fa-check"></i> Uploaded</span>' : '<span style="color:var(--text-muted)">JPG, PNG, WEBP</span>') +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div style="background:#FAF8F5;border:1px solid #ECE3D7;border-radius:6px;padding:0.7rem;min-width:0;">' +
            '<div style="font-size:0.75rem;font-weight:600;color:var(--text-dark);margin-bottom:0.4rem;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.25rem;">' +
              '<span><i class="fa fa-images" style="color:var(--gold);font-size:0.7rem;"></i> Additional Angles for this Colour</span>' +
              '<span style="font-size:0.68rem;color:var(--text-muted);font-weight:normal">(Optional)</span>' +
            '</div>' +
            '<div style="display:flex;gap:0.4rem;flex-wrap:wrap;min-height:36px;align-items:center;margin-bottom:0.4rem;">' +
              (gallery.length ? gallery.map((gUrl, gIdx) =>
                '<div style="position:relative;width:48px;height:48px;border-radius:4px;overflow:hidden;border:1px solid #D5C7B4;flex-shrink:0;">' +
                  '<img src="' + this._esc(this.formatImgUrl(gUrl)) + '" style="width:100%;height:100%;object-fit:cover" alt="Angle ' + (Number(gIdx) + 1) + '">' +
                  '<button type="button" onclick="AdminApp.removeColorVariantGalleryImage(' + nIdx + ', ' + (Number(gIdx) || 0) + ')" title="Remove angle" style="position:absolute;top:0;right:0;background:rgba(198,40,40,0.9);color:#fff;border:none;width:20px;height:20px;font-size:12px;line-height:20px;text-align:center;cursor:pointer;padding:0;">&times;</button>' +
                '</div>'
              ).join('') : '<span style="font-size:0.7rem;color:var(--text-muted);font-style:italic">No additional angles uploaded</span>') +
            '</div>' +
            '<div>' +
              '<input type="file" id="cv-gallery-file-input-' + nIdx + '" accept="image/*,.svg" multiple style="display:none" onchange="AdminApp.handleColorVariantGalleryUpload(event, ' + nIdx + ')">' +
              '<button type="button" class="btn btn-outline btn-sm" style="font-size:0.72rem;padding:0.3rem 0.6rem;background:#fff;" onclick="document.getElementById(\'cv-gallery-file-input-' + nIdx + '\').click()">' +
                '<i class="fa fa-plus-circle" style="color:var(--gold)"></i> Add Angle Photos' +
              '</button>' +
              '<div id="cv-gallery-status-' + nIdx + '" class="upload-status" style="margin-top:0.25rem;font-size:0.7rem;"></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');
    listEl.querySelectorAll(".js-cv-name-input").forEach(inp => {
      inp.addEventListener("input", () => this.updateColorVariantName(parseInt(inp.dataset.cvIdx, 10) || 0, inp.value));
    });
  },

  renderComboGallery() {
    const listEl = document.getElementById("combo-gallery-list");
    if (!listEl) return;

    if (!this.currentComboGallery || !this.currentComboGallery.length) {
      listEl.innerHTML = `<span style="font-size:0.75rem;color:var(--text-muted);font-style:italic">No combo images added yet. Click below to upload.</span>`;
      return;
    }

    listEl.innerHTML = this.currentComboGallery.map((imgUrl, idx) => `
      <div class="gallery-thumb-item">
        <img src="${this._esc(this.formatImgUrl(imgUrl))}" alt="Combo ${Number(idx) + 1}">
        <button type="button" class="gallery-thumb-remove" onclick="AdminApp.removeComboGalleryImage(${Number(idx) || 0})" title="Remove image">&times;</button>
      </div>
    `).join("");
  },

  async handleComboGalleryUpload(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const statusEl = document.getElementById("combo-gallery-status");
    if (statusEl) {
      statusEl.className = "upload-status loading";
      statusEl.innerHTML = `<i class="fa fa-spinner fa-spin"></i> Uploading ${files.length} image(s) to Cloudinary...`;
    }

    let successCount = 0;
    for (const file of files) {
      try {
        const data = await this.uploadToCloudinary(file, "dazzle_by_dua/combos");
        this.currentComboGallery.push(data.secure_url);
        successCount++;
        this.renderComboGallery();
      } catch (err) {
        console.error("Combo upload error:", err);
        this.showToast(`Failed to upload ${file.name}: ${err.message}`, "error");
      }
    }

    if (statusEl) {
      statusEl.className = "upload-status success";
      statusEl.innerHTML = `<i class="fa fa-check-circle"></i> Added ${successCount} image(s).`;
    }
    this.showToast(`✦ Added ${successCount} combo image(s).`);
    e.target.value = "";
  },

  removeComboGalleryImage(idx) {
    if (idx >= 0 && idx < this.currentComboGallery.length) {
      this.currentComboGallery.splice(idx, 1);
      this.renderComboGallery();
      this.showToast("Combo image removed.");
    }
  },

  showToast(msg, type = "success") {
    let container = document.querySelector(".admin-toast-container");
    if (!container) {
      container = document.createElement("div");
      container.className = "admin-toast-container";
      document.body.appendChild(container);
    }
    const toast = document.createElement("div");
    toast.className = "admin-toast";
    const isError = type === "error";
    if (isError) {
      toast.style.borderColor = "#E53935";
      toast.style.background = "#FFF5F5";
    }
    const icon = isError ? "fa-exclamation-triangle" : "fa-gem";
    const iconColor = isError ? "#E53935" : "var(--gold)";
    toast.textContent = "";
    const ic = document.createElement("i");
    ic.className = `fa ${icon}`;
    ic.style.color = iconColor;
    const span = document.createElement("span");
    span.textContent = msg == null ? "" : String(msg);
    toast.appendChild(ic);
    toast.appendChild(document.createTextNode(" "));
    toast.appendChild(span);
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(30px)";
      toast.style.transition = "all 0.3s ease";
      setTimeout(() => toast.remove(), 300);
    }, 3800);
  },

  // ========================================================
  // 1. DASHBOARD VIEW
  // ========================================================
  renderDashboard() {
    const products = DazzleStore.getProducts();
    const orders = DazzleStore.getOrders();
    const reviews = DazzleStore.getReviews();
    const offers = DazzleStore.getOffers();

    // Metrics Calculations
    const totalRevenue = orders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const inStockCount = products.filter(p => p.inStock).length;
    const outOfStockCount = products.length - inStockCount;
    const pendingOrders = orders.filter(o => ["processing", "packed"].includes((o.status || "").toLowerCase())).length;
    const avgRating = reviews.length ? (reviews.reduce((s, r) => s + (Number(r.rating) || 5), 0) / reviews.length).toFixed(1) : "5.0";

    // Update Stats Widgets
    const revEl = document.getElementById("dash-revenue");
    const ordersEl = document.getElementById("dash-orders");
    const prodEl = document.getElementById("dash-products");
    const ratingEl = document.getElementById("dash-rating");

    if (revEl) revEl.textContent = `₹${totalRevenue.toLocaleString()}`;
    if (ordersEl) ordersEl.textContent = `${orders.length} Orders (${pendingOrders} Pending)`;
    if (prodEl) prodEl.textContent = `${products.length} Items (${outOfStockCount} Out of Stock)`;
    if (ratingEl) ratingEl.textContent = `${avgRating} ★ (${reviews.length} Reviews)`;
    this.syncMaintenanceUI();

    // Recent Orders Table
    const recentOrdersTable = document.getElementById("dash-recent-orders");
    if (recentOrdersTable) {
      if (orders.length === 0) {
        recentOrdersTable.innerHTML = `<tr><td colspan="6" class="text-center table-empty-cell" style="padding:2rem;color:var(--text-muted)">No orders yet.</td></tr>`;
      } else {
        recentOrdersTable.innerHTML = orders.slice(0, 5).map(o => `
          <tr>
            <td data-label="Order" class="cell-primary"><strong>#${this._esc(o.id)}</strong></td>
            <td data-label="Customer" class="cell-stack">
              <div style="font-weight:600">${this._esc(o.customer || 'Customer')}</div>
              <div style="font-size:0.72rem;color:var(--text-muted);word-break:break-word">${this._esc(o.email || '')}</div>
            </td>
            <td data-label="Date">${this._esc(o.date || '')}</td>
            <td data-label="Total"><strong>₹${Number(o.total || 0).toLocaleString()}</strong></td>
            <td data-label="Status"><span class="badge-status ${this.getOrderStatusClass(o.status)}">${this._esc(o.status)}</span></td>
            <td data-label="Action" class="cell-actions">
              <button type="button" class="btn btn-outline btn-sm js-open-order" data-order-id="${this._esc(o.id)}">View</button>
            </td>
          </tr>
        `).join("");
        recentOrdersTable.querySelectorAll(".js-open-order").forEach(btn => {
          btn.addEventListener("click", () => this.openOrderDrawer(btn.dataset.orderId));
        });
      }
    }

    // Low Stock Alert Table
    const lowStockTable = document.getElementById("dash-low-stock");
    if (lowStockTable) {
      const oos = products.filter(p => !p.inStock);
      if (oos.length === 0) {
        lowStockTable.innerHTML = `<tr><td colspan="4" class="text-center table-empty-cell" style="padding:1.5rem;color:#2E7D32"><i class="fa fa-check-circle"></i> All products are currently in stock!</td></tr>`;
      } else {
        lowStockTable.innerHTML = oos.map(p => {
          const safeId = parseInt(p.id, 10) || 0;
          return `
          <tr>
            <td data-label="Product" class="cell-primary">
              <div class="prod-thumb-row">
                <img src="${this._esc(this.formatImgUrl(p.img))}" class="prod-thumb" alt="${this._esc(p.name)}">
                <div style="min-width:0">
                  <div class="prod-title">${this._esc(p.name)}</div>
                  <div class="prod-meta">${this._esc(p.sku || '')}</div>
                </div>
              </div>
            </td>
            <td data-label="Price"><strong>₹${Number(p.price).toLocaleString()}</strong></td>
            <td data-label="Status"><span class="badge-status status-outofstock">Out of Stock</span></td>
            <td data-label="Action" class="cell-actions">
              <button type="button" class="btn btn-gold btn-sm" onclick="AdminApp.toggleProductStock(${safeId})">Restock</button>
            </td>
          </tr>
        `;
        }).join("");
      }
    }

    // Recent Reviews Widget
    const recentReviewsContainer = document.getElementById("dash-recent-reviews");
    if (recentReviewsContainer) {
      recentReviewsContainer.innerHTML = reviews.slice(0, 3).map(r => {
        const rawInitial = (r.name && String(r.name).trim()[0]) ? String(r.name).trim()[0].toUpperCase() : 'D';
        return `
        <div style="padding:0.85rem 0;border-bottom:1px solid var(--border-color);display:flex;gap:0.75rem;align-items:flex-start">
          <div style="width:34px;height:34px;border-radius:50%;background:var(--gold-light);color:var(--gold-hover);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:0.85rem;flex-shrink:0">
            ${this._esc(rawInitial)}
          </div>
          <div style="flex:1;min-width:0">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap">
              <strong style="font-size:0.85rem">${this._esc(r.name || 'Customer')}</strong>
              <span style="color:var(--gold);font-size:0.8rem">${renderStars(r.rating || 5)}</span>
            </div>
            <div style="font-size:0.74rem;color:var(--text-muted);margin:2px 0;word-break:break-word">${this._esc(r.product || 'General')} &bull; ${this._esc(r.date || '')}</div>
            <p style="font-size:0.8rem;color:#444;margin-top:4px;word-break:break-word">&ldquo;${this._esc(r.text || '')}&rdquo;</p>
          </div>
        </div>
      `;
      }).join("");
    }
  },

  getOrderStatusClass(status) {
    const s = (status || "").toLowerCase();
    if (s === "delivered") return "status-delivered";
    if (s === "shipped" || s === "out for delivery") return "status-shipped";
    if (s === "processing" || s === "packed") return "status-processing";
    if (s === "cancelled") return "status-cancelled";
    return "status-processing";
  },

  // ========================================================
  // 2. PRODUCTS MANAGEMENT
  // ========================================================
  renderProducts() {
    let prods = DazzleStore.getProducts();

    // Apply Filter
    if (this.productFilter === "instock") {
      prods = prods.filter(p => p.inStock);
    } else if (this.productFilter === "outofstock") {
      prods = prods.filter(p => !p.inStock);
    } else if (["necklaces", "earrings", "bracelets", "rings"].includes(this.productFilter)) {
      prods = prods.filter(p => (p.category || "").toLowerCase() === this.productFilter);
    }

    // Apply Search
    if (this.productSearch.trim()) {
      const q = this.productSearch.toLowerCase().trim();
      prods = prods.filter(p =>
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q))
      );
    }

    const tbody = document.getElementById("products-table-body");
    const countEl = document.getElementById("products-count-label");
    if (countEl) countEl.textContent = `Showing ${prods.length} products`;

    if (!tbody) return;

    if (prods.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center table-empty-cell" style="padding:3rem;color:var(--text-muted)">No matching products found.</td></tr>`;
      return;
    }

    tbody.innerHTML = prods.map(p => {
      const safeId = parseInt(p.id, 10) || 0;
      const badgesHTML = (Array.isArray(p.badges) ? p.badges : []).map(b => {
        const slug = String(b || '').replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase();
        return `<span class="badge badge-${this._esc(slug)}" style="font-size:0.68rem;padding:0.15rem 0.4rem;border-radius:3px">${this._esc(b)}</span>`;
      }).join(" ");
      const stockBadge = p.inStock
        ? `<span class="badge-status status-instock">&#10003; In Stock</span>`
        : `<span class="badge-status status-outofstock">&#10007; Out of Stock</span>`;
      const safeName = this._esc(p.name || '');

      return `
        <tr data-product-id="${safeId}">
          <td data-label="Product" class="cell-primary">
            <div class="prod-thumb-row">
              <img src="${this._esc(this.formatImgUrl(p.img))}" class="prod-thumb" alt="${safeName}" onerror="this.src='../product_flower_necklace.jpg'">
              <div style="min-width:0">
                <div class="prod-title">${safeName}</div>
                <div class="prod-meta">SKU: ${this._esc(p.sku || ('DBD-' + safeId))}</div>
              </div>
            </div>
          </td>
          <td data-label="Category"><span style="text-transform:capitalize;font-weight:500">${this._esc(p.category || 'General')}</span></td>
          <td data-label="Price">
            <div>
              <div><strong>₹${Number(p.price || 0).toLocaleString()}</strong></div>
              ${p.oldPrice ? `<div style="font-size:0.72rem;color:var(--text-muted);text-decoration:line-through">₹${Number(p.oldPrice).toLocaleString()}</div>` : ''}
            </div>
          </td>
          <td data-label="Stock">${stockBadge}</td>
          <td data-label="Badges">${badgesHTML || '<span style="color:var(--text-light)">&mdash;</span>'}</td>
          <td data-label="Rating"><span style="color:var(--gold)">★</span> ${Number(p.rating || 5)} <span style="color:var(--text-muted);font-size:0.72rem">(${Number(p.reviews || 0)})</span></td>
          <td data-label="Actions" class="cell-actions">
            <div class="table-action-row">
              <button type="button" class="btn btn-outline btn-sm" onclick="AdminApp.openEditProductModal(${safeId})" title="Edit Product"><i class="fa fa-pen"></i></button>
              <button type="button" class="btn btn-outline btn-sm" onclick="AdminApp.toggleProductStock(${safeId})" title="${p.inStock ? 'Mark Out of Stock' : 'Mark In Stock'}">
                <i class="fa ${p.inStock ? 'fa-toggle-on' : 'fa-toggle-off'}" style="color:${p.inStock ? 'var(--gold)' : '#999'}"></i>
              </button>
              <a href="../product-details.html?id=${safeId}" target="_blank" class="btn btn-outline btn-sm" title="View in Store"><i class="fa fa-external-link-alt"></i></a>
              <button type="button" class="btn btn-danger btn-sm" onclick="AdminApp.deleteProductPrompt(${safeId})" title="Delete Product"><i class="fa fa-trash"></i></button>
            </div>
          </td>
        </tr>
      `;
    }).join("");
  },

  setProductFilter(filter, el) {
    this.productFilter = filter;
    document.querySelectorAll("#product-filter-pills .filter-pill").forEach(p => p.classList.remove("active"));
    if (el) el.classList.add("active");
    this.renderProducts();
  },

  handleProductSearch(val) {
    this.productSearch = val;
    this.renderProducts();
  },

  async toggleProductStock(id) {
    const p = DazzleStore.getProductById(id);
    if (!p) return;
    const newStock = !p.inStock;
    try {
      await DazzleStore.toggleStock(id, newStock);
      this.showToast(`✦ "${p.name}" marked as ${newStock ? 'In Stock' : 'Out of Stock'} in MongoDB`);
      this.renderProducts();
      this.renderDashboard();
      this.updateSidebarBadges();
    } catch (err) {
      console.error("Toggle stock error:", err);
      this.showToast(`Failed to update stock: ${err.message || err}`, "error");
    }
  },

  _populateProductCategoryOptions(selectedValue = "necklaces") {
    const select = document.getElementById("prod-category");
    if (!select) return;
    const cats = (window.DazzleStore && typeof DazzleStore.getCategories === "function") ? DazzleStore.getCategories() : [];
    const defaultOpts = [
      { id: "necklaces", name: "Necklaces" },
      { id: "earrings", name: "Earrings" },
      { id: "bracelets", name: "Bracelets" },
      { id: "rings", name: "Rings" }
    ];
    const list = (Array.isArray(cats) && cats.length) ? cats : defaultOpts;
    const normalizedSelected = (selectedValue || "necklaces").toLowerCase();

    select.innerHTML = list.map(c => {
      const cid = String(c.id || c.name || "").toLowerCase();
      return `<option value="${this._esc(cid)}">${this._esc(c.name || cid)}</option>`;
    }).join("");

    if (normalizedSelected && !Array.from(select.options).some(opt => opt.value === normalizedSelected)) {
      const extra = document.createElement("option");
      extra.value = normalizedSelected;
      extra.textContent = normalizedSelected.charAt(0).toUpperCase() + normalizedSelected.slice(1);
      select.appendChild(extra);
    }
    select.value = normalizedSelected || (select.options[0] ? select.options[0].value : "necklaces");
  },

  openAddProductModal() {
    this.editingProductId = null;
    this._savingProduct = false;
    this._activeUploads = 0;
    document.getElementById("modal-product-title").textContent = "Add New Product";
    document.getElementById("prod-form").reset();
    document.getElementById("prod-stock-check").checked = true;
    this._populateProductCategoryOptions("necklaces");

    const fileInput = document.getElementById("prod-file-input");
    const galleryInput = document.getElementById("prod-gallery-file-input");
    if (fileInput) fileInput.value = "";
    if (galleryInput) galleryInput.value = "";

    // Default image preview
    const preview = document.getElementById("prod-img-preview");
    if (preview) preview.src = this.formatImgUrl("product_flower_necklace.jpg");
    document.getElementById("prod-img").value = "product_flower_necklace.jpg";

    // Initialize gallery list
    this.currentProductGallery = [];
    this.renderProductGallery();
    this.currentColorVariants = [];
    this.renderColorVariants();

    const statusEl = document.getElementById("prod-upload-status");
    if (statusEl) {
      statusEl.className = "upload-status";
      statusEl.innerHTML = `<span class="status-hint"><i class="fa fa-info-circle"></i> Ready to upload to Cloudinary</span>`;
    }
    const galleryStatusEl = document.getElementById("prod-gallery-status");
    if (galleryStatusEl) {
      galleryStatusEl.className = "upload-status";
      galleryStatusEl.innerHTML = "";
    }

    const submitBtn = document.getElementById("prod-submit-btn") || document.querySelector('#prod-form button[type="submit"]');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = "Save Product &rarr;";
    }

    document.getElementById("modal-product").classList.add("open");
  },

  openEditProductModal(id) {
    const p = DazzleStore.getProductById(id);
    if (!p) {
      this.showToast("Could not find product to edit.", "error");
      return;
    }
    this.editingProductId = p.id;
    this._savingProduct = false;
    this._activeUploads = 0;

    const fileInput = document.getElementById("prod-file-input");
    const galleryInput = document.getElementById("prod-gallery-file-input");
    if (fileInput) fileInput.value = "";
    if (galleryInput) galleryInput.value = "";

    document.getElementById("modal-product-title").textContent = `Edit Product: ${p.name}`;
    document.getElementById("prod-name").value = p.name || "";
    document.getElementById("prod-price").value = (p.price !== undefined && p.price !== null) ? p.price : "";
    document.getElementById("prod-old-price").value = (p.oldPrice !== undefined && p.oldPrice !== null && Number(p.oldPrice) > 0) ? p.oldPrice : "";
    this._populateProductCategoryOptions((p.category || "necklaces").toLowerCase());
    document.getElementById("prod-sku").value = p.sku || `DBD-${p.id}`;
    document.getElementById("prod-stock-check").checked = !!p.inStock;
    document.getElementById("prod-img").value = p.img || "product_flower_necklace.jpg";

    // Badges
    const badges = p.badges || [];
    document.getElementById("badge-bestseller").checked = badges.includes("bestseller");
    document.getElementById("badge-new").checked = badges.includes("new");
    document.getElementById("badge-sale").checked = badges.includes("sale");
    document.getElementById("badge-offer").checked = badges.includes("offer");

    // Details
    document.getElementById("prod-material").value = p.material || "";
    document.getElementById("prod-dimensions").value = p.dimensions || "";
    document.getElementById("prod-variants").value = (p.variants || []).join(", ");
    if (p.colorVariants && Array.isArray(p.colorVariants) && p.colorVariants.length > 0) {
      this.currentColorVariants = JSON.parse(JSON.stringify(p.colorVariants)).map(cv => ({
        ...cv,
        _autoFromLegacy: false,
        _inheritedFromPrimary: false
      }));
    } else if (p.variants && Array.isArray(p.variants) && p.variants.length > 0) {
      this.currentColorVariants = p.variants.map((v, idx) => ({
        color: v,
        img: idx === 0 ? (p.img || '') : '',
        images: [],
        _autoFromLegacy: true,
        _inheritedFromPrimary: idx === 0
      }));
    } else {
      this.currentColorVariants = [];
    }
    this.renderColorVariants();
    document.getElementById("prod-desc").value = p.description || "";

    const preview = document.getElementById("prod-img-preview");
    if (preview) preview.src = this.formatImgUrl(p.img || 'product_flower_necklace.jpg');

    // Populate gallery list
    this.currentProductGallery = Array.isArray(p.images) && p.images.length ? [...p.images] : (p.img ? [p.img] : []);
    this.renderProductGallery();

    const statusEl = document.getElementById("prod-upload-status");
    if (statusEl) {
      const isCloudinary = (p.img || '').startsWith('http');
      statusEl.className = "upload-status" + (isCloudinary ? " success" : "");
      statusEl.innerHTML = isCloudinary ? `<i class="fa fa-cloud"></i> Hosted on Cloudinary` : `<span class="status-hint"><i class="fa fa-info-circle"></i> Upload to replace with Cloudinary image</span>`;
    }
    const galleryStatusEl = document.getElementById("prod-gallery-status");
    if (galleryStatusEl) {
      galleryStatusEl.className = "upload-status";
      galleryStatusEl.innerHTML = "";
    }

    const submitBtn = document.getElementById("prod-submit-btn") || document.querySelector('#prod-form button[type="submit"]');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = "Save Changes &rarr;";
    }

    document.getElementById("modal-product").classList.add("open");
  },

  async saveProductForm(e) {
    if (e) e.preventDefault();
    if (this._savingProduct) return;

    if (this._activeUploads > 0) {
      this.showToast("Please wait for image upload(s) to finish before saving.", "error");
      return;
    }

    const formEl = (e && e.target) ? e.target : document.getElementById("prod-form");
    const submitBtn = document.getElementById("prod-submit-btn") ||
      (formEl ? formEl.querySelector('button[type="submit"]') : null) ||
      document.querySelector('#modal-product .btn-gold');
    const originalBtnHtml = submitBtn ? submitBtn.innerHTML : "Save Product &rarr;";

    this._savingProduct = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Saving to MongoDB...';
    }

    try {
      const name = document.getElementById("prod-name").value.trim();
      if (!name) {
        document.getElementById("prod-name").focus();
        throw new Error("Product name is required.");
      }

      const priceRaw = String(document.getElementById("prod-price").value ?? "").trim();
      const price = parseFloat(priceRaw);
      if (priceRaw === "" || isNaN(price) || price < 0) {
        document.getElementById("prod-price").focus();
        throw new Error("Please enter a valid sale price.");
      }

      const oldPriceRaw = String(document.getElementById("prod-old-price").value ?? "").trim();
      const oldPrice = oldPriceRaw === "" ? null : parseFloat(oldPriceRaw);
      if (oldPrice !== null && (isNaN(oldPrice) || oldPrice < 0)) {
        document.getElementById("prod-old-price").focus();
        throw new Error("Please enter a valid original price.");
      }

      const category = (document.getElementById("prod-category").value || "necklaces").trim();
      const sku = document.getElementById("prod-sku").value.trim() || `DBD-${Date.now().toString().slice(-4)}`;
      const inStock = document.getElementById("prod-stock-check").checked;
      const img = document.getElementById("prod-img").value.trim() || "product_flower_necklace.jpg";

      const badges = [];
      if (document.getElementById("badge-bestseller").checked) badges.push("bestseller");
      if (document.getElementById("badge-new").checked) badges.push("new");
      if (document.getElementById("badge-sale").checked) badges.push("sale");
      if (document.getElementById("badge-offer").checked) badges.push("offer");

      const material = document.getElementById("prod-material").value.trim();
      const dimensions = document.getElementById("prod-dimensions").value.trim();
      const variantsRaw = document.getElementById("prod-variants").value.trim();
      const desc = document.getElementById("prod-desc").value.trim();

      // Ensure main display image is resolved BEFORE colorVariants uses it
      let finalImg = img;
      const isDefault = !finalImg || finalImg === "product_flower_necklace.jpg" || !finalImg.startsWith("http");
      if (isDefault && this.currentProductGallery && this.currentProductGallery.length) {
        const firstCloud = this.currentProductGallery.find(im => typeof im === "string" && im.startsWith("http"));
        if (firstCloud) finalImg = firstCloud;
        else if (this.currentProductGallery[0]) finalImg = this.currentProductGallery[0];
      }

      const rawVariants = Array.isArray(this.currentColorVariants) ? this.currentColorVariants : [];
      const hasCustomVariantMedia = rawVariants.some(cv =>
        !cv._autoFromLegacy ||
        (!cv._inheritedFromPrimary && (cv.img || "").trim().length > 0) ||
        (Array.isArray(cv.images) && cv.images.filter(Boolean).length > 0)
      );

      const cleanedColorVariants = rawVariants
        .map(cv => ({
          color: (cv.color || "").trim(),
          img: (cv.img || "").trim() || finalImg,
          images: Array.isArray(cv.images) ? cv.images.filter(Boolean) : []
        }))
        .filter(cv => cv.color || cv.img);

      const colorVariants = hasCustomVariantMedia ? cleanedColorVariants : [];
      const variants = cleanedColorVariants.length > 0
        ? cleanedColorVariants.map(cv => cv.color || "Standard")
        : (variantsRaw ? variantsRaw.split(",").map(v => v.trim()).filter(Boolean) : ["18K Champagne Gold"]);

      const finalImages = (this.currentProductGallery && this.currentProductGallery.length)
        ? [...this.currentProductGallery]
        : [finalImg];

      const productPayload = {
        name,
        price,
        oldPrice,
        category,
        sku,
        inStock,
        img: finalImg,
        badges,
        material,
        dimensions,
        variants,
        colorVariants,
        description: desc,
        images: finalImages
      };

      if (this.editingProductId !== null && this.editingProductId !== undefined) {
        await DazzleStore.updateProduct(this.editingProductId, productPayload);
        this.showToast(`✦ Product "${name}" updated successfully in MongoDB!`);
      } else {
        await DazzleStore.addProduct(productPayload);
        this.showToast(`✦ New product "${name}" added to collection and saved to MongoDB!`);
      }
      this.editingProductId = null;
      this.closeModal("modal-product");
      this.renderProducts();
      this.renderDashboard();
      this.updateSidebarBadges();
    } catch (err) {
      console.error("Save product error:", err);
      this.showToast(`Error saving product: ${err.message || err}`, "error");
    } finally {
      this._savingProduct = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHtml;
      }
    }
  },

  async deleteProductPrompt(id) {
    const p = DazzleStore.getProductById(id);
    if (!p) return;
    if (confirm(`Are you sure you want to delete "${p.name}"? This action removes it from MongoDB.`)) {
      try {
        await DazzleStore.deleteProduct(id);
        this.showToast(`✦ Product "${p.name}" deleted from MongoDB.`);
        this.renderProducts();
        this.renderDashboard();
        this.updateSidebarBadges();
      } catch (err) {
        console.error("Delete product error:", err);
        this.showToast(`Failed to delete product: ${err.message || err}`, "error");
      }
    }
  },

  // ========================================================
  // 3. CATEGORIES MANAGEMENT
  // ========================================================
  renderCategories() {
    const cats = DazzleStore.getCategories();
    const grid = document.getElementById("categories-grid");
    if (!grid) return;

    grid.innerHTML = cats.map(c => {
      const safeId = this._esc(c.id || '');
      const safeName = this._esc(c.name || '');
      return `
      <div class="card" style="display:flex;flex-direction:column;justify-content:space-between">
        <div>
          <div style="width:100%;height:140px;border-radius:var(--radius-sm);overflow:hidden;background:#F0EAE1;margin-bottom:1rem">
            <img src="${this._esc(this.formatImgUrl(c.img))}" style="width:100%;height:140px;object-fit:cover" alt="${safeName}">
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.4rem">
            <h3 style="font-family:'Playfair Display',serif;font-size:1.15rem;font-weight:700">${safeName}</h3>
            <span class="sidebar-badge">${Number(c.count || 0)} Products</span>
          </div>
          <p style="font-size:0.78rem;color:var(--text-muted);margin-bottom:0.75rem">${this._esc(c.desc || 'Curated luxury collection')}</p>
          <div style="font-size:0.72rem;color:var(--text-light);font-family:monospace">Slug: ${safeId}</div>
        </div>
        <div style="display:flex;gap:0.5rem;margin-top:1.25rem;border-top:1px solid var(--border-color);padding-top:0.85rem">
          <button type="button" class="btn btn-outline btn-sm js-cat-edit" data-cat-id="${safeId}" style="flex:1"><i class="fa fa-pen"></i> Edit</button>
          <a href="../shop.html?category=${encodeURIComponent(c.id || '')}" target="_blank" class="btn btn-outline btn-sm" title="View on Shop"><i class="fa fa-external-link-alt"></i></a>
          <button type="button" class="btn btn-danger btn-sm js-cat-del" data-cat-id="${safeId}" title="Delete"><i class="fa fa-trash"></i></button>
        </div>
      </div>
    `;
    }).join("");
    grid.querySelectorAll(".js-cat-edit").forEach(b => b.addEventListener("click", () => this.openEditCategoryModal(b.dataset.catId)));
    grid.querySelectorAll(".js-cat-del").forEach(b => b.addEventListener("click", () => this.deleteCategoryPrompt(b.dataset.catId)));
  },

  openAddCategoryModal() {
    this.editingCategoryId = null;
    document.getElementById("modal-cat-title").textContent = "Add Category";
    document.getElementById("cat-form").reset();
    document.getElementById("cat-id").readOnly = false;
    document.getElementById("modal-category").classList.add("open");
  },

  openEditCategoryModal(id) {
    const cats = DazzleStore.getCategories();
    const c = cats.find(x => x.id === id);
    if (!c) return;
    this.editingCategoryId = id;
    document.getElementById("modal-cat-title").textContent = `Edit Category: ${c.name}`;
    document.getElementById("cat-name").value = c.name;
    document.getElementById("cat-id").value = c.id;
    document.getElementById("cat-id").readOnly = true;
    document.getElementById("cat-count").value = c.count || 0;
    document.getElementById("cat-img").value = c.img || "product_flower_necklace.jpg";
    document.getElementById("cat-desc").value = c.desc || "";
    document.getElementById("modal-category").classList.add("open");
  },

  async saveCategoryForm(e) {
    e.preventDefault();
    const id = document.getElementById("cat-id").value.trim().toLowerCase().replace(/[^a-z0-9]/g, "-");
    const name = document.getElementById("cat-name").value.trim();
    const count = parseInt(document.getElementById("cat-count").value, 10) || 0;
    const img = document.getElementById("cat-img").value.trim() || "product_flower_necklace.jpg";
    const desc = document.getElementById("cat-desc").value.trim();

    try {
      if (this.editingCategoryId) {
        await DazzleStore.updateCategory(this.editingCategoryId, { name, count, img, desc });
        this.showToast(`✦ Category "${name}" updated in MongoDB.`);
      } else {
        await DazzleStore.addCategory({ id, name, count, img, desc });
        this.showToast(`✦ Category "${name}" added to MongoDB.`);
      }
      this.closeModal("modal-category");
      this.renderCategories();
      this.updateSidebarBadges();
    } catch (err) {
      console.error("Save category error:", err);
      this.showToast(`Failed to save category: ${err.message || err}`, "error");
    }
  },

  async deleteCategoryPrompt(id) {
    if (confirm(`Are you sure you want to delete category "${id}"?`)) {
      try {
        await DazzleStore.deleteCategory(id);
        this.showToast(`✦ Category "${id}" removed from MongoDB.`);
        this.renderCategories();
        this.updateSidebarBadges();
      } catch (err) {
        console.error("Delete category error:", err);
        this.showToast(`Failed to delete category: ${err.message || err}`, "error");
      }
    }
  },

  // ========================================================
  // 4. ORDERS & FULFILLMENT
  // ========================================================
  renderOrders() {
    let orders = DazzleStore.getOrders();

    // Filter
    if (this.orderFilter !== "all") {
      orders = orders.filter(o => (o.status || "").toLowerCase() === this.orderFilter);
    }

    // Search
    if (this.orderSearch.trim()) {
      const q = this.orderSearch.toLowerCase().trim();
      orders = orders.filter(o =>
        (o.id && o.id.toLowerCase().includes(q)) ||
        (o.customer && o.customer.toLowerCase().includes(q)) ||
        (o.email && o.email.toLowerCase().includes(q)) ||
        (o.phone && o.phone.toLowerCase().includes(q))
      );
    }

    const tbody = document.getElementById("orders-table-body");
    const countEl = document.getElementById("orders-count-label");
    if (countEl) countEl.textContent = `Showing ${orders.length} orders`;

    if (!tbody) return;

    if (orders.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center table-empty-cell" style="padding:3rem;color:var(--text-muted)">No orders matching criteria.</td></tr>`;
      return;
    }

    tbody.innerHTML = orders.map(o => {
      const itemsCount = (o.items || []).reduce((s, it) => s + (it.qty || 1), 0);
      const safeOrderId = this._esc(o.id || '');
      const payStat = String(o.paymentStatus || 'Pending');
      const payStatLower = payStat.toLowerCase();
      return `
        <tr>
          <td data-label="Order ID" class="cell-primary"><strong>#${safeOrderId}</strong></td>
          <td data-label="Customer" class="cell-stack">
            <div style="font-weight:600">${this._esc(o.customer || 'Customer')}</div>
            <div style="font-size:0.72rem;color:var(--text-muted);word-break:break-word">${this._esc(o.email || '')} &bull; ${this._esc(o.phone || '')}</div>
          </td>
          <td data-label="Date">${this._esc(o.date || 'Recent')}</td>
          <td data-label="Items">${itemsCount} item${itemsCount > 1 ? 's' : ''}</td>
          <td data-label="Total" class="cell-stack">
            <strong>₹${Number(o.total || 0).toLocaleString()}</strong>
            <div style="display:flex;align-items:center;gap:4px;margin-top:3px;flex-wrap:wrap">
              <span class="badge" style="font-size:0.68rem;padding:2px 6px;border-radius:4px;font-weight:700;background:${payStatLower === 'paid' ? '#e6f4ea' : (payStatLower === 'failed' ? '#fde8e8' : '#fef7e0')};color:${payStatLower === 'paid' ? '#137333' : (payStatLower === 'failed' ? '#9b1c1c' : '#b06000')}">
                ${this._esc(payStat.toUpperCase())}
              </span>
              <span style="font-size:0.7rem;color:var(--text-muted)">${this._esc(o.paymentMethod || 'Online')}</span>
            </div>
            ${o.razorpay_payment_id ? `<div style="font-size:0.68rem;color:var(--text-muted);font-family:monospace;margin-top:2px;word-break:break-all" title="Razorpay Payment ID">Ref: ${this._esc(o.razorpay_payment_id)}</div>` : (o.razorpay_order_id ? `<div style="font-size:0.68rem;color:var(--text-muted);font-family:monospace;margin-top:2px;word-break:break-all" title="Razorpay Order ID">RZP: ${this._esc(o.razorpay_order_id)}</div>` : '')}
          </td>
          <td data-label="Status">
            <select class="form-select js-order-status-select" data-order-id="${safeOrderId}">
              <option value="Processing" ${o.status === 'Processing' ? 'selected' : ''}>Processing</option>
              <option value="Packed" ${o.status === 'Packed' ? 'selected' : ''}>Packed</option>
              <option value="Shipped" ${o.status === 'Shipped' ? 'selected' : ''}>Shipped</option>
              <option value="Out for Delivery" ${o.status === 'Out for Delivery' ? 'selected' : ''}>Out for Delivery</option>
              <option value="Delivered" ${o.status === 'Delivered' ? 'selected' : ''}>Delivered</option>
              <option value="Cancelled" ${o.status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
            </select>
          </td>
          <td data-label="Actions" class="cell-actions">
            <button type="button" class="btn btn-outline btn-sm js-open-order" data-order-id="${safeOrderId}"><i class="fa fa-eye"></i> Details</button>
          </td>
        </tr>
      `;
    }).join("");
    tbody.querySelectorAll(".js-order-status-select").forEach(sel => {
      sel.addEventListener("change", () => this.changeOrderStatus(sel.dataset.orderId, sel.value));
    });
    tbody.querySelectorAll(".js-open-order").forEach(btn => {
      btn.addEventListener("click", () => this.openOrderDrawer(btn.dataset.orderId));
    });
  },

  setOrderFilter(filter, el) {
    this.orderFilter = filter;
    document.querySelectorAll("#order-filter-pills .filter-pill").forEach(p => p.classList.remove("active"));
    if (el) el.classList.add("active");
    this.renderOrders();
  },

  handleOrderSearch(val) {
    this.orderSearch = val;
    this.renderOrders();
  },

  async changeOrderStatus(id, newStatus) {
    try {
      const updated = await DazzleStore.updateOrderStatus(id, newStatus);
      if (updated) {
        this.showToast(`✦ Order #${id} status updated to ${newStatus} in MongoDB`);
        this.renderOrders();
        this.renderDashboard();
        this.updateSidebarBadges();
        if (this.viewingOrderId === id) {
          this.openOrderDrawer(id);
        }
      }
    } catch (err) {
      console.error("Update order status error:", err);
      this.showToast(`Failed to update order status: ${err.message || err}`, "error");
    }
  },

  openOrderDrawer(id) {
    const orders = DazzleStore.getOrders();
    const o = orders.find(x => x.id === id);
    if (!o) return;
    this.viewingOrderId = id;

    document.getElementById("drawer-order-id").textContent = `#${o.id}`;
    document.getElementById("drawer-order-date").textContent = `Placed on ${o.date || 'Recent'}`;
    document.getElementById("drawer-customer-name").textContent = o.customer || "Customer";
    let addrText = o.address || "Mumbai, India";
    if (o.landmark && !addrText.toLowerCase().includes(o.landmark.toLowerCase())) {
      addrText += ` (Landmark: ${o.landmark})`;
    }
    document.getElementById("drawer-shipping-address").textContent = addrText;
    const payStatus = o.paymentStatus || 'Pending';
    const payMethod = o.paymentMethod || 'Online';
    const payMethodEl = document.getElementById("drawer-payment-method");
    if (payMethodEl) {
      payMethodEl.innerHTML = `
        ${this._esc(payMethod)}
        <span class="badge" style="margin-left:6px;font-size:0.68rem;padding:2px 6px;border-radius:4px;font-weight:700;background:${payStatus.toLowerCase() === 'paid' ? '#e6f4ea' : (payStatus.toLowerCase() === 'failed' ? '#fde8e8' : '#fef7e0')};color:${payStatus.toLowerCase() === 'paid' ? '#137333' : (payStatus.toLowerCase() === 'failed' ? '#9b1c1c' : '#b06000')}">
          ${this._esc(payStatus.toUpperCase())}
        </span>
        ${o.razorpay_payment_id ? `<div style="font-size:0.72rem;color:var(--text-muted);font-family:monospace;margin-top:4px"><strong>Razorpay Payment ID:</strong> ${this._esc(o.razorpay_payment_id)}</div>` : ''}
        ${o.razorpay_order_id ? `<div style="font-size:0.72rem;color:var(--text-muted);font-family:monospace"><strong>Razorpay Order ID:</strong> ${this._esc(o.razorpay_order_id)}</div>` : ''}
        ${o.paid_at ? `<div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px"><strong>Paid At:</strong> ${this._esc(new Date(o.paid_at).toLocaleString())}</div>` : ''}
      `;
    }

    // Status Timeline
    const steps = ["Processing", "Packed", "Shipped", "Delivered"];
    const curIdx = steps.findIndex(s => s.toLowerCase() === (o.status || "").toLowerCase());
    const timelineEl = document.getElementById("drawer-timeline");
    if (timelineEl) {
      timelineEl.innerHTML = steps.map((st, i) => {
        let cls = "";
        if (i < curIdx || (curIdx === 3 && i <= 3)) cls = "done";
        else if (i === curIdx) cls = "active";
        return `
          <div class="timeline-step ${cls}">
            <div class="timeline-dot">${i < curIdx ? '✓' : (i + 1)}</div>
            <div class="timeline-label">${st}</div>
          </div>
        `;
      }).join("");
    }

    // Items List
    const itemsList = document.getElementById("drawer-items-list");
    if (itemsList) {
      itemsList.innerHTML = (o.items || []).map(it => {
        const isCombo = Boolean(it.isCombo || (Array.isArray(it.comboItems) && it.comboItems.length) || String(it.category || "").toLowerCase() === "combos");
        const comboList = Array.isArray(it.comboItems) ? it.comboItems : [];
        return `
        <div style="display:flex;align-items:flex-start;gap:0.75rem;padding:0.75rem 0;border-bottom:1px solid var(--border-color)">
          <img src="${this._esc(this.formatImgUrl(it.img || 'product_flower_necklace.jpg'))}" style="width:42px;height:42px;border-radius:4px;object-fit:cover;flex-shrink:0" alt="${this._esc(it.name || '')}">
          <div style="flex:1;min-width:0">
            <div style="font-weight:600;font-size:0.85rem;display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap">
              <span>${this._esc(it.name || '')}</span>
              ${isCombo ? '<span class="sidebar-badge" style="font-size:0.62rem;padding:1px 6px">COMBO</span>' : ''}
            </div>
            <div style="font-size:0.72rem;color:var(--text-muted)">Qty: ${Number(it.qty || 1)} ${it.variant ? '&bull; ' + this._esc(it.variant) : ''}</div>
            ${comboList.length ? `<div style="font-size:0.7rem;color:var(--text-muted);margin-top:2px">Includes: ${comboList.map(ci => this._esc(ci)).join(' · ')}</div>` : ''}
          </div>
          <div style="font-weight:700;font-size:0.85rem;white-space:nowrap">₹${Number((it.price || 0) * (it.qty || 1)).toLocaleString()}</div>
        </div>
      `;
      }).join("");
    }

    document.getElementById("drawer-subtotal").textContent = `₹${Number(o.total || 0).toLocaleString()}`;
    document.getElementById("drawer-total").textContent = `₹${Number(o.total || 0).toLocaleString()}`;

    // Status button action triggers
    const statusBtns = document.getElementById("drawer-status-actions");
    if (statusBtns) {
      const statuses = ["Processing", "Packed", "Shipped", "Delivered"];
      statusBtns.innerHTML = statuses.map(st => `
        <button type="button" class="btn ${(o.status || '').toLowerCase() === st.toLowerCase() ? 'btn-gold' : 'btn-outline'} btn-sm js-drawer-status-btn" data-order-id="${this._esc(o.id)}" data-status="${st}">${st}</button>
      `).join(" ");
      statusBtns.querySelectorAll(".js-drawer-status-btn").forEach(btn => {
        btn.addEventListener("click", () => this.changeOrderStatus(btn.dataset.orderId, btn.dataset.status));
      });
    }

    document.getElementById("drawer-order").classList.add("open");
  },

  closeOrderDrawer() {
    document.getElementById("drawer-order").classList.remove("open");
  },

  // ========================================================
  // 5. REVIEWS MANAGEMENT
  // ========================================================
  renderReviews() {
    let reviews = DazzleStore.getReviews();

    if (this.reviewFilter === "approved") {
      reviews = reviews.filter(r => r.approved !== false);
    } else if (this.reviewFilter === "pending") {
      reviews = reviews.filter(r => r.approved === false);
    }

    const tbody = document.getElementById("reviews-table-body");
    if (!tbody) return;

    if (reviews.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center table-empty-cell" style="padding:3rem;color:var(--text-muted)">No reviews found.</td></tr>`;
      return;
    }

    tbody.innerHTML = reviews.map(r => {
      const safeRevId = parseInt(r.id, 10) || 0;
      return `
      <tr>
        <td data-label="Customer" class="cell-primary">
          <div>
            <div style="font-weight:600">${this._esc(r.name || 'Customer')}</div>
            <div style="font-size:0.72rem;color:var(--text-muted)">${this._esc(r.date || '')}</div>
          </div>
        </td>
        <td data-label="Product"><strong>${this._esc(r.product || 'General')}</strong></td>
        <td data-label="Rating"><span style="color:var(--gold)">${renderStars(r.rating || 5)}</span> (${Number(r.rating || 5)})</td>
        <td data-label="Review" class="cell-review-text"><p style="font-size:0.8rem;color:#444">&ldquo;${this._esc(r.text || '')}&rdquo;</p></td>
        <td data-label="Verified">
          ${r.verified ? '<span style="color:#2E7D32;font-size:0.75rem;font-weight:600">&#10003; Verified</span>' : '<span style="color:var(--text-muted);font-size:0.75rem">Unverified</span>'}
        </td>
        <td data-label="Status">
          <span class="badge-status ${r.approved !== false ? 'status-approved' : 'status-pending'}">
            ${r.approved !== false ? 'Approved' : 'Pending'}
          </span>
        </td>
        <td data-label="Actions" class="cell-actions">
          <div class="table-action-row">
            <button type="button" class="btn btn-outline btn-sm" onclick="AdminApp.toggleReviewApproval(${safeRevId})" title="${r.approved !== false ? 'Hide Review' : 'Approve Review'}">
              <i class="fa ${r.approved !== false ? 'fa-eye-slash' : 'fa-check'}"></i>
            </button>
            <button type="button" class="btn btn-outline btn-sm" onclick="AdminApp.openEditReviewModal(${safeRevId})" title="Edit Review"><i class="fa fa-pen"></i></button>
            <button type="button" class="btn btn-danger btn-sm" onclick="AdminApp.deleteReviewPrompt(${safeRevId})" title="Delete Review"><i class="fa fa-trash"></i></button>
          </div>
        </td>
      </tr>
    `;
    }).join("");
  },

  setReviewFilter(filter, el) {
    this.reviewFilter = filter;
    document.querySelectorAll("#review-filter-pills .filter-pill").forEach(p => p.classList.remove("active"));
    if (el) el.classList.add("active");
    this.renderReviews();
  },

  async toggleReviewApproval(id) {
    const reviews = DazzleStore.getReviews();
    const r = reviews.find(x => x.id === parseInt(id, 10));
    if (!r) return;
    const newStatus = r.approved === false ? true : false;
    await DazzleStore.updateReview(id, { approved: newStatus });
    this.showToast(`✦ Review from "${r.name}" marked as ${newStatus ? 'Approved' : 'Hidden'} in MongoDB`);
    this.renderReviews();
    this.updateSidebarBadges();
  },

  openAddReviewModal() {
    this.editingReviewId = null;
    document.getElementById("modal-review-title").textContent = "Add Customer Review";
    document.getElementById("review-form").reset();
    document.getElementById("rev-verified").checked = true;
    document.getElementById("rev-approved").checked = true;

    // Populate products select
    const prodSelect = document.getElementById("rev-product");
    if (prodSelect) {
      const prods = DazzleStore.getProducts();
      prodSelect.innerHTML = `<option value="General">General Store Review</option>` +
        prods.map(p => `<option value="${this._esc(p.name)}">${this._esc(p.name)}</option>`).join("");
    }

    document.getElementById("modal-review").classList.add("open");
  },

  openEditReviewModal(id) {
    const reviews = DazzleStore.getReviews();
    const r = reviews.find(x => x.id === parseInt(id, 10));
    if (!r) return;
    this.editingReviewId = id;

    document.getElementById("modal-review-title").textContent = `Edit Review: ${r.name}`;
    document.getElementById("rev-name").value = r.name || "";
    document.getElementById("rev-rating").value = r.rating || 5;
    document.getElementById("rev-text").value = r.text || "";
    document.getElementById("rev-verified").checked = !!r.verified;
    document.getElementById("rev-approved").checked = r.approved !== false;

    const prodSelect = document.getElementById("rev-product");
    if (prodSelect) {
      const prods = DazzleStore.getProducts();
      prodSelect.innerHTML = `<option value="General">General Store Review</option>` +
        prods.map(p => `<option value="${this._esc(p.name)}" ${p.name === r.product ? 'selected' : ''}>${this._esc(p.name)}</option>`).join("");
    }

    document.getElementById("modal-review").classList.add("open");
  },

  async saveReviewForm(e) {
    e.preventDefault();
    const name = document.getElementById("rev-name").value.trim();
    const product = document.getElementById("rev-product").value;
    const rating = parseInt(document.getElementById("rev-rating").value, 10) || 5;
    const text = document.getElementById("rev-text").value.trim();
    const verified = document.getElementById("rev-verified").checked;
    const approved = document.getElementById("rev-approved").checked;

    try {
      if (this.editingReviewId) {
        await DazzleStore.updateReview(this.editingReviewId, { name, product, rating, text, verified, approved });
        this.showToast(`✦ Review from "${name}" updated.`);
      } else {
        await DazzleStore.addReview({ name, product, rating, text, verified, approved });
        this.showToast(`✦ Review from "${name}" added.`);
      }
      this.closeModal("modal-review");
      this.renderReviews();
      this.renderDashboard();
      this.updateSidebarBadges();
    } catch (err) {
      console.error("Save review error:", err);
      this.showToast(`Failed to save review: ${err.message || err}`, "error");
    }
  },

  async deleteReviewPrompt(id) {
    if (confirm("Are you sure you want to delete this customer review?")) {
      try {
        await DazzleStore.deleteReview(id);
        this.showToast("✦ Review removed.");
        this.renderReviews();
        this.updateSidebarBadges();
      } catch (err) {
        console.error("Delete review error:", err);
        this.showToast(`Failed to delete review: ${err.message || err}`, "error");
      }
    }
  },

  // ========================================================
  // 6. OFFERS, COUPONS & COMBOS
  // ========================================================
  renderOffers() {
    const offers = DazzleStore.getOffers();

    // Coupons Table
    const couponTbody = document.getElementById("coupons-table-body");
    if (couponTbody) {
      const couponsList = offers.coupons || [];
      if (couponsList.length === 0) {
        couponTbody.innerHTML = `<tr><td colspan="7" class="text-center table-empty-cell" style="padding:2rem;color:var(--text-muted)">No coupons found.</td></tr>`;
      } else {
        couponTbody.innerHTML = couponsList.map(c => {
          const safeCid = this._esc(c.id || '');
          const discountTxt = c.type === 'free_shipping'
            ? 'Free Express Shipping'
            : (c.type === 'free_delivery' ? 'Free Delivery' : this._esc(c.discount ?? 0) + '% OFF');
          return `
          <tr>
            <td data-label="Code" class="cell-primary"><strong style="color:var(--gold);letter-spacing:0.04em">${this._esc(c.code || '')}</strong></td>
            <td data-label="Title">${this._esc(c.title || c.code || '')}</td>
            <td data-label="Discount">${discountTxt}</td>
            <td data-label="Min. Order">₹${Number(c.minOrder || 0).toLocaleString()}</td>
            <td data-label="Expiry">${this._esc(c.expiry || 'No Expiry')}</td>
            <td data-label="Status">
              <span class="badge-status ${c.active !== false ? 'status-approved' : 'status-outofstock'}">
                ${c.active !== false ? 'Active' : 'Inactive'}
              </span>
            </td>
            <td data-label="Actions" class="cell-actions">
              <div class="table-action-row">
                <button type="button" class="btn btn-outline btn-sm js-cp-edit" data-coupon-id="${safeCid}"><i class="fa fa-pen"></i></button>
                <button type="button" class="btn btn-danger btn-sm js-cp-del" data-coupon-id="${safeCid}"><i class="fa fa-trash"></i></button>
              </div>
            </td>
          </tr>
        `;
        }).join("");
        couponTbody.querySelectorAll(".js-cp-edit").forEach(b => b.addEventListener("click", () => this.openEditCouponModal(b.dataset.couponId)));
        couponTbody.querySelectorAll(".js-cp-del").forEach(b => b.addEventListener("click", () => this.deleteCouponPrompt(b.dataset.couponId)));
      }
    }

    // Combos Grid
    const combosGrid = document.getElementById("combos-admin-grid");
    if (combosGrid) {
      combosGrid.innerHTML = (offers.combos || []).map(cb => {
        const safeComboId = this._esc(cb.id || '');
        const encodedComboId = encodeURIComponent(cb.id || '');
        const inStock = cb.inStock !== false;
        const normalized = (typeof DazzleStore.normalizeComboAsProduct === "function")
          ? DazzleStore.normalizeComboAsProduct(cb)
          : null;
        const componentImgs = (normalized && Array.isArray(normalized.components))
          ? normalized.components.map(c => c.img).filter(Boolean)
          : [];
        const primaryImg = (componentImgs[0]) || (Array.isArray(cb.images) && cb.images[0]) || cb.img || "product_flower_necklace.jpg";
        const imgsArr = componentImgs.length
          ? componentImgs
          : ((Array.isArray(cb.images) && cb.images.length) ? cb.images : [primaryImg]);
        return `
        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between">
          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.5rem">
              <h3 style="font-family:'Playfair Display',serif;font-size:1.15rem;font-weight:700;margin:0">${this._esc(cb.name || '')}</h3>
              <span class="sidebar-badge">${this._esc(cb.discount || 'Special')}</span>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.75rem;font-size:0.72rem;color:var(--text-muted)">
              <span>ID: <code>${safeComboId}</code>${cb.sku ? ` &bull; SKU: <code>${this._esc(cb.sku)}</code>` : ''}</span>
              <span class="badge" style="font-size:0.68rem;padding:2px 8px;border-radius:12px;background:${inStock ? '#E8F5E9' : '#FDE8E8'};color:${inStock ? '#2E7D32' : '#9B1C1C'}">
                ${inStock ? 'In Stock' : 'Out of Stock'}
              </span>
            </div>
            <div style="display:flex;gap:0.4rem;margin-bottom:0.85rem;flex-wrap:wrap">
              ${imgsArr.map(img => `<img src="${this._esc(this.formatImgUrl(img))}" style="width:48px;height:48px;border-radius:4px;object-fit:cover;border:1px solid var(--border-color)" alt="item">`).join("")}
            </div>
            ${cb.description ? `<p style="font-size:0.76rem;color:var(--text-muted);margin-bottom:0.65rem;line-height:1.4">${this._esc(cb.description)}</p>` : ''}
            <ul style="font-size:0.78rem;color:var(--text-muted);padding-left:1.2rem;margin-bottom:0.9rem">
              ${(cb.items || []).map(it => `<li>${this._esc(it)}</li>`).join("")}
            </ul>
            <div style="display:flex;align-items:baseline;gap:0.5rem">
              <span style="font-size:1.1rem;font-weight:700">₹${Number(cb.price || 0).toLocaleString()}</span>
              ${Number(cb.oldPrice || 0) > Number(cb.price || 0) ? `<span style="font-size:0.8rem;color:var(--text-muted);text-decoration:line-through">₹${Number(cb.oldPrice || 0).toLocaleString()}</span>` : ''}
            </div>
          </div>
          <div style="display:flex;gap:0.45rem;margin-top:1.1rem;border-top:1px solid var(--border-color);padding-top:0.85rem;flex-wrap:wrap">
            <button type="button" class="btn btn-outline btn-sm js-combo-edit" data-combo-id="${safeComboId}" style="flex:1"><i class="fa fa-pen"></i> Edit</button>
            <button type="button" class="btn btn-outline btn-sm js-combo-stock" data-combo-id="${safeComboId}" data-instock="${inStock ? '1' : '0'}" title="${inStock ? 'Mark Out of Stock' : 'Mark In Stock'}">${inStock ? 'Mark OOS' : 'Restock'}</button>
            <a href="../product-details.html?id=${encodedComboId}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" title="View in Store"><i class="fa fa-external-link-alt"></i></a>
            <button type="button" class="btn btn-danger btn-sm js-combo-del" data-combo-id="${safeComboId}"><i class="fa fa-trash"></i></button>
          </div>
        </div>
      `;
      }).join("");
      combosGrid.querySelectorAll(".js-combo-edit").forEach(b => b.addEventListener("click", () => this.openEditComboModal(b.dataset.comboId)));
      combosGrid.querySelectorAll(".js-combo-stock").forEach(b => b.addEventListener("click", () => this.toggleComboStockPrompt(b.dataset.comboId, b.dataset.instock !== "1")));
      combosGrid.querySelectorAll(".js-combo-del").forEach(b => b.addEventListener("click", () => this.deleteComboPrompt(b.dataset.comboId)));
    }
  },

  openAddCouponModal() {
    this.editingCouponId = null;
    document.getElementById("modal-coupon-title").textContent = "Add Coupon Code";
    document.getElementById("coupon-form").reset();
    document.getElementById("cp-active").checked = true;
    document.getElementById("modal-coupon").classList.add("open");
  },

  openEditCouponModal(id) {
    const offers = DazzleStore.getOffers();
    const c = (offers.coupons || []).find(x => x.id === id);
    if (!c) return;
    this.editingCouponId = id;
    document.getElementById("modal-coupon-title").textContent = `Edit Coupon: ${c.code}`;
    document.getElementById("cp-code").value = c.code;
    document.getElementById("cp-title").value = c.title || "";
    document.getElementById("cp-type").value = c.type || "percent";
    document.getElementById("cp-discount").value = c.discount || 0;
    document.getElementById("cp-minorder").value = c.minOrder || 0;
    document.getElementById("cp-expiry").value = c.expiry || "";
    document.getElementById("cp-desc").value = c.desc || "";
    document.getElementById("cp-badge").value = c.badge || "Special Offer";
    document.getElementById("cp-active").checked = c.active !== false;
    document.getElementById("modal-coupon").classList.add("open");
  },

  async saveCouponForm(e) {
    e.preventDefault();
    const code = document.getElementById("cp-code").value.trim().toUpperCase();
    const title = document.getElementById("cp-title").value.trim();
    const type = document.getElementById("cp-type").value;
    const discount = parseInt(document.getElementById("cp-discount").value, 10) || 0;
    const minOrder = parseInt(document.getElementById("cp-minorder").value, 10) || 0;
    const expiry = document.getElementById("cp-expiry").value.trim();
    const desc = document.getElementById("cp-desc").value.trim();
    const badge = document.getElementById("cp-badge").value.trim() || "Offer";
    const active = document.getElementById("cp-active").checked;

    const payload = { code, title, type, discount, minOrder, expiry, desc, badge, active };

    try {
      if (this.editingCouponId) {
        await DazzleStore.updateCoupon(this.editingCouponId, payload);
        this.showToast(`✦ Coupon "${code}" updated in MongoDB.`);
      } else {
        payload.id = `cp-${Date.now().toString().slice(-4)}`;
        await DazzleStore.addCoupon(payload);
        this.showToast(`✦ Coupon "${code}" created in MongoDB.`);
      }
      this.closeModal("modal-coupon");
      this.renderOffers();
      this.updateSidebarBadges();
    } catch (err) {
      console.error("Save coupon error:", err);
      this.showToast(`Failed to save coupon: ${err.message || err}`, "error");
    }
  },

  async deleteCouponPrompt(id) {
    if (confirm("Delete this coupon code?")) {
      await DazzleStore.deleteCoupon(id);
      this.showToast("✦ Coupon deleted from MongoDB.");
      this.renderOffers();
      this.updateSidebarBadges();
    }
  },

  populateComboProductPicker() {
    const picker = document.getElementById("combo-product-picker");
    if (!picker) return;
    const prods = DazzleStore.getProducts() || [];
    picker.innerHTML = `<option value="">Quick-add existing product...</option>` + prods.map(p =>
      `<option value="${this._esc(p.id)}">${this._esc(p.name)} (₹${Number(p.price || 0).toLocaleString()})</option>`
    ).join("");
  },

  _getFirstProductImage(prod) {
    if (!prod || typeof prod !== "object") return "";
    let displayImg = typeof prod.img === "string" ? prod.img.trim() : "";
    const isDefaultLocal = !displayImg || displayImg === "product_flower_necklace.jpg" || displayImg === "product_pearl_earrings.jpg";
    if ((isDefaultLocal || !displayImg.startsWith("http")) && Array.isArray(prod.images) && prod.images.length) {
      const cloudImg = prod.images.find(im => typeof im === "string" && /^https?:\/\//i.test(im.trim()));
      if (cloudImg) {
        displayImg = cloudImg.trim();
      } else if (typeof prod.images[0] === "string" && prod.images[0].trim()) {
        displayImg = prod.images[0].trim();
      }
    }
    return displayImg;
  },

  _getComboItemsList() {
    const itemsInput = document.getElementById("combo-items");
    if (!itemsInput || !itemsInput.value) return [];
    return itemsInput.value.split(",").map(s => s.trim()).filter(Boolean);
  },

  renderComboItemsChips() {
    const container = document.getElementById("combo-items-chips");
    if (!container) return;
    const items = this._getComboItemsList();
    if (!items.length) {
      container.innerHTML = `<span style="font-size:0.74rem;color:var(--text-muted);font-style:italic">No products included yet. Use the selector below or type names above.</span>`;
      return;
    }

    const prods = DazzleStore.getProducts() || [];
    container.innerHTML = items.map((itemName, idx) => {
      const matched = prods.find(p => String(p.name || "").trim().toLowerCase() === itemName.toLowerCase());
      const priceLabel = matched ? ` <span style="color:var(--text-muted);font-size:0.7rem">(₹${Number(matched.price || 0).toLocaleString()})</span>` : "";
      const safeName = this._esc(itemName);
      return `
        <span class="combo-item-chip" style="display:inline-flex;align-items:center;gap:0.35rem;background:#FAF5ED;border:1px solid #D8C5A8;color:var(--text-dark);border-radius:20px;padding:0.25rem 0.35rem 0.25rem 0.65rem;font-size:0.78rem;font-weight:500">
          <span>${safeName}${priceLabel}</span>
          <button type="button" class="js-combo-item-remove" data-item-idx="${Number(idx)}" title="Remove ${safeName} from combo" aria-label="Remove ${safeName} from combo" style="background:rgba(198,40,40,0.08);border:none;border-radius:50%;color:#C62828;cursor:pointer;font-size:1.05rem;line-height:1;min-width:24px;min-height:24px;padding:0;display:inline-flex;align-items:center;justify-content:center">&times;</button>
        </span>
      `;
    }).join("");

    container.querySelectorAll(".js-combo-item-remove").forEach(btn => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.dataset.itemIdx, 10);
        if (!Number.isNaN(idx)) this.removeProductFromCombo(idx);
      });
    });
  },

  removeProductFromCombo(idx) {
    const itemsInput = document.getElementById("combo-items");
    if (!itemsInput) return;
    const items = this._getComboItemsList();
    if (idx < 0 || idx >= items.length) return;

    const [removedName] = items.splice(idx, 1);
    itemsInput.value = items.join(", ");

    const prods = DazzleStore.getProducts() || [];
    const matched = prods.find(p => String(p.name || "").trim().toLowerCase() === String(removedName || "").trim().toLowerCase());
    if (matched) {
      const oldPriceInput = document.getElementById("combo-oldprice");
      if (oldPriceInput) {
        const currentOld = parseInt(oldPriceInput.value, 10) || 0;
        const prodPrice = Number(matched.price) || 0;
        if (currentOld > 0 && prodPrice > 0) {
          oldPriceInput.value = Math.max(0, currentOld - prodPrice);
        }
      }

      if (Array.isArray(this.currentComboGallery) && this.currentComboGallery.length > 0) {
        const candidateImgs = [this._getFirstProductImage(matched), matched.img]
          .filter(Boolean)
          .map(u => String(u).trim());
        const imgIdx = this.currentComboGallery.findIndex(g => candidateImgs.includes(String(g || "").trim()));
        if (imgIdx >= 0) {
          this.currentComboGallery.splice(imgIdx, 1);
          this.renderComboGallery();
        }
      }
    }

    this.renderComboItemsChips();
    if (typeof this.showToast === "function") {
      this.showToast(`Removed "${removedName}" from combo.`);
    }
  },

  addSelectedProductToCombo() {
    const picker = document.getElementById("combo-product-picker");
    if (!picker || !picker.value) return;
    const prod = DazzleStore.getProductById(picker.value);
    if (!prod) return;

    const itemsInput = document.getElementById("combo-items");
    const existing = itemsInput.value.split(",").map(s => s.trim()).filter(Boolean);
    if (!existing.some(n => n.toLowerCase() === String(prod.name || "").trim().toLowerCase())) {
      existing.push(prod.name);
      itemsInput.value = existing.join(", ");
    }

    if (!Array.isArray(this.currentComboGallery)) this.currentComboGallery = [];
    const firstProdImg = this._getFirstProductImage(prod);
    if (firstProdImg && !this.currentComboGallery.includes(firstProdImg)) {
      this.currentComboGallery.push(firstProdImg);
      this.renderComboGallery();
    }

    const oldPriceInput = document.getElementById("combo-oldprice");
    if (oldPriceInput) {
      const currentOld = parseInt(oldPriceInput.value, 10) || 0;
      oldPriceInput.value = currentOld + (Number(prod.price) || 0);
    }
    this.renderComboItemsChips();
    picker.value = "";
  },

  openAddComboModal() {
    this.editingComboId = null;
    document.getElementById("modal-combo-title").textContent = "Add Jewellery Combo";
    document.getElementById("combo-form").reset();
    const skuEl = document.getElementById("combo-sku");
    if (skuEl) skuEl.value = "";
    const instockEl = document.getElementById("combo-instock");
    if (instockEl) instockEl.checked = true;
    const descEl = document.getElementById("combo-description");
    if (descEl) descEl.value = "";
    this.currentComboGallery = [];
    this.populateComboProductPicker();
    this.renderComboItemsChips();
    this.renderComboGallery();
    document.getElementById("modal-combo").classList.add("open");
  },

  openEditComboModal(id) {
    const offers = DazzleStore.getOffers();
    const cb = (offers.combos || []).find(x => String(x.id) === String(id));
    if (!cb) return;
    this.editingComboId = id;
    document.getElementById("modal-combo-title").textContent = `Edit Combo: ${cb.name}`;
    document.getElementById("combo-name").value = cb.name;
    document.getElementById("combo-discount").value = cb.discount || "";
    document.getElementById("combo-price").value = cb.price || 0;
    document.getElementById("combo-oldprice").value = cb.oldPrice || 0;
    const skuEl = document.getElementById("combo-sku");
    if (skuEl) skuEl.value = cb.sku || "";
    document.getElementById("combo-items").value = (cb.items || []).join(", ");
    const descEl = document.getElementById("combo-description");
    if (descEl) descEl.value = cb.description || "";
    const instockEl = document.getElementById("combo-instock");
    if (instockEl) instockEl.checked = cb.inStock !== false;
    this.currentComboGallery = Array.isArray(cb.images) ? [...cb.images] : [];
    this.populateComboProductPicker();
    this.renderComboItemsChips();
    this.renderComboGallery();
    document.getElementById("modal-combo").classList.add("open");
  },

  async saveComboForm(e) {
    e.preventDefault();
    const name = document.getElementById("combo-name").value.trim();
    let discount = document.getElementById("combo-discount").value.trim();
    const price = parseInt(document.getElementById("combo-price").value, 10) || 0;
    const oldPrice = parseInt(document.getElementById("combo-oldprice").value, 10) || 0;
    const itemsRaw = document.getElementById("combo-items").value.trim();
    const items = itemsRaw ? itemsRaw.split(",").map(i => i.trim()).filter(Boolean) : [];
    const sku = (document.getElementById("combo-sku")?.value || "").trim();
    const description = (document.getElementById("combo-description")?.value || "").trim();
    const inStock = document.getElementById("combo-instock") ? document.getElementById("combo-instock").checked : true;
    const images = (this.currentComboGallery && this.currentComboGallery.length) ? this.currentComboGallery : ["product_flower_necklace.jpg"];

    const offersData = DazzleStore.getOffers() || {};
    const prods = DazzleStore.getProducts() || [];
    if (sku) {
      const normSku = sku.toLowerCase();
      const dupCombo = (offersData.combos || []).some(c => String(c.id) !== String(this.editingComboId || "") && String(c.sku || "").trim().toLowerCase() === normSku);
      const dupProd = prods.some(p => String(p.sku || "").trim().toLowerCase() === normSku);
      if (dupCombo || dupProd) {
        this.showToast(`SKU "${sku}" is already in use by another product or combo.`, "error");
        return;
      }
    }

    if (!discount && oldPrice > price && oldPrice > 0) {
      discount = `${Math.round(((oldPrice - price) / oldPrice) * 100)}% OFF`;
    }

    const itemIds = items.map(itName => {
      const m = prods.find(p => String(p.name || "").trim().toLowerCase() === itName.toLowerCase());
      return m ? m.id : null;
    }).filter(v => v !== null);

    const payload = {
      name,
      discount,
      price,
      oldPrice,
      items,
      itemIds,
      images,
      img: images[0],
      category: "combos",
      description,
      inStock,
      badges: ["combo", "offer"]
    };
    if (sku) {
      payload.sku = sku;
    }

    try {
      if (this.editingComboId) {
        await DazzleStore.updateCombo(this.editingComboId, payload);
        this.showToast(`✦ Combo "${name}" updated in MongoDB.`);
      } else {
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 14) || "set";
        const rand = Math.random().toString(36).slice(2, 6);
        payload.id = `cb-${slug}-${rand}`;
        await DazzleStore.addCombo(payload);
        this.showToast(`✦ Combo "${name}" created in MongoDB.`);
      }
      this.closeModal("modal-combo");
      this.renderOffers();
    } catch (err) {
      console.error("Save combo error:", err);
      this.showToast(`Failed to save combo: ${err.message || err}`, "error");
    }
  },

  async toggleComboStockPrompt(id, nextState) {
    try {
      await DazzleStore.toggleComboStock(id, nextState);
      this.showToast(`✦ Combo marked as ${nextState ? "In Stock" : "Out of Stock"}.`);
      this.renderOffers();
    } catch (err) {
      this.showToast(`Failed to update combo stock: ${err.message || err}`, "error");
    }
  },

  async deleteComboPrompt(id) {
    if (confirm("Delete this jewellery combo set?")) {
      await DazzleStore.deleteCombo(id);
      this.showToast("✦ Combo deleted from MongoDB.");
      this.renderOffers();
    }
  },

  // ========================================================
  // 7. HOMEPAGE MANAGER
  // ========================================================
  renderHomepageManager() {
    const hp = DazzleStore.getHomepage();

    // 1. Announcement
    document.getElementById("hp-ann-enabled").checked = hp.announcement?.enabled !== false;
    document.getElementById("hp-ann-text").value = hp.announcement?.text || "";
    document.getElementById("hp-ann-link-text").value = (hp.announcement?.linkText || "").replace(/\s*\?+$/, " →");
    document.getElementById("hp-ann-link-url").value = hp.announcement?.linkUrl || "";

    // 2. Hero
    document.getElementById("hp-hero-enabled").checked = hp.hero?.enabled !== false;
    document.getElementById("hp-hero-tag").value = hp.hero?.tag || "";
    document.getElementById("hp-hero-title").value = hp.hero?.title || "";
    document.getElementById("hp-hero-desc").value = hp.hero?.desc || "";
    document.getElementById("hp-hero-bg").value = hp.hero?.bgImg || "hero_necklace.jpg";
    document.getElementById("hp-hero-btn1-text").value = (hp.hero?.btn1Text || "").replace(/\s*\?+$/, " →");
    document.getElementById("hp-hero-btn1-url").value = hp.hero?.btn1Url || "";
    document.getElementById("hp-hero-btn2-text").value = hp.hero?.btn2Text || "";
    document.getElementById("hp-hero-btn2-url").value = hp.hero?.btn2Url || "";

    // 3. Categories Strip
    document.getElementById("hp-cat-enabled").checked = hp.categories?.enabled !== false;
    document.getElementById("hp-cat-tag").value = hp.categories?.tag || "";
    document.getElementById("hp-cat-title").value = hp.categories?.title || "";

    // 4. New Arrivals
    document.getElementById("hp-new-enabled").checked = hp.newArrivals?.enabled !== false;
    document.getElementById("hp-new-tag").value = hp.newArrivals?.tag || "";
    document.getElementById("hp-new-title").value = hp.newArrivals?.title || "";
    document.getElementById("hp-new-count").value = hp.newArrivals?.count || 4;

    // 5. Featured Collection
    document.getElementById("hp-feat-enabled").checked = hp.featured?.enabled !== false;
    document.getElementById("hp-feat-tag").value = hp.featured?.tag || "";
    document.getElementById("hp-feat-title").value = hp.featured?.title || "";
    document.getElementById("hp-feat-desc").value = hp.featured?.desc || "";
    document.getElementById("hp-feat-img").value = hp.featured?.img || "featured_collection.jpg";
    document.getElementById("hp-feat-btn-text").value = (hp.featured?.btnText || "").replace(/\s*\?+$/, " →");
    document.getElementById("hp-feat-btn-url").value = hp.featured?.btnUrl || "";
    document.getElementById("hp-feat-stat1-num").value = hp.featured?.stat1Num || "500+";
    document.getElementById("hp-feat-stat1-lbl").value = hp.featured?.stat1Label || "Happy Customers";
    document.getElementById("hp-feat-stat2-num").value = hp.featured?.stat2Num || "50+";
    document.getElementById("hp-feat-stat2-lbl").value = hp.featured?.stat2Label || "Unique Designs";
    document.getElementById("hp-feat-stat3-num").value = (hp.featured?.stat3Num || "4.8★").replace(/\?+$/, "★");
    document.getElementById("hp-feat-stat3-lbl").value = hp.featured?.stat3Label || "Avg. Rating";

    // 6. Why Choose Us
    document.getElementById("hp-why-enabled").checked = hp.whyChooseUs?.enabled !== false;
    document.getElementById("hp-why-tag").value = hp.whyChooseUs?.tag || "";
    document.getElementById("hp-why-title").value = hp.whyChooseUs?.title || "";
    document.getElementById("hp-why-sub").value = hp.whyChooseUs?.subtitle || "";

    // 7. Reviews Section
    document.getElementById("hp-rev-enabled").checked = hp.reviewsSection?.enabled !== false;
    document.getElementById("hp-rev-tag").value = hp.reviewsSection?.tag || "";
    document.getElementById("hp-rev-title").value = hp.reviewsSection?.title || "";

    // 8. Instagram Section
    document.getElementById("hp-insta-enabled").checked = hp.instagram?.enabled !== false;
    document.getElementById("hp-insta-tag").value = hp.instagram?.tag || "";
    document.getElementById("hp-insta-handle").value = hp.instagram?.handle || "";
    document.getElementById("hp-insta-sub").value = hp.instagram?.subtitle || "";

    // 9. Footer
    document.getElementById("hp-foot-tagline").value = hp.footer?.tagline || "";
    document.getElementById("hp-foot-copy").value = hp.footer?.copyright || "";
  },

  async saveHomepageManager(e) {
    if (e) e.preventDefault();
    const existing = DazzleStore.getHomepage();

    const updated = {
      announcement: {
        enabled: document.getElementById("hp-ann-enabled").checked,
        text: document.getElementById("hp-ann-text").value,
        linkText: document.getElementById("hp-ann-link-text").value.replace(/\s*\?+$/, " →"),
        linkUrl: document.getElementById("hp-ann-link-url").value
      },
      hero: {
        enabled: document.getElementById("hp-hero-enabled").checked,
        tag: document.getElementById("hp-hero-tag").value,
        title: document.getElementById("hp-hero-title").value,
        desc: document.getElementById("hp-hero-desc").value,
        bgImg: document.getElementById("hp-hero-bg").value,
        btn1Text: document.getElementById("hp-hero-btn1-text").value.replace(/\s*\?+$/, " →"),
        btn1Url: document.getElementById("hp-hero-btn1-url").value,
        btn2Text: document.getElementById("hp-hero-btn2-text").value,
        btn2Url: document.getElementById("hp-hero-btn2-url").value
      },
      categories: {
        enabled: document.getElementById("hp-cat-enabled").checked,
        tag: document.getElementById("hp-cat-tag").value,
        title: document.getElementById("hp-cat-title").value
      },
      newArrivals: {
        enabled: document.getElementById("hp-new-enabled").checked,
        tag: document.getElementById("hp-new-tag").value,
        title: document.getElementById("hp-new-title").value,
        count: parseInt(document.getElementById("hp-new-count").value, 10) || 4
      },
      featured: {
        enabled: document.getElementById("hp-feat-enabled").checked,
        tag: document.getElementById("hp-feat-tag").value,
        title: document.getElementById("hp-feat-title").value,
        desc: document.getElementById("hp-feat-desc").value,
        img: document.getElementById("hp-feat-img").value,
        btnText: document.getElementById("hp-feat-btn-text").value.replace(/\s*\?+$/, " →"),
        btnUrl: document.getElementById("hp-feat-btn-url").value,
        stat1Num: document.getElementById("hp-feat-stat1-num").value,
        stat1Label: document.getElementById("hp-feat-stat1-lbl").value,
        stat2Num: document.getElementById("hp-feat-stat2-num").value,
        stat2Label: document.getElementById("hp-feat-stat2-lbl").value,
        stat3Num: document.getElementById("hp-feat-stat3-num").value.replace(/\?+$/, "★"),
        stat3Label: document.getElementById("hp-feat-stat3-lbl").value
      },
      whyChooseUs: {
        ...existing.whyChooseUs,
        enabled: document.getElementById("hp-why-enabled").checked,
        tag: document.getElementById("hp-why-tag").value,
        title: document.getElementById("hp-why-title").value,
        subtitle: document.getElementById("hp-why-sub").value
      },
      reviewsSection: {
        enabled: document.getElementById("hp-rev-enabled").checked,
        tag: document.getElementById("hp-rev-tag").value,
        title: document.getElementById("hp-rev-title").value
      },
      instagram: {
        ...existing.instagram,
        enabled: document.getElementById("hp-insta-enabled").checked,
        tag: document.getElementById("hp-insta-tag").value,
        handle: document.getElementById("hp-insta-handle").value,
        subtitle: document.getElementById("hp-insta-sub").value
      },
      footer: {
        enabled: true,
        tagline: document.getElementById("hp-foot-tagline").value,
        copyright: document.getElementById("hp-foot-copy").value
      }
    };

    await DazzleStore.saveHomepage(updated);
    this.showToast("✦ Homepage content saved to MongoDB! Live on index.html");
  },

  // ========================================================
  // 8. PAGES & CONTENT
  // ========================================================
  renderPages() {
    // Basic static pages manager
  },

  // ========================================================
  // 9. NAVIGATION
  // ========================================================
  renderNavigation() {
    const nav = DazzleStore.getNavigation();
    const list = document.getElementById("nav-header-list");
    if (!list) return;

    list.innerHTML = (nav.header || []).map((item, i) => `
      <div class="nav-item-row">
        <i class="fa fa-bars nav-drag-handle" aria-hidden="true"></i>
        <div class="nav-item-inputs">
          <div style="flex:1;min-width:0">
            <input type="text" class="form-control js-nav-input" data-idx="${Number(i)}" data-field="name" value="${this._esc(item.name || '')}" placeholder="Menu Label" style="font-weight:600">
          </div>
          <div style="flex:1;min-width:0">
            <input type="text" class="form-control js-nav-input" data-idx="${Number(i)}" data-field="href" value="${this._esc(item.href || '')}" placeholder="Destination URL">
          </div>
        </div>
        <button type="button" class="btn btn-danger btn-sm nav-item-del" onclick="AdminApp.deleteNavItem(${Number(i)})" title="Remove" aria-label="Remove nav link"><i class="fa fa-trash"></i></button>
      </div>
    `).join("");
    list.querySelectorAll(".js-nav-input").forEach(inp => {
      inp.addEventListener("change", () => this.updateNavItem(parseInt(inp.dataset.idx, 10) || 0, inp.dataset.field, inp.value));
    });
  },

  async updateNavItem(idx, field, val) {
    const nav = DazzleStore.getNavigation();
    if (nav.header && nav.header[idx]) {
      nav.header[idx][field] = val;
      await DazzleStore.saveNavigation(nav);
      this.showToast("✦ Navigation link updated.");
    }
  },

  async addNavItem() {
    const name = prompt("Enter Link Name (e.g. Lookbook):");
    if (!name) return;
    const href = prompt("Enter Link URL (e.g. shop.html):", "shop.html");
    if (!href) return;
    const nav = DazzleStore.getNavigation();
    nav.header = nav.header || [];
    nav.header.push({ name, href });
    await DazzleStore.saveNavigation(nav);
    this.renderNavigation();
    this.showToast("✦ Navigation link added.");
  },

  async deleteNavItem(idx) {
    const nav = DazzleStore.getNavigation();
    if (nav.header) {
      nav.header.splice(idx, 1);
      await DazzleStore.saveNavigation(nav);
      this.renderNavigation();
      this.showToast("✦ Navigation link removed.");
    }
  },

  // ========================================================
  // 10. MEDIA ASSET GALLERY
  // ========================================================
  async renderMedia() {
    const grid = document.getElementById("media-gallery-grid");
    if (!grid) return;

    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:2rem;color:var(--text-muted)"><i class="fa fa-spinner fa-spin fa-2x"></i><p style="margin-top:0.5rem">Loading media library...</p></div>`;

    let items = [];
    try {
      const res = await fetch(`${API_BASE_URL}/api/media`, { credentials: "include" });
      if (res.ok) {
        items = await res.json();
      }
    } catch (e) {
      console.warn("Could not fetch media list from API:", e);
    }

    const defaultMedia = [
      { filename: "product_flower_necklace.jpg", title: "Flower Pendant Necklace", type: "Store Photography", url: "product_flower_necklace.jpg" },
      { filename: "product_pearl_earrings.jpg", title: "Pearl Drop Earrings", type: "Store Photography", url: "product_pearl_earrings.jpg" },
      { filename: "product_bracelet.jpg", title: "Delicate Chain Bracelet", type: "Store Photography", url: "product_bracelet.jpg" },
      { filename: "product_ring.jpg", title: "Minimal Diamond Ring", type: "Store Photography", url: "product_ring.jpg" },
      { filename: "hero_necklace.jpg", title: "Luxury Model Hero", type: "Hero Banner", url: "hero_necklace.jpg" },
      { filename: "featured_collection.jpg", title: "Grace Collection Banner", type: "Collection Banner", url: "featured_collection.jpg" },
      { filename: "marble_bg.jpg", title: "Luxury Marble Texture", type: "Background", url: "marble_bg.jpg" }
    ];

    const combined = [...items];
    const seen = new Set(items.map(x => x.filename || x.url));
    for (const d of defaultMedia) {
      if (!seen.has(d.filename) && !seen.has(d.url)) {
        combined.push(d);
      }
    }

    grid.innerHTML = combined.map(m => {
      const displayUrl = String(m.secure_url || m.url || m.filename || '');
      const fullImgSrc = this.formatImgUrl(displayUrl);
      const isCloudinary = displayUrl.startsWith("http://") || displayUrl.startsWith("https://");
      const pubId = String(m.public_id || m.filename || '');
      const safeDisplayUrl = this._esc(displayUrl);
      const safeFullSrc = this._esc(fullImgSrc);
      const safePubId = this._esc(pubId);

      return `
        <div class="media-card">
          <div class="media-thumb-wrap" style="position:relative;height:160px;background:#F0EAE1;overflow:hidden">
            <img src="${safeFullSrc}" alt="${this._esc(m.title || m.filename || 'Media')}" style="width:100%;height:100%;object-fit:cover" loading="lazy">
            ${isCloudinary ? `<span style="position:absolute;top:6px;left:6px;background:rgba(26,26,26,0.8);color:var(--gold);font-size:0.68rem;padding:2px 6px;border-radius:3px;font-weight:600"><i class="fa fa-cloud"></i> Cloudinary</span>` : ''}
          </div>
          <div class="media-details" style="padding:0.85rem">
            <div class="media-filename" style="font-weight:600;font-size:0.82rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${this._esc(m.filename || displayUrl)}">${this._esc(m.filename || 'Cloudinary Image')}</div>
            <div style="font-size:0.72rem;color:var(--text-muted);margin:0.2rem 0">${this._esc(m.title || (isCloudinary ? 'Cloudinary Photography' : 'Store Asset'))}</div>
            <div class="media-actions" style="display:flex;gap:0.4rem;margin-top:0.65rem">
              <button type="button" class="btn btn-outline btn-xs js-copy-media" data-url="${safeDisplayUrl}" style="flex:1" title="Copy URL">
                <i class="fa fa-copy"></i> Copy URL
              </button>
              <a href="${safeFullSrc}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-xs" title="View Full Image">
                <i class="fa fa-external-link-alt"></i>
              </a>
              ${m.id && isCloudinary ? `
              <button type="button" class="btn btn-danger btn-xs js-del-media" data-pub-id="${safePubId}" title="Delete from Cloudinary">
                <i class="fa fa-trash"></i>
              </button>` : ''}
            </div>
          </div>
        </div>
      `;
    }).join("");
    grid.querySelectorAll(".js-copy-media").forEach(b => b.addEventListener("click", () => this.copyMediaUrl(b.dataset.url)));
    grid.querySelectorAll(".js-del-media").forEach(b => b.addEventListener("click", () => this.deleteMediaPrompt(b.dataset.pubId)));
  },

  async handleMediaLibraryUpload(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    this.showToast(`✦ Uploading ${files.length} file(s) to Cloudinary...`);
    let count = 0;
    for (const file of files) {
      try {
        await this.uploadToCloudinary(file, "dazzle_by_dua/media");
        count++;
      } catch (err) {
        console.error("Media upload error:", err);
        this.showToast(`Upload failed for ${file.name}: ${err.message}`, "error");
      }
    }

    this.showToast(`✦ Successfully uploaded ${count} file(s) to Cloudinary!`);
    e.target.value = "";
    this.renderMedia();
  },

  async deleteMediaPrompt(identifier) {
    if (confirm("Are you sure you want to delete this media asset from Cloudinary and MongoDB?")) {
      try {
        const headers = { "X-Auth-Mode": "cookie" };
        if (typeof AdminAuth !== 'undefined' && AdminAuth.ensureCsrfToken) {
          const csrfTok = await AdminAuth.ensureCsrfToken();
          if (csrfTok) headers["X-CSRF-Token"] = csrfTok;
        }
        const res = await fetch(`${API_BASE_URL}/api/media/${encodeURIComponent(identifier)}`, {
          method: "DELETE",
          headers,
          credentials: "include"
        });
        if (!res.ok) throw new Error("Deletion failed on server.");
        this.showToast("Media asset deleted from Cloudinary & database.");
        this.renderMedia();
      } catch (err) {
        console.error("Delete media error:", err);
        this.showToast(err.message || "Failed to delete media", "error");
      }
    }
  },

  copyMediaUrl(name) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(name).then(() => {
        this.showToast(`✦ Image path copied: "${name}"`);
      });
    } else {
      prompt("Copy image filename:", name);
    }
  },

  // ========================================================
  // 11. SETTINGS, MAINTENANCE MODE & DATA BACKUP / RESET
  // ========================================================
  _normalizeCustomMsgObj(raw) {
    if (!raw || typeof raw !== "object") return null;
    const heading = raw.heading != null ? String(raw.heading).trim() : "";
    const description = raw.description != null ? String(raw.description).trim() : "";
    const additionalMessage = raw.additionalMessage != null ? String(raw.additionalMessage).trim() : "";
    const closingText = raw.closingText != null ? String(raw.closingText).trim() : "";
    if (!heading && !description) return null;
    return { heading, description, additionalMessage, closingText };
  },

  _applyMaintenancePayload(data) {
    if (!data || typeof data !== "object") return;
    if (typeof data.maintenanceMode === "boolean") {
      this.maintenanceMode = data.maintenanceMode;
    }
    const normCustom = this._normalizeCustomMsgObj(data.maintenanceCustomMessage);
    if (data.maintenanceCustomMessage !== undefined) {
      this.savedCustomMaintenanceMessage = normCustom;
    }
    const rawTpl = String(data.maintenanceTemplate || "default").trim().toLowerCase();
    this.maintenanceTemplate = (rawTpl === "custom" && this.savedCustomMaintenanceMessage) ? "custom" : "default";
  },

  _hydrateCustomMaintenanceInputs(force = false) {
    const hEl = document.getElementById("maint-custom-heading");
    const dEl = document.getElementById("maint-custom-desc");
    const eEl = document.getElementById("maint-custom-extra");
    const cEl = document.getElementById("maint-custom-closing");
    if (!hEl || !dEl || !eEl || !cEl) return;
    if (!force && this._customMaintDirty) return;

    const src = this.savedCustomMaintenanceMessage;
    if (src) {
      hEl.value = src.heading || "";
      dEl.value = src.description || "";
      eEl.value = src.additionalMessage || "";
      cEl.value = src.closingText || "";
    }
  },

  async refreshMaintenanceStatus(options = {}) {
    try {
      if (window.DazzleStore && typeof DazzleStore.getMaintenanceStatus === "function") {
        const res = await DazzleStore.getMaintenanceStatus();
        if (res && typeof res.maintenanceMode === "boolean") {
          this._applyMaintenancePayload(res);
          const cur = DazzleStore.getSettings();
          DazzleStore._set(DazzleStore.KEYS.SETTINGS, {
            ...cur,
            maintenanceMode: this.maintenanceMode,
            maintenanceTemplate: this.maintenanceTemplate,
            maintenanceCustomMessage: this.savedCustomMaintenanceMessage
          });
          this.syncMaintenanceUI();
        }
      }
    } catch (err) {
      if (!options.silent) {
        this.showMaintenanceFeedback(err.message || "Could not verify maintenance mode status.", "error");
      }
    }
  },

  syncMaintenanceUI() {
    const isOn = Boolean(this.maintenanceMode);
    const activeTpl = (this.maintenanceTemplate === "custom" && this.savedCustomMaintenanceMessage) ? "custom" : "default";
    const hasSavedCustom = Boolean(this.savedCustomMaintenanceMessage);
    const tplLabel = activeTpl === "custom" ? "Custom Message" : "Default Template";

    const pairs = [
      {
        card: "dash-maintenance-card",
        badge: "dash-maintenance-badge",
        tplBadge: "dash-maintenance-tpl-badge",
        desc: "dash-maintenance-desc",
        sw: "dash-maintenance-switch",
        swLbl: "dash-maintenance-switch-label",
        btn: "dash-maintenance-btn",
        tplPrefix: "Template: ",
        descOn: "Maintenance screen is currently shown to visitors and new customer orders are paused.",
        descOff: "Storefront is currently live. Customers can browse products and place orders normally."
      },
      {
        card: "settings-maintenance-card",
        badge: "settings-maintenance-badge",
        tplBadge: "settings-maintenance-tpl-badge",
        desc: "settings-maintenance-desc",
        sw: "settings-maintenance-switch",
        swLbl: "settings-maintenance-switch-label",
        btn: "settings-maintenance-btn",
        tplPrefix: "Active: ",
        descOn: "Maintenance Mode is active: customer pages display the maintenance screen and new customer orders are paused. Admin access, Razorpay verification, webhooks, and existing orders remain unaffected.",
        descOff: "When ON, customer-facing pages display the branded maintenance screen and new customer orders are paused. Admin access, Razorpay verification, webhooks, and existing orders remain unaffected."
      }
    ];

    pairs.forEach(p => {
      const card = document.getElementById(p.card);
      const badge = document.getElementById(p.badge);
      const tplBadge = document.getElementById(p.tplBadge);
      const desc = document.getElementById(p.desc);
      const sw = document.getElementById(p.sw);
      const swLbl = document.getElementById(p.swLbl);
      const btn = document.getElementById(p.btn);

      if (card) card.classList.toggle("is-active", isOn);
      if (badge) {
        badge.textContent = isOn ? "ON" : "OFF";
        badge.classList.toggle("is-on", isOn);
        badge.classList.toggle("is-off", !isOn);
      }
      if (tplBadge) tplBadge.textContent = `${p.tplPrefix}${tplLabel}`;
      if (desc) desc.textContent = isOn ? p.descOn : p.descOff;
      if (sw) sw.checked = isOn;
      if (swLbl) swLbl.textContent = isOn ? "ON" : "OFF";
      if (btn) {
        btn.className = isOn ? "btn btn-gold btn-sm" : "btn btn-outline btn-sm";
        btn.innerHTML = isOn
          ? '<i class="fa fa-check-circle"></i> Disable Maintenance Mode'
          : '<i class="fa fa-power-off"></i> Enable Maintenance Mode';
      }
    });

    const defBtn = document.getElementById("maint-tpl-default-btn");
    const custBtn = document.getElementById("maint-tpl-custom-btn");
    const defTag = document.getElementById("maint-tpl-default-tag");
    const custTag = document.getElementById("maint-tpl-custom-tag");
    const custSummary = document.getElementById("maint-tpl-custom-summary");
    const savedPill = document.getElementById("maint-custom-saved-pill");

    if (defBtn) {
      defBtn.classList.toggle("is-selected", activeTpl === "default");
      defBtn.setAttribute("aria-pressed", activeTpl === "default" ? "true" : "false");
    }
    if (custBtn) {
      custBtn.classList.toggle("is-selected", activeTpl === "custom");
      custBtn.setAttribute("aria-pressed", activeTpl === "custom" ? "true" : "false");
    }
    if (defTag) defTag.textContent = activeTpl === "default" ? "Selected • Built-in" : "Built-in • Permanent";
    if (custTag) {
      custTag.textContent = activeTpl === "custom"
        ? "Selected • Custom"
        : (hasSavedCustom ? "Saved • Ready to Reuse" : "Not Saved Yet");
    }
    if (custSummary) {
      custSummary.textContent = hasSavedCustom
        ? `Saved heading: "${this.savedCustomMaintenanceMessage.heading}"`
        : "Create your own custom announcement using the Dazzle by Dua luxury layout.";
    }
    if (savedPill) {
      savedPill.style.display = hasSavedCustom ? "inline-flex" : "none";
    }
    this._hydrateCustomMaintenanceInputs(false);
  },

  async selectMaintenanceTemplate(tpl) {
    if (this._togglingMaintenance) return;
    if (typeof AdminAuth !== "undefined" && !AdminAuth.isAuthenticated()) {
      this.syncMaintenanceUI();
      this.showToast("Authentication required to change Maintenance template.", "error");
      return;
    }

    const desired = tpl === "custom" ? "custom" : "default";
    if (desired === "custom" && !this.savedCustomMaintenanceMessage) {
      const hEl = document.getElementById("maint-custom-heading");
      if (hEl) hEl.focus();
      const infoMsg = "No custom message is saved yet. Enter your custom text below and click Save Custom Message.";
      this.showMaintenanceFeedback(infoMsg, "error");
      this.showToast(infoMsg, "error");
      return;
    }

    this._togglingMaintenance = true;
    try {
      const res = await DazzleStore.saveMaintenanceConfig({ maintenanceTemplate: desired });
      this._applyMaintenancePayload(res);
      this.syncMaintenanceUI();
      const msg = desired === "default"
        ? "Default Template selected (built-in message active; saved custom message preserved)."
        : "Saved Custom Message selected and active for Maintenance Mode.";
      this.showMaintenanceFeedback(msg, "success");
      this.showToast(`✦ ${msg}`);
    } catch (err) {
      const errMsg = (err && err.message) ? err.message : "Failed to switch maintenance template.";
      this.showMaintenanceFeedback(errMsg, "error");
      this.showToast(errMsg, "error");
    } finally {
      this._togglingMaintenance = false;
    }
  },

  async restoreDefaultMaintenanceTemplate() {
    if (this._togglingMaintenance) return;
    if (typeof AdminAuth !== "undefined" && !AdminAuth.isAuthenticated()) {
      this.showToast("Authentication required to restore Default Template.", "error");
      return;
    }

    this._togglingMaintenance = true;
    try {
      const res = await DazzleStore.saveMaintenanceConfig({ maintenanceTemplate: "default" });
      this._applyMaintenancePayload(res);
      this.syncMaintenanceUI();
      const msg = "Restored permanent Built-in Default Template (saved custom message preserved).";
      this.showMaintenanceFeedback(msg, "success");
      this.showToast(`✦ ${msg}`);
    } catch (err) {
      const errMsg = (err && err.message) ? err.message : "Failed to restore Default Template.";
      this.showMaintenanceFeedback(errMsg, "error");
      this.showToast(errMsg, "error");
    } finally {
      this._togglingMaintenance = false;
    }
  },

  async saveCustomMaintenanceMessage(e) {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    if (this._togglingMaintenance) return;
    if (typeof AdminAuth !== "undefined" && !AdminAuth.isAuthenticated()) {
      this.showToast("Authentication required to save custom maintenance message.", "error");
      return;
    }

    const heading = (document.getElementById("maint-custom-heading")?.value || "").trim();
    const description = (document.getElementById("maint-custom-desc")?.value || "").trim();
    const additionalMessage = (document.getElementById("maint-custom-extra")?.value || "").trim();
    const closingText = (document.getElementById("maint-custom-closing")?.value || "").trim();

    if (!heading || !description) {
      const valMsg = "Please enter both a Main Heading and Description for your custom maintenance message.";
      this.showMaintenanceFeedback(valMsg, "error");
      this.showToast(valMsg, "error");
      return;
    }

    const saveBtn = document.getElementById("maint-save-custom-btn");
    this._togglingMaintenance = true;
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Saving...';
    }

    try {
      const res = await DazzleStore.saveMaintenanceConfig({
        maintenanceTemplate: "custom",
        maintenanceCustomMessage: { heading, description, additionalMessage, closingText }
      });
      this._customMaintDirty = false;
      this._applyMaintenancePayload(res);
      this._hydrateCustomMaintenanceInputs(true);
      this.syncMaintenanceUI();
      const okMsg = "Custom maintenance message saved to MongoDB and selected for Maintenance Mode.";
      this.showMaintenanceFeedback(okMsg, "success");
      this.showToast(`✦ ${okMsg}`);
    } catch (err) {
      const errMsg = (err && err.message) ? err.message : "Failed to save custom maintenance message.";
      this.showMaintenanceFeedback(errMsg, "error");
      this.showToast(errMsg, "error");
    } finally {
      this._togglingMaintenance = false;
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<i class="fa fa-save"></i> Save Custom Message';
      }
    }
  },

  openMaintenancePreview(mode = "active") {
    let msg = { ...this.DEFAULT_MAINTENANCE_TEMPLATE };
    let sourceText = "Default Template (Built-in)";

    if (mode === "custom-draft") {
      const heading = (document.getElementById("maint-custom-heading")?.value || "").trim();
      const description = (document.getElementById("maint-custom-desc")?.value || "").trim();
      const additionalMessage = (document.getElementById("maint-custom-extra")?.value || "").trim();
      const closingText = (document.getElementById("maint-custom-closing")?.value || "").trim();
      if (!heading && !description && this.savedCustomMaintenanceMessage) {
        msg = { ...this.savedCustomMaintenanceMessage };
        sourceText = "Saved Custom Message";
      } else if (heading || description) {
        msg = {
          heading: heading || this.DEFAULT_MAINTENANCE_TEMPLATE.heading,
          description,
          additionalMessage,
          closingText
        };
        sourceText = "Custom Message Preview";
      }
    } else if (mode === "active" && this.maintenanceTemplate === "custom" && this.savedCustomMaintenanceMessage) {
      msg = { ...this.savedCustomMaintenanceMessage };
      sourceText = "Custom Message (Currently Selected)";
    } else if (mode === "custom" && this.savedCustomMaintenanceMessage) {
      msg = { ...this.savedCustomMaintenanceMessage };
      sourceText = "Custom Message";
    }

    const titleEl = document.getElementById("maint-preview-modal-title");
    const pillEl = document.getElementById("maint-preview-source-pill");
    const card = document.getElementById("maint-preview-card");
    if (titleEl) titleEl.textContent = "Maintenance Screen Preview";
    if (pillEl) pillEl.textContent = sourceText;
    if (card) {
      while (card.firstChild) card.removeChild(card.firstChild);

      const ornament = document.createElement("div");
      ornament.className = "dm-ornament";
      ornament.setAttribute("aria-hidden", "true");
      ornament.textContent = "\u2726";
      card.appendChild(ornament);

      const brand = document.createElement("div");
      brand.className = "dm-brand";
      brand.textContent = "DAZZLE BY DUA";
      card.appendChild(brand);

      const divider = document.createElement("div");
      divider.className = "dm-divider";
      divider.setAttribute("aria-hidden", "true");
      card.appendChild(divider);

      const h1 = document.createElement("h1");
      h1.className = "dm-title";
      h1.textContent = msg.heading || this.DEFAULT_MAINTENANCE_TEMPLATE.heading;
      card.appendChild(h1);

      if (msg.description) {
        const pDesc = document.createElement("p");
        pDesc.className = "dm-copy dm-desc";
        pDesc.textContent = msg.description;
        card.appendChild(pDesc);
      }

      if (msg.additionalMessage) {
        const pExtra = document.createElement("p");
        pExtra.className = "dm-copy dm-extra";
        pExtra.textContent = msg.additionalMessage;
        card.appendChild(pExtra);
      }

      if (msg.closingText) {
        const pClose = document.createElement("p");
        pClose.className = "dm-signoff";
        pClose.textContent = msg.closingText;
        card.appendChild(pClose);
      }
    }

    const modal = document.getElementById("modal-maintenance-preview");
    if (modal) modal.classList.add("open");
  },

  showMaintenanceFeedback(msg, type = "success") {
    const icon = type === "error" ? "fa-exclamation-circle" : "fa-check-circle";
    ["dash-maintenance-feedback", "settings-maintenance-feedback"].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.className = `maintenance-feedback is-visible ${type === "error" ? "is-error" : "is-success"}`;
      el.textContent = "";
      const ic = document.createElement("i");
      ic.className = `fa ${icon}`;
      el.appendChild(ic);
      el.appendChild(document.createTextNode(" " + String(msg || "")));
    });
  },

  promptMaintenanceToggle(targetState) {
    if (this._togglingMaintenance) return;
    if (typeof AdminAuth !== "undefined" && !AdminAuth.isAuthenticated()) {
      this.syncMaintenanceUI();
      this.showToast("Authentication required to change Maintenance Mode.", "error");
      return;
    }

    const desired = typeof targetState === "boolean" ? targetState : !this.maintenanceMode;
    this._pendingMaintenanceState = desired;
    // Reset visual switch state back to the persisted setting until admin confirms
    this.syncMaintenanceUI();

    const titleEl = document.getElementById("maint-confirm-title");
    const msgEl = document.getElementById("maint-confirm-message");
    const noteEl = document.getElementById("maint-confirm-note");
    const submitBtn = document.getElementById("maint-confirm-submit");
    const tplDesc = (this.maintenanceTemplate === "custom" && this.savedCustomMaintenanceMessage)
      ? `Active template: Custom Message ("${this.savedCustomMaintenanceMessage.heading}").`
      : "Active template: Built-in Default Template.";

    if (desired) {
      if (titleEl) titleEl.textContent = "Enable Maintenance Mode?";
      if (msgEl) msgEl.textContent = `Are you sure you want to enable Maintenance Mode? All customer-facing pages will display the Dazzle by Dua maintenance screen and new customer orders will be paused. ${tplDesc}`;
      if (noteEl) noteEl.textContent = "Admin Panel login, existing order history, Razorpay verification callbacks, and webhooks will continue functioning normally.";
      if (submitBtn) submitBtn.textContent = "Yes, Enable Maintenance Mode";
    } else {
      if (titleEl) titleEl.textContent = "Disable Maintenance Mode?";
      if (msgEl) msgEl.textContent = "Are you sure you want to turn Maintenance Mode OFF? The website will immediately return to normal for all customers.";
      if (noteEl) noteEl.textContent = "Customers will regain access without needing to clear browser cache or local storage.";
      if (submitBtn) submitBtn.textContent = "Yes, Bring Website Live";
    }
    if (submitBtn) submitBtn.disabled = false;

    const modal = document.getElementById("modal-maintenance-confirm");
    if (modal) modal.classList.add("open");
  },

  cancelMaintenanceModal() {
    this._pendingMaintenanceState = null;
    this.closeModal("modal-maintenance-confirm");
    this.syncMaintenanceUI();
  },

  async confirmMaintenanceToggle() {
    if (this._togglingMaintenance) return;
    if (typeof AdminAuth !== "undefined" && !AdminAuth.isAuthenticated()) {
      this.cancelMaintenanceModal();
      this.showToast("Admin session required to change Maintenance Mode.", "error");
      return;
    }

    const nextState = typeof this._pendingMaintenanceState === "boolean"
      ? this._pendingMaintenanceState
      : !this.maintenanceMode;

    const submitBtn = document.getElementById("maint-confirm-submit");
    this._togglingMaintenance = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Updating...";
    }

    try {
      const res = await DazzleStore.saveMaintenanceConfig({ maintenanceMode: nextState });
      this._applyMaintenancePayload(res || { maintenanceMode: nextState });
      this._pendingMaintenanceState = null;
      this.closeModal("modal-maintenance-confirm");
      this.syncMaintenanceUI();

      const okMsg = this.maintenanceMode
        ? "Maintenance Mode enabled — customer storefront is now paused."
        : "Maintenance Mode disabled — customer storefront is now live.";
      this.showMaintenanceFeedback(okMsg, "success");
      this.showToast(`✦ ${okMsg}`);
    } catch (err) {
      this._pendingMaintenanceState = null;
      this.closeModal("modal-maintenance-confirm");
      this.syncMaintenanceUI();
      const errMsg = (err && err.message) ? err.message : "Failed to update Maintenance Mode.";
      this.showMaintenanceFeedback(errMsg, "error");
      this.showToast(errMsg, "error");
    } finally {
      this._togglingMaintenance = false;
      if (submitBtn) submitBtn.disabled = false;
    }
  },

  renderSettings() {
    const s = DazzleStore.getSettings();
    this._applyMaintenancePayload(s);
    this.syncMaintenanceUI();
    this.refreshMaintenanceStatus({ silent: true });
    document.getElementById("set-name").value = s.siteName || "Dazzle by Dua";
    document.getElementById("set-tagline").value = s.tagline || "Fine Jewellery";
    document.getElementById("set-email").value = s.email || "contact@dazzlebydua.com";
    document.getElementById("set-phone").value = s.phone || "+91 98765 43210";
    document.getElementById("set-address").value = s.address || "Mumbai, India";
    document.getElementById("set-currency").value = s.currency || "₹";
    document.getElementById("set-freeship").value = s.freeShippingThreshold || 2500;
    document.getElementById("set-instagram").value = s.social?.instagram || "";
    document.getElementById("set-whatsapp").value = s.social?.whatsapp || "";
  },

  async saveSettingsForm(e) {
    e.preventDefault();
    const updated = {
      siteName: document.getElementById("set-name").value.trim(),
      tagline: document.getElementById("set-tagline").value.trim(),
      email: document.getElementById("set-email").value.trim(),
      phone: document.getElementById("set-phone").value.trim(),
      address: document.getElementById("set-address").value.trim(),
      currency: document.getElementById("set-currency").value.trim(),
      freeShippingThreshold: parseInt(document.getElementById("set-freeship").value, 10) || 2500,
      maintenanceMode: Boolean(this.maintenanceMode),
      maintenanceTemplate: this.maintenanceTemplate,
      maintenanceCustomMessage: this.savedCustomMaintenanceMessage,
      social: {
        instagram: document.getElementById("set-instagram").value.trim(),
        whatsapp: document.getElementById("set-whatsapp").value.trim()
      }
    };
    try {
      await DazzleStore.saveSettings(updated);
      this.showToast("✦ Store settings saved to MongoDB successfully!");
    } catch (err) {
      this.showToast(err.message || "Failed to save store settings.", "error");
    }
  },

  exportStoreData() {
    const json = DazzleStore.exportAll();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dazzle_store_backup_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.showToast("✦ Store backup JSON downloaded!");
  },

  openImportModal() {
    document.getElementById("import-json-area").value = "";
    document.getElementById("modal-import").classList.add("open");
  },

  async confirmImportData() {
    const text = document.getElementById("import-json-area").value.trim();
    if (!text) {
      alert("Please paste valid JSON data to import.");
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      alert("Invalid JSON syntax. Import aborted.");
      return;
    }
    const adminPassword = prompt("Enter your Admin Password to authorize database restore from backup:");
    if (adminPassword === null || !adminPassword.trim()) {
      return;
    }
    try {
      if (window.DazzleApi && window.DazzleApi.backup && typeof window.DazzleApi.backup.import === "function") {
        await window.DazzleApi.backup.import(parsed, adminPassword.trim());
      } else {
        await DazzleStore._api("/api/backup/import", "POST", parsed, {
          "X-Admin-Confirm": "true",
          "X-Admin-Password": adminPassword.trim()
        });
      }
      DazzleStore.importAll(parsed);
      this.closeModal("modal-import");
      this.showToast("✦ Store data validated and restored from backup!");
      this.renderCurrentView();
      this.updateSidebarBadges();
    } catch (err) {
      this.showToast(err.message || "Backup restore failed.", "error");
    }
  },

  async resetStoreDataPrompt() {
    const confirmation = prompt("DANGER: Type RESET to confirm factory reset of store data (disabled in production):");
    if (confirmation !== "RESET") {
      return;
    }
    const adminPassword = prompt("Enter your Admin Password to authorize factory reset:");
    if (adminPassword === null || !adminPassword.trim()) {
      return;
    }
    try {
      await DazzleStore.resetAll(adminPassword.trim());
      this.showToast("✦ Store reset to factory defaults in MongoDB.");
      this.renderCurrentView();
      this.updateSidebarBadges();
    } catch (err) {
      this.showToast(err.message || "Reset rejected by server.", "error");
    }
  },

  // ---- Modal Helpers ----
  closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove("open");
  },

  setupEventListeners() {
    // Backdrop clicks to close modals
    document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) {
          if (backdrop.id === "modal-maintenance-confirm") {
            this.cancelMaintenanceModal();
          } else {
            backdrop.classList.remove("open");
          }
        }
      });
    });

    const drawerBackdrop = document.getElementById("drawer-order");
    if (drawerBackdrop) {
      drawerBackdrop.addEventListener("click", (e) => {
        if (e.target === drawerBackdrop) {
          drawerBackdrop.classList.remove("open");
        }
      });
    }

    // Keep interactive combo chips synced when admin edits comma-separated items manually
    const comboItemsInput = document.getElementById("combo-items");
    if (comboItemsInput) {
      comboItemsInput.addEventListener("input", () => this.renderComboItemsChips());
    }

    // Track unsaved edits in Custom Maintenance Message editor so background polling doesn't overwrite typing
    ["maint-custom-heading", "maint-custom-desc", "maint-custom-extra", "maint-custom-closing"].forEach(id => {
      const inp = document.getElementById(id);
      if (inp) {
        inp.addEventListener("input", () => {
          this._customMaintDirty = true;
        });
      }
    });

    // Image URL live preview in product form
    const prodImgInput = document.getElementById("prod-img");
    const prodImgPreview = document.getElementById("prod-img-preview");
    if (prodImgInput && prodImgPreview) {
      prodImgInput.addEventListener("input", () => {
        const val = prodImgInput.value.trim();
        prodImgPreview.src = val.startsWith("http") ? val : `../${val}`;
      });
    }
  }
};

// Expose globally to window so that all inline onclick and onsubmit handlers can access AdminApp
var AdminApp = window.AdminApp;
window.AdminApp = AdminApp;

// Initialize on DOM Ready or immediately if DOM is already loaded
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    AdminApp.init();
  });
} else {
  AdminApp.init();
}
