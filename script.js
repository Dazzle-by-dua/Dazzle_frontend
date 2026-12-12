/* ========================================================
   DAZZLE BY DUA - Centralized Store & Shared JS
   Centralized Data Layer for Store & Admin Panel
   ======================================================== */

window.API_BASE_URL = window.API_BASE_URL || "https://dazzle-backend-69un.onrender.com";
var API_BASE_URL = window.API_BASE_URL;

// ---- HTML & URL Sanitizer Helpers (XSS & Open-Redirect Prevention) ----
function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/`/g, "&#96;");
}

function sanitizeUrl(url, fallback = "") {
  if (url === null || url === undefined) return fallback;
  const raw = String(url).trim();
  if (!raw) return fallback;
  const compact = raw.replace(/[\u0000-\u0020]+/g, "");
  if (/^(?:javascript|vbscript|data|file):/i.test(compact) || raw.startsWith("//")) {
    return fallback;
  }
  if (/^https?:\/\//i.test(raw) || raw.startsWith("/") || raw.startsWith("./") || raw.startsWith("../") || raw.startsWith("#") || !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(compact)) {
    return raw;
  }
  return fallback;
}

function sanitizeRedirectUrl(target, fallback = "index.html") {
  if (!target || typeof target !== "string") return fallback;
  const trimmed = target.trim();
  if (!trimmed) return fallback;
  const compact = trimmed.replace(/[\u0000-\u0020]+/g, "");
  if (/^(?:javascript|vbscript|data|file):/i.test(compact) || trimmed.startsWith("//")) {
    return fallback;
  }
  try {
    const resolved = new URL(trimmed, window.location.href);
    if (resolved.origin !== window.location.origin) return fallback;
    return resolved.pathname + resolved.search + resolved.hash;
  } catch (e) {
    return fallback;
  }
}

function sanitizeRichTextHtml(html) {
  if (html === null || html === undefined) return "";
  const raw = String(html);
  // Decode/parse safely inside a detached template element and keep only benign formatting tags
  if (typeof document !== "undefined" && typeof document.createElement === "function") {
    const tpl = document.createElement("template");
    tpl.innerHTML = raw;
    const allowedTags = new Set(["SPAN", "EM", "STRONG", "B", "I", "BR", "U", "SMALL"]);
    const cleanNode = (node) => {
      if (node.nodeType === 3) return document.createTextNode(node.textContent);
      if (node.nodeType !== 1) return null;
      if (!allowedTags.has(node.tagName)) {
        const frag = document.createDocumentFragment();
        Array.from(node.childNodes).forEach(ch => {
          const c = cleanNode(ch);
          if (c) frag.appendChild(c);
        });
        return frag;
      }
      const el = document.createElement(node.tagName.toLowerCase());
      Array.from(node.childNodes).forEach(ch => {
        const c = cleanNode(ch);
        if (c) el.appendChild(c);
      });
      return el;
    };
    const out = document.createElement("div");
    Array.from(tpl.content.childNodes).forEach(ch => {
      const c = cleanNode(ch);
      if (c) out.appendChild(c);
    });
    return out.innerHTML;
  }
  return escapeHtml(raw);
}

window.DazzleUtils = { escapeHtml, sanitizeUrl, sanitizeRedirectUrl, sanitizeRichTextHtml };

// ---- Default Initial Data ----
const DEFAULT_PRODUCTS = [
  {
    id: 1,
    name: "Flower Pendant Necklace",
    price: 4990,
    oldPrice: 6990,
    category: "necklaces",
    rating: 4.8,
    reviews: 24,
    img: "product_flower_necklace.jpg",
    badges: ["bestseller"],
    inStock: true,
    sku: "DBD-NC-001",
    material: "18K Champagne Gold Vermeil & Natural Freshwater Pearl",
    dimensions: "Pendant 18mm x 18mm | Chain length: 42cm + 5cm extension",
    description: "An ode to blooming elegance, this Flower Pendant Necklace features delicately sculpted petals set with shimmering pavé accents, culminating in a radiant freshwater pearl at the center. Hand-crafted and finished in our signature 18K champagne gold vermeil.",
    variants: ["18K Champagne Gold", "Rose Gold Vermeil", "Sterling Silver"],
    colorVariants: [
      {
        color: "18K Champagne Gold",
        img: "product_flower_necklace.jpg",
        images: ["product_flower_necklace.jpg", "hero_necklace.jpg"]
      },
      {
        color: "Rose Gold Vermeil",
        img: "hero_necklace.jpg",
        images: ["hero_necklace.jpg", "featured_collection.jpg"]
      },
      {
        color: "Sterling Silver",
        img: "featured_collection.jpg",
        images: ["featured_collection.jpg", "product_flower_necklace.jpg"]
      }
    ],
    images: ["product_flower_necklace.jpg", "hero_necklace.jpg", "featured_collection.jpg"]
  },
  {
    id: 2,
    name: "Pearl Drop Earrings",
    price: 3990,
    oldPrice: 5990,
    category: "earrings",
    rating: 4.9,
    reviews: 18,
    img: "product_pearl_earrings.jpg",
    badges: ["new"],
    inStock: true,
    sku: "DBD-ER-002",
    material: "18K Gold Plated Brass & Grade-AAA Freshwater Pearls",
    dimensions: "Drop length: 32mm | Pearl diameter: 9mm",
    description: "Graceful and captivating, the Pearl Drop Earrings frame your features with luminous freshwater pearls suspended from delicate diamond-accented hoop huggies. Designed to move subtly with your every step.",
    variants: ["18K Champagne Gold", "Classic White Gold"],
    images: ["product_pearl_earrings.jpg", "featured_collection.jpg", "hero_necklace.jpg"]
  },
  {
    id: 3,
    name: "Delicate Chain Bracelet",
    price: 5990,
    oldPrice: 7490,
    category: "bracelets",
    rating: 4.7,
    reviews: 22,
    img: "product_bracelet.jpg",
    badges: [],
    inStock: true,
    sku: "DBD-BR-003",
    material: "18K Champagne Gold Vermeil over Sterling Silver",
    dimensions: "Length: 16cm + 3.5cm extender",
    description: "Subtle luxury for every day. Our Delicate Chain Bracelet features fine interlocking links interwoven with dainty droplet charms that catch the light from every angle. Perfect for wearing solo or layering.",
    variants: ["18K Champagne Gold", "Sterling Silver"],
    images: ["product_bracelet.jpg", "featured_collection.jpg", "product_ring.jpg"]
  },
  {
    id: 4,
    name: "Minimal Diamond Ring",
    price: 4690,
    oldPrice: 6690,
    category: "rings",
    rating: 4.6,
    reviews: 31,
    img: "product_ring.jpg",
    badges: ["sale"],
    inStock: true,
    sku: "DBD-RG-004",
    material: "18K Champagne Gold Vermeil & Solitaire Cubic Zirconia",
    dimensions: "Band width: 1.4mm | Solitaire: 4mm",
    description: "The epitome of refined modern minimalism. This ring showcases a solitary brilliant-cut solitaire set upon an ultra-slim champagne gold band. Designed for seamless stacking or understated everyday luxury.",
    variants: ["Size 6 (16.5mm)", "Size 7 (17.3mm)", "Size 8 (18.1mm)"],
    images: ["product_ring.jpg", "featured_collection.jpg", "product_bracelet.jpg"]
  },
  {
    id: 5,
    name: "Gold Hoop Earrings",
    price: 2990,
    oldPrice: 3990,
    category: "earrings",
    rating: 4.5,
    reviews: 15,
    img: "product_pearl_earrings.jpg",
    badges: [],
    inStock: true,
    sku: "DBD-ER-005",
    material: "18K Champagne Gold Vermeil",
    dimensions: "Diameter: 22mm | Thickness: 3mm",
    description: "Timeless classic hoops reimagined with a modern sculpted silhouette. Lightweight enough for effortless day-to-night styling with a secure hinge clasp.",
    variants: ["Small (18mm)", "Medium (22mm)", "Large (28mm)"],
    images: ["product_pearl_earrings.jpg", "hero_necklace.jpg", "featured_collection.jpg"]
  },
  {
    id: 6,
    name: "Star Pendant Necklace",
    price: 3490,
    oldPrice: 4990,
    category: "necklaces",
    rating: 4.7,
    reviews: 9,
    img: "product_flower_necklace.jpg",
    badges: ["new"],
    inStock: false,
    sku: "DBD-NC-006",
    material: "18K Champagne Gold Vermeil",
    dimensions: "Chain: 40cm + 5cm extension | Pendant: 12mm",
    description: "Dainty celestial motif adorned with fine micropavé stones on a slender cable chain. Adds a celestial glow to your collarbone.",
    variants: ["18K Champagne Gold", "Sterling Silver"],
    images: ["product_flower_necklace.jpg", "hero_necklace.jpg", "featured_collection.jpg"]
  },
  {
    id: 7,
    name: "Pearl Stud Earrings",
    price: 1990,
    oldPrice: 2990,
    category: "earrings",
    rating: 4.8,
    reviews: 42,
    img: "product_pearl_earrings.jpg",
    badges: ["bestseller"],
    inStock: true,
    sku: "DBD-ER-007",
    material: "Grade-AAA Freshwater Pearls & 18K Gold Posts",
    dimensions: "Diameter: 7mm",
    description: "Effortless everyday classic. Handpicked button-shape freshwater pearls mounted on hypo-allergenic titanium posts with secure butterfly backs.",
    variants: ["White Pearl", "Blush Pink Pearl"],
    images: ["product_pearl_earrings.jpg", "featured_collection.jpg", "product_flower_necklace.jpg"]
  },
  {
    id: 8,
    name: "Bangle Bracelet Set",
    price: 6990,
    oldPrice: 8990,
    category: "bracelets",
    rating: 4.4,
    reviews: 7,
    img: "product_bracelet.jpg",
    badges: ["offer"],
    inStock: true,
    sku: "DBD-BR-008",
    material: "18K Champagne Gold Vermeil",
    dimensions: "Inner diameter: 62mm (Medium)",
    description: "A harmonized stack of finely textured bangles, each offering a different facet of hand-carved polish and champagne luster.",
    variants: ["18K Champagne Gold", "Tricolor Gold Stack"],
    images: ["product_bracelet.jpg", "featured_collection.jpg", "product_ring.jpg"]
  }
];

const DEFAULT_CATEGORIES = [
  { id: "necklaces", name: "Necklaces", count: 12, img: "product_flower_necklace.jpg", desc: "Graceful necklaces and pendants" },
  { id: "earrings", name: "Earrings", count: 18, img: "product_pearl_earrings.jpg", desc: "Timeless pearl and gold drop earrings" },
  { id: "bracelets", name: "Bracelets", count: 8, img: "product_bracelet.jpg", desc: "Delicate chain and bangle bracelets" },
  { id: "rings", name: "Rings", count: 6, img: "product_ring.jpg", desc: "Understated luxury solitaire and stacking rings" }
];

const DEFAULT_REVIEWS = [];

const DEFAULT_OFFERS = {
  coupons: [
    { id: "c1", code: "DAZZLE10", title: "Welcome Privilege", discount: 10, type: "percent", minOrder: 1500, expiry: "2026-12-31", desc: "Receive 10% off your entire first purchase across all collections.", badge: "First Order", active: true },
    { id: "c2", code: "COMBO20", title: "Selected Combos", discount: 20, type: "percent", minOrder: 5000, expiry: "2026-12-31", desc: "Save 20% when you buy paired jewellery sets and matching duo sets.", badge: "Combo Deal", active: true },
    { id: "c3", code: "FREESHIP", title: "Complimentary Express", discount: 0, type: "free_shipping", minOrder: 2500, expiry: "2026-12-31", desc: "Complimentary express shipping across India with signature luxury box.", badge: "Complimentary", active: true },
    { id: "c_freedel", code: "FREEDEL", title: "Free Delivery", discount: 0, type: "free_delivery", minOrder: 0, expiry: "2030-12-31", desc: "Enjoy 100% complimentary delivery on your entire order.", badge: "Free Delivery", active: true }
  ],
  combos: [
    {
      id: "cb1",
      name: "The Bridal Set",
      discount: "30% OFF",
      price: 10990,
      oldPrice: 14970,
      img: "product_flower_necklace.jpg",
      category: "combos",
      sku: "DZ-CB-001",
      inStock: true,
      badges: ["combo", "offer"],
      description: "A curated bridal-ready trio pairing the signature Flower Pendant Necklace, Pearl Drop Earrings, and Delicate Chain Bracelet in warm 18K champagne gold.",
      items: ["Flower Pendant Necklace", "Pearl Drop Earrings", "Delicate Chain Bracelet"],
      itemIds: [1, 2, 3],
      images: ["product_flower_necklace.jpg", "product_pearl_earrings.jpg", "product_bracelet.jpg"]
    },
    {
      id: "cb2",
      name: "The Everyday Duo",
      discount: "20% OFF",
      price: 8540,
      oldPrice: 10680,
      img: "product_ring.jpg",
      category: "combos",
      sku: "DZ-CB-002",
      inStock: true,
      badges: ["combo", "offer"],
      description: "Effortless daily elegance combining the Minimal Diamond Ring with the Delicate Chain Bracelet for understated everyday layering.",
      items: ["Minimal Diamond Ring", "Delicate Chain Bracelet"],
      itemIds: [4, 3],
      images: ["product_ring.jpg", "product_bracelet.jpg"]
    },
    {
      id: "cb3",
      name: "The Gift Set",
      discount: "25% OFF",
      price: 6740,
      oldPrice: 8980,
      img: "product_pearl_earrings.jpg",
      category: "combos",
      sku: "DZ-CB-003",
      inStock: true,
      badges: ["combo", "offer"],
      description: "A thoughtful luxury gifting set featuring Pearl Drop Earrings and the Minimal Diamond Ring, presented with our signature gift box and keepsake card.",
      items: ["Pearl Drop Earrings", "Minimal Diamond Ring", "Premium Gift Box & Card"],
      itemIds: [2, 4],
      images: ["product_pearl_earrings.jpg", "product_ring.jpg"]
    }
  ]
};

const DEFAULT_HOMEPAGE = {
  announcement: {
    enabled: true,
    text: "Free shipping on orders above ₹1499 | Use code DAZZLE10 for 10% off",
    linkText: "View Offers →",
    linkUrl: "offers.html"
  },
  hero: {
    enabled: true,
    tag: "✦ New Collection 2025",
    title: "Jewellery That <em>Tells</em><br>Your Story",
    desc: "Discover pieces made to be remembered. Crafted with love, worn with grace.",
    btn1Text: "Shop Collection →",
    btn1Url: "shop.html",
    btn2Text: "View Offers",
    btn2Url: "offers.html",
    bgImg: "hero_necklace.jpg"
  },
  categories: {
    enabled: true,
    tag: "Shop by Category",
    title: "Find Your Perfect Piece"
  },
  newArrivals: {
    enabled: true,
    tag: "Just Arrived",
    title: "New Arrivals",
    count: 4
  },
  featured: {
    enabled: true,
    tag: "Our Featured Collection",
    title: "Grace in <em>Every</em> Detail",
    desc: "Thoughtfully designed, beautifully crafted — our collection brings elegance to your everyday and special moments. Each piece tells a story of timeless beauty.",
    img: "featured_collection.jpg",
    btnText: "Explore Collection →",
    btnUrl: "shop.html",
    stat1Num: "500+",
    stat1Label: "Happy Customers",
    stat2Num: "50+",
    stat2Label: "Unique Designs",
    stat3Num: "4.8★",
    stat3Label: "Avg. Rating"
  },
  whyChooseUs: {
    enabled: true,
    tag: "Why Choose Us",
    title: "The Dazzle Difference",
    subtitle: "Thoughtfully chosen, beautifully packed, and delivered with care.",
    items: [
      { icon: "fa-gem", title: "Premium Quality", desc: "Each piece crafted with the finest materials and meticulous attention to detail." },
      { icon: "fa-palette", title: "Curated Designs", desc: "Timeless, elegant designs that pair beautifully with any occasion or style." },
      { icon: "fa-gift", title: "Gift-Ready Packaging", desc: "Want to gift it to someone special? Let us know while placing your order, and we'll prepare it in beautiful gift-ready packaging." },
      { icon: "fa-truck-fast", title: "Secure & Careful Delivery", desc: "Every piece is carefully packed and secured to reach you safely and beautifully." }
    ]
  },
  reviewsSection: {
    enabled: true,
    tag: "Customer Love",
    title: "What Our Customers Say"
  },
  instagram: {
    enabled: true,
    tag: "Follow Our Journey",
    handle: "@dazzle.by.dua",
    subtitle: "Share your Dazzle moments with us",
    images: ["product_flower_necklace.jpg", "product_pearl_earrings.jpg", "product_bracelet.jpg", "product_ring.jpg"]
  },
  footer: {
    enabled: true,
    tagline: "Timeless pieces, crafted with love.<br>For your most beautiful moments.",
    copyright: "© 2025 Dazzle by Dua. All rights reserved."
  }
};

const DEFAULT_ORDERS = [
  {
    id: "DBD-2025-001",
    customer: "Ayesha Khan",
    email: "ayesha.k@example.com",
    phone: "+91 98765 43210",
    date: "10 Jan 2025",
    total: 8980,
    status: "Delivered",
    paymentMethod: "UPI / Online",
    address: "Flat 402, Sea Green Apts, Bandra West, Mumbai, MH 400050",
    items: [
      { id: 1, name: "Flower Pendant Necklace", price: 4990, qty: 1, variant: "Champagne Gold", img: "product_flower_necklace.jpg" },
      { id: 2, name: "Pearl Drop Earrings", price: 3990, qty: 1, variant: "Gold", img: "product_pearl_earrings.jpg" }
    ]
  },
  {
    id: "DBD-2025-002",
    customer: "Priya Sharma",
    email: "priya.s@example.com",
    phone: "+91 98123 45678",
    date: "18 Mar 2025",
    total: 5990,
    status: "Shipped",
    paymentMethod: "Credit Card",
    address: "74 Silver Birch, Indiranagar, Bengaluru, KA 560038",
    items: [
      { id: 3, name: "Delicate Chain Bracelet", price: 5990, qty: 1, variant: "Gold", img: "product_bracelet.jpg" }
    ]
  },
  {
    id: "DBD-2025-003",
    customer: "Fatima Zahra",
    email: "fatima.z@example.com",
    phone: "+91 97654 32109",
    date: "25 Sep 2025",
    total: 4690,
    status: "Processing",
    paymentMethod: "Cash on Delivery",
    address: "12 Gulmohar Lane, Jubilee Hills, Hyderabad, TS 500033",
    items: [
      { id: 4, name: "Minimal Diamond Ring", price: 4690, qty: 1, variant: "Size 7", img: "product_ring.jpg" }
    ]
  }
];

const DEFAULT_SETTINGS = {
  siteName: "Dazzle by Dua",
  tagline: "Fine Jewellery",
  email: "duasalam021@gmail.com",
  phone: "+91 63091 39498",
  address: "Shop 4, Luxury Arcade, Bandra West, Mumbai, MH 400050",
  currency: "₹",
  freeShippingThreshold: 2500,
  logoText: "Dazzle by Dua",
  maintenanceMode: false,
  maintenanceTemplate: "default",
  maintenanceCustomMessage: null,
  social: {
    instagram: "https://instagram.com/dazzle.by.dua",
    whatsapp: "https://wa.me/916309139498",
    pinterest: "#",
    facebook: "#"
  }
};

const DEFAULT_NAVIGATION = {
  header: [
    { name: "Home", href: "index.html" },
    { name: "Shop", href: "shop.html" },
    { name: "Offers", href: "offers.html" },
    { name: "My Orders", href: "orders.html" },
    { name: "Wishlist", href: "wishlist.html" },
    { name: "Contact", href: "contact.html" }
  ],
  footerQuick: [
    { name: "Home", href: "index.html" },
    { name: "Shop", href: "shop.html" },
    { name: "Offers & Combos", href: "offers.html" },
    { name: "Contact Us", href: "contact.html" },
    { name: "My Orders", href: "orders.html" },
    { name: "Wishlist", href: "wishlist.html" }
  ],
  footerCare: [
    { name: "Shipping Info", href: "shipping.html" },
    { name: "Returns & Refunds", href: "returns.html" },
    { name: "Privacy Policy", href: "privacy-policy.html" },
    { name: "Terms & Conditions", href: "terms.html" },
    { name: "FAQs", href: "faqs.html" }
  ]
};

// ---- Centralized Data Store API ----
window.DazzleStore = window.DazzleStore || {

  API_BASE_URL: API_BASE_URL,

  _getCsrfToken() {
    try {
      if (window.AdminAuth && typeof window.AdminAuth.getCsrfToken === "function") {
        const t = window.AdminAuth.getCsrfToken();
        if (t) return t;
      }
      if (window.DazzleApi && window.DazzleApi.security) {
        const t = window.DazzleApi.security.getCsrfToken();
        if (t) return t;
      }
      return sessionStorage.getItem("dazzle_csrf_token") || null;
    } catch (e) {
      return null;
    }
  },

  _isAdminContext() {
    try {
      const path = (window.location && window.location.pathname ? window.location.pathname : "").toLowerCase();
      return path.includes("/admin") || !!(window.AdminAuth && typeof window.AdminAuth.ensureCsrfToken === "function");
    } catch (e) {
      return false;
    }
  },

  _setCsrfToken(token) {
    try {
      if (this._isAdminContext() && window.AdminAuth && typeof window.AdminAuth.setCsrfToken === "function") {
        window.AdminAuth.setCsrfToken(token);
      }
      if (window.DazzleApi && window.DazzleApi.security && typeof window.DazzleApi.security.setCsrfToken === "function") {
        window.DazzleApi.security.setCsrfToken(token);
      }
      if (token) {
        sessionStorage.setItem("dazzle_csrf_token", String(token));
      } else {
        sessionStorage.removeItem("dazzle_csrf_token");
      }
    } catch (e) {}
  },

  async _ensureCsrfToken(forceRefresh = false) {
    const isAdmin = this._isAdminContext();
    if (isAdmin && window.AdminAuth && typeof window.AdminAuth.ensureCsrfToken === "function") {
      return await window.AdminAuth.ensureCsrfToken(forceRefresh);
    }
    if (!forceRefresh) {
      const existing = this._getCsrfToken();
      if (existing) return existing;
    }
    if (this._csrfRefreshPromise) {
      return this._csrfRefreshPromise;
    }
    const scope = isAdmin ? "admin" : "customer";
    this._csrfRefreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/csrf?scope=${scope}`, {
          method: "GET",
          credentials: "include",
          cache: "no-store"
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data && data.csrf_token) {
            this._setCsrfToken(data.csrf_token);
            return data.csrf_token;
          }
        }
      } catch (e) {}
      return forceRefresh ? null : this._getCsrfToken();
    })();
    try {
      return await this._csrfRefreshPromise;
    } finally {
      this._csrfRefreshPromise = null;
    }
  },

  _getAuthHeader() {
    // Strip any stale JWT tokens from JS storage so long-lived tokens are never left exposed;
    // actual authentication uses HttpOnly cookies sent automatically via credentials: "include".
    try {
      for (const key of ["dazzle_customer_session", "dazzle_admin_session"]) {
        for (const store of [sessionStorage, localStorage]) {
          const raw = store.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && Object.prototype.hasOwnProperty.call(parsed, "token")) {
              delete parsed.token;
              store.setItem(key, JSON.stringify(parsed));
            }
          }
        }
      }
    } catch (e) {}
    return {};
  },

  async _api(endpoint, method = "GET", body = null, extraHeaders = {}) {
    if (window.DazzleApi && window.DazzleApi.security && typeof window.DazzleApi.security.migrateLegacySessions === "function") {
      await window.DazzleApi.security.migrateLegacySessions();
    }
    const upperMethod = String(method || "GET").toUpperCase();
    const isMutation = upperMethod === "POST" || upperMethod === "PUT" || upperMethod === "PATCH" || upperMethod === "DELETE";
    const headers = {
      "Content-Type": "application/json",
      "X-Auth-Mode": "cookie",
      ...(extraHeaders || {})
    };
    if (isMutation) {
      const csrfTok = await this._ensureCsrfToken(false);
      if (csrfTok) headers["X-CSRF-Token"] = csrfTok;
    }
    const options = {
      method: upperMethod,
      credentials: "include",
      headers
    };
    if (body) {
      options.body = JSON.stringify(body);
    }
    let res = await fetch(`${API_BASE_URL}${endpoint}`, options);
    let parsedErr = null;
    if (!res.ok && res.status === 403 && isMutation) {
      parsedErr = await res.json().catch(() => null);
      const errDetail = parsedErr && (parsedErr.detail || parsedErr.message) ? String(parsedErr.detail || parsedErr.message) : "";
      if (/csrf/i.test(errDetail)) {
        const freshCsrf = await this._ensureCsrfToken(true);
        if (freshCsrf) {
          headers["X-CSRF-Token"] = freshCsrf;
          options.headers = headers;
          res = await fetch(`${API_BASE_URL}${endpoint}`, options);
          parsedErr = null;
        }
      }
    }
    if (!res.ok) {
      let errorMsg = `API request ${upperMethod} ${endpoint} failed with status ${res.status}`;
      try {
        const errJson = parsedErr || await res.json();
        if (errJson && (errJson.detail || errJson.message)) {
          errorMsg = errJson.detail || errJson.message;
        }
      } catch (e) {}

      if (res.status === 401) {
        console.warn("Admin session unauthorized or expired:", errorMsg);
        if (window.location.pathname.includes("/admin") && !window.location.pathname.includes("login")) {
          localStorage.removeItem("dazzle_admin_session");
          sessionStorage.removeItem("dazzle_admin_session");
          try { sessionStorage.removeItem("dazzle_csrf_token"); } catch (e) {}
          alert("Admin session expired. Please sign in again.");
          window.location.replace("login.html?expired=1");
        }
      }
      const apiErr = new Error(errorMsg);
      apiErr.status = res.status;
      throw apiErr;
    }
    const jsonRes = await res.json();
    if (jsonRes && jsonRes.csrf_token) {
      this._setCsrfToken(jsonRes.csrf_token);
    }
    return jsonRes;
  },

  _productsFetchPromise: null,
  _syncPromise: null,
  _productsLastSyncedAt: 0,

  _productsUrl(path = "/api/products") {
    const cleanPath = String(path || "/api/products");
    const sep = cleanPath.includes("?") ? "&" : "?";
    return `${API_BASE_URL}${cleanPath}${sep}_t=${Date.now()}`;
  },

  async _fetchJsonWithRetry(urlOrFn, opts = {}) {
    const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 15000;
    const maxRetries = Number.isInteger(opts.maxRetries) ? opts.maxRetries : 2;
    const retryDelayMs = Number(opts.retryDelayMs) > 0 ? Number(opts.retryDelayMs) : 800;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      let timer = null;
      let controller = null;
      try {
        const targetUrl = typeof urlOrFn === "function" ? urlOrFn() : urlOrFn;
        const fetchOpts = { cache: "no-store" };
        if (typeof AbortController !== "undefined") {
          controller = new AbortController();
          fetchOpts.signal = controller.signal;
          timer = setTimeout(() => controller.abort(), timeoutMs);
        }
        const res = await fetch(targetUrl, fetchOpts);
        if (res && res.ok) {
          return await res.json();
        }
        const status = res ? Number(res.status) : 0;
        if (status >= 400 && status < 500 && status !== 429) {
          return null;
        }
      } catch (err) {
        // Retry on Render cold starts, transient network errors, or timeouts
      } finally {
        if (timer) clearTimeout(timer);
      }

      if (attempt < maxRetries) {
        const delay = retryDelayMs * (attempt + 1);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    return null;
  },

  async fetchFreshProducts(options = {}) {
    if (this._productsFetchPromise && !options.forceNewAttempt) {
      return this._productsFetchPromise;
    }

    const promise = (async () => {
      const freshProducts = await this._fetchJsonWithRetry(
        () => this._productsUrl("/api/products"),
        {
          timeoutMs: options.timeoutMs || 15000,
          maxRetries: options.maxRetries !== undefined ? options.maxRetries : 2,
          retryDelayMs: options.retryDelayMs || 800
        }
      );

      if (Array.isArray(freshProducts)) {
        this._set(this.KEYS.PRODUCTS, freshProducts);
        this._productsLastSyncedAt = Date.now();
        if (typeof window !== "undefined") {
          window._dazzleProductsSynced = true;
          window._dazzleSyncDone = true;
        }
        this.refreshCartItemsFromCatalog();
        if (typeof window !== "undefined" && typeof window.refreshStorefrontUI === "function") {
          window.refreshStorefrontUI({ fromBackgroundProductSync: true });
        }
        return freshProducts;
      }
      if (typeof window !== "undefined" && window._dazzleProductsSynced === undefined) {
        window._dazzleProductsSynced = false;
      }
      return null;
    })().finally(() => {
      if (this._productsFetchPromise === promise) {
        this._productsFetchPromise = null;
      }
    });

    this._productsFetchPromise = promise;
    return promise;
  },

  async syncFromBackend(options = {}) {
    if (this._syncPromise && !options.force) {
      return this._syncPromise;
    }

    const syncRun = (async () => {
      try {
        const [prods, cats, revs, offs, hp, sets, nav, pgs, ords] = await Promise.allSettled([
          this.fetchFreshProducts(options),
          this._fetchJsonWithRetry(`${API_BASE_URL}/api/categories`, { timeoutMs: 12000, maxRetries: 1 }),
          this._fetchJsonWithRetry(`${API_BASE_URL}/api/reviews`, { timeoutMs: 12000, maxRetries: 1 }),
          this._fetchJsonWithRetry(`${API_BASE_URL}/api/offers`, { timeoutMs: 12000, maxRetries: 1 }),
          this._fetchJsonWithRetry(`${API_BASE_URL}/api/homepage`, { timeoutMs: 12000, maxRetries: 1 }),
          this._fetchJsonWithRetry(`${API_BASE_URL}/api/settings?_t=${Date.now()}`, { timeoutMs: 12000, maxRetries: 1 }),
          this._fetchJsonWithRetry(`${API_BASE_URL}/api/navigation`, { timeoutMs: 12000, maxRetries: 1 }),
          this._fetchJsonWithRetry(`${API_BASE_URL}/api/pages`, { timeoutMs: 12000, maxRetries: 1 }),
          Promise.resolve(null), // /api/orders is admin-only; customer orders use GET /api/customer/orders instead
        ]);

        const prodsOk = prods.status === "fulfilled" && Array.isArray(prods.value);
        if (prodsOk) {
          this._set(this.KEYS.PRODUCTS, prods.value);
        }
        const catsOk = cats.status === "fulfilled" && Array.isArray(cats.value);
        if (catsOk) {
          this._set(this.KEYS.CATEGORIES, cats.value);
        }
        if (revs.status === "fulfilled" && Array.isArray(revs.value)) {
          const fakeNames = ["Ayesha K.", "Priya M.", "Nadia R.", "Sarah L.", "Fatima Z.", "Maha B."];
          const realRevs = revs.value.filter(r => !fakeNames.includes(r.name));
          this._set(this.KEYS.REVIEWS, realRevs);
        }
        if (offs.status === "fulfilled" && offs.value) {
          this._set(this.KEYS.OFFERS, offs.value);
        }
        if (hp.status === "fulfilled" && hp.value) {
          this._set(this.KEYS.HOMEPAGE, hp.value);
        }
        if (sets.status === "fulfilled" && sets.value) {
          this._set(this.KEYS.SETTINGS, sets.value);
          if (typeof window !== "undefined" && !this._isAdminContext() && window.DazzleMaintenance && typeof window.DazzleMaintenance.applyStatus === "function") {
            window.DazzleMaintenance.applyStatus(Boolean(sets.value.maintenanceMode), sets.value);
          }
        }
        if (nav.status === "fulfilled" && nav.value) {
          this._set(this.KEYS.NAVIGATION, nav.value);
        }
        if (pgs.status === "fulfilled" && pgs.value) {
          this._set(this.KEYS.PAGES, pgs.value);
        }
        if (ords.status === "fulfilled" && Array.isArray(ords.value)) {
          this._set(this.KEYS.ORDERS, ords.value);
        }
        if (typeof window !== "undefined") {
          window._dazzleProductsSynced = Boolean(prodsOk || window._dazzleProductsSynced);
          window._dazzleSyncDone = Boolean(prodsOk || catsOk);
        }
        this.refreshCartItemsFromCatalog();
        return Boolean(prodsOk || catsOk);
      } catch (err) {
        console.warn("DazzleStore background sync error:", err);
        return false;
      }
    })().finally(() => {
      if (this._syncPromise === syncRun) {
        this._syncPromise = null;
      }
    });

    this._syncPromise = syncRun;
    return syncRun;
  },

  KEYS: {
    PRODUCTS: "dazzle_products",
    CATEGORIES: "dazzle_categories",
    REVIEWS: "dazzle_reviews",
    OFFERS: "dazzle_offers",
    HOMEPAGE: "dazzle_homepage",
    ORDERS: "dazzle_orders",
    SETTINGS: "dazzle_settings",
    NAVIGATION: "dazzle_navigation",
    PAGES: "dazzle_pages"
  },

  _get(key, fallback) {
    try {
      const data = localStorage.getItem(key);
      if (data === null) {
        localStorage.setItem(key, JSON.stringify(fallback));
        return JSON.parse(JSON.stringify(fallback));
      }
      return JSON.parse(data);
    } catch (e) {
      console.warn("DazzleStore error reading " + key, e);
      return fallback;
    }
  },

  _set(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
      console.error("DazzleStore error writing " + key, e);
    }
  },

  // Products
  getProducts() {
    return this._get(this.KEYS.PRODUCTS, DEFAULT_PRODUCTS);
  },
  saveProducts(arr) {
    this._set(this.KEYS.PRODUCTS, arr);
  },
  getProductById(id) {
    if (id === null || id === undefined || id === "") return undefined;
    const raw = String(id).trim();
    const prods = this.getProducts();
    const isNumeric = /^\d+$/.test(raw);
    return prods.find(p => String(p.id) === raw || (isNumeric && Number(p.id) === Number(raw)));
  },
  _getFirstProductImage(p) {
    if (!p || typeof p !== "object") return "";
    let displayImg = typeof p.img === "string" ? p.img.trim() : "";
    const isDefaultLocal = !displayImg || displayImg === "product_flower_necklace.jpg" || displayImg === "product_pearl_earrings.jpg";
    if ((isDefaultLocal || !displayImg.startsWith("http")) && Array.isArray(p.images) && p.images.length) {
      const cloudImg = p.images.find(im => typeof im === "string" && /^https?:\/\//i.test(im.trim()));
      if (cloudImg) {
        displayImg = cloudImg.trim();
      } else if (typeof p.images[0] === "string" && p.images[0].trim()) {
        displayImg = p.images[0].trim();
      }
    }
    return sanitizeUrl(displayImg, "");
  },
  _findMatchingProductForComboItem(itemName, preferredId = null, options = {}) {
    const { allowPreferredWithoutNameCheck = true, excludedProductIds = null } = options;
    const prods = this.getProducts();
    const norm = String(itemName || "").trim().toLowerCase();

    // 1. Exact case-insensitive product name match always wins
    if (norm) {
      const exact = prods.find(p => String(p.name || "").trim().toLowerCase() === norm);
      if (exact) return exact;
    }

    // 2. Check preferredId only when aligned or when the product name matches itemName
    if (preferredId !== null && preferredId !== undefined && preferredId !== "") {
      const byId = this.getProductById(preferredId);
      if (byId) {
        const byIdName = String(byId.name || "").trim().toLowerCase();
        const isAlreadyExactElsewhere = byIdName !== norm && excludedProductIds && excludedProductIds.has(String(byId.id));
        const nameRelated = !norm || byIdName === norm || (!isAlreadyExactElsewhere && norm.length >= 4 && (byIdName.includes(norm) || norm.includes(byIdName)));
        if (allowPreferredWithoutNameCheck || nameRelated) {
          return byId;
        }
      }
    }

    // 3. Fuzzy substring fallback only for sufficiently specific names (>= 4 chars)
    //    and skip products already explicitly included elsewhere in the combo
    if (!norm || norm.length < 4) return null;
    return prods.find(p => {
      if (excludedProductIds && excludedProductIds.has(String(p.id))) return false;
      const pn = String(p.name || "").trim().toLowerCase();
      return pn && (pn.includes(norm) || norm.includes(pn));
    }) || null;
  },
  resolveComboComponents(cb) {
    if (!cb || typeof cb !== "object") return [];
    const itemsList = Array.isArray(cb.items) ? cb.items : [];
    const rawImages = Array.isArray(cb.images) ? cb.images : [];
    const rawItemIds = Array.isArray(cb.itemIds) ? cb.itemIds : [];
    const alignedIds = rawItemIds.length === itemsList.length;

    // Collect IDs of products matched by exact name so generic text items don't duplicate them
    const prods = this.getProducts();
    const exactMatchedIds = new Set();
    itemsList.forEach(itemName => {
      const norm = String(itemName || "").trim().toLowerCase();
      if (!norm) return;
      const exact = prods.find(p => String(p.name || "").trim().toLowerCase() === norm);
      if (exact && exact.id !== undefined && exact.id !== null) {
        exactMatchedIds.add(String(exact.id));
      }
    });

    const matchedList = itemsList.map((itemName, idx) =>
      this._findMatchingProductForComboItem(itemName, rawItemIds[idx], {
        allowPreferredWithoutNameCheck: alignedIds,
        excludedProductIds: exactMatchedIds
      })
    );

    const usedProductImages = new Set();
    matchedList.forEach(m => {
      if (m) {
        const firstImg = this._getFirstProductImage(m);
        if (firstImg) usedProductImages.add(firstImg);
      }
    });

    return itemsList.map((itemName, idx) => {
      const matched = matchedList[idx];
      const rawSlotImg = typeof rawImages[idx] === "string" ? sanitizeUrl(rawImages[idx].trim(), "") : "";
      let resolvedImg = "";
      if (matched) {
        // Strictly use the 1st/primary image of the matched product
        resolvedImg = this._getFirstProductImage(matched) || rawSlotImg || "product_flower_necklace.jpg";
      } else if (rawSlotImg && !usedProductImages.has(rawSlotImg)) {
        resolvedImg = rawSlotImg;
      }
      const isGiftPackaging = !matched && !resolvedImg && /gift|box|card|pouch|packaging/i.test(String(itemName || ""));
      return {
        name: String(itemName || "").trim() || (matched ? matched.name : "Jewellery Piece"),
        img: resolvedImg || (isGiftPackaging ? "" : "product_flower_necklace.jpg"),
        product: matched || null,
        productId: matched ? matched.id : null,
        isGiftPackaging
      };
    });
  },
  normalizeComboAsProduct(cb) {
    if (!cb || typeof cb !== "object") return null;
    const comboId = String(cb.id || "").trim();
    if (!comboId) return null;
    const components = this.resolveComboComponents(cb);
    const componentOutOfStock = components.some(c =>
      c.product && (c.product.inStock === false || (typeof c.product.stock === "number" && c.product.stock <= 0))
    );
    const comboInStock = cb.inStock !== false && !(typeof cb.stock === "number" && cb.stock <= 0) && !componentOutOfStock;
    const sellingPrice = Number(cb.price) || 0;
    const oldPrice = Number(cb.oldPrice) || 0;
    let discountLabel = cb.discount ? String(cb.discount).trim() : "";
    if (!discountLabel && oldPrice > sellingPrice && oldPrice > 0) {
      const pct = Math.round(((oldPrice - sellingPrice) / oldPrice) * 100);
      if (pct > 0) discountLabel = `${pct}% OFF`;
    }
    const gallery = [];
    const addUniqueImg = (u) => {
      const safe = sanitizeUrl(u, "");
      if (safe && !gallery.includes(safe)) gallery.push(safe);
    };
    components.forEach(c => { if (c.img && !c.isGiftPackaging) addUniqueImg(c.img); });
    if (gallery.length === 0) {
      if (cb.img) addUniqueImg(cb.img);
      (Array.isArray(cb.images) ? cb.images : []).forEach(addUniqueImg);
    }
    const mainImg = gallery[0] || sanitizeUrl(cb.img, "product_flower_necklace.jpg") || "product_flower_necklace.jpg";
    const itemsList = Array.isArray(cb.items) ? cb.items.filter(Boolean) : [];
    const desc = (cb.description && String(cb.description).trim())
      ? String(cb.description).trim()
      : `Curated luxury jewellery combo set including ${itemsList.join(", ")}. Individually packed in Dazzle by Dua's signature box.`;
    return {
      ...cb,
      id: comboId,
      isCombo: true,
      category: cb.category || "combos",
      sku: cb.sku || `DZ-CB-${comboId.toUpperCase()}`,
      name: cb.name || "Jewellery Combo",
      price: sellingPrice,
      oldPrice,
      discount: discountLabel,
      img: mainImg,
      images: gallery.length ? gallery : [mainImg],
      items: itemsList,
      comboItems: itemsList,
      components,
      itemIds: components.map(c => c.productId).filter(id => id !== null && id !== undefined),
      inStock: comboInStock,
      stock: typeof cb.stock === "number" ? cb.stock : undefined,
      badges: Array.isArray(cb.badges) && cb.badges.length ? cb.badges : ["combo", "offer"],
      description: desc,
      rating: Number(cb.rating) || 5,
      reviews: Number(cb.reviews) || 0,
      variants: Array.isArray(cb.variants) ? cb.variants : []
    };
  },
  getCombos() {
    const offs = this.getOffers();
    const list = (offs && Array.isArray(offs.combos)) ? offs.combos : [];
    return list.map(cb => this.normalizeComboAsProduct(cb)).filter(Boolean);
  },
  getComboById(id) {
    if (id === null || id === undefined || id === "") return undefined;
    const raw = String(id).trim();
    const offs = this.getOffers();
    const list = (offs && Array.isArray(offs.combos)) ? offs.combos : [];
    const found = list.find(c => String(c.id).trim() === raw);
    return found ? this.normalizeComboAsProduct(found) : undefined;
  },
  getCatalogItemById(id) {
    return this.getProductById(id) || this.getComboById(id);
  },
  refreshCartItemsFromCatalog() {
    if (typeof state === "undefined" || !Array.isArray(state.cart) || state.cart.length === 0) return false;
    let changed = false;
    state.cart = state.cart.map(item => {
      const catalogItem = this.getCatalogItemById(item.id);
      if (!catalogItem) return item;
      const updated = {
        ...item,
        id: catalogItem.id,
        name: catalogItem.name,
        price: Number(catalogItem.price) || item.price,
        oldPrice: Number(catalogItem.oldPrice) || 0,
        discount: catalogItem.discount || item.discount || "",
        category: catalogItem.category || item.category,
        inStock: catalogItem.inStock !== false,
        isCombo: Boolean(catalogItem.isCombo),
        comboItems: catalogItem.isCombo ? (catalogItem.comboItems || catalogItem.items || []) : undefined,
        itemIds: catalogItem.isCombo && Array.isArray(catalogItem.itemIds) ? catalogItem.itemIds : undefined,
        img: (!item.variant && catalogItem.img) ? catalogItem.img : (item.img || catalogItem.img)
      };
      if (
        updated.price !== item.price ||
        updated.name !== item.name ||
        updated.inStock !== item.inStock ||
        updated.isCombo !== item.isCombo ||
        updated.img !== item.img
      ) {
        changed = true;
      }
      return updated;
    });
    if (changed && typeof saveState === "function") {
      saveState();
      if (typeof updateNavBadges === "function") updateNavBadges();
    }
    return changed;
  },
  async addProduct(product) {
    const res = await this._api('/api/products', 'POST', product);
    try {
      const live = await this._fetchJsonWithRetry(() => this._productsUrl('/api/products'), { maxRetries: 1, timeoutMs: 12000 });
      if (Array.isArray(live)) {
        this.saveProducts(live);
        return res;
      }
    } catch (e) {}
    const prods = this.getProducts().filter(p => p.id !== res.id);
    prods.unshift(res);
    this.saveProducts(prods);
    return res;
  },
  async updateProduct(id, updates) {
    const numId = parseInt(id, 10) || id;
    const res = await this._api(`/api/products/${numId}`, 'PUT', updates);
    try {
      const live = await this._fetchJsonWithRetry(() => this._productsUrl('/api/products'), { maxRetries: 1, timeoutMs: 12000 });
      if (Array.isArray(live)) {
        this.saveProducts(live);
        return res;
      }
    } catch (e) {}
    const prods = this.getProducts();
    const idx = prods.findIndex(p => p.id === parseInt(id, 10) || String(p.id) === String(id));
    if (idx >= 0) {
      prods[idx] = res;
      this.saveProducts(prods);
    }
    return res;
  },
  async toggleStock(id, inStock) {
    const numId = parseInt(id, 10) || id;
    const res = await this._api(`/api/products/${numId}/stock`, 'PATCH', { inStock });
    try {
      const live = await this._fetchJsonWithRetry(() => this._productsUrl('/api/products'), { maxRetries: 1, timeoutMs: 12000 });
      if (Array.isArray(live)) {
        this.saveProducts(live);
        return res;
      }
    } catch (e) {}
    const prods = this.getProducts();
    const idx = prods.findIndex(p => p.id === parseInt(id, 10) || String(p.id) === String(id));
    if (idx >= 0) {
      prods[idx].inStock = inStock;
      this.saveProducts(prods);
    }
    return res;
  },
  async deleteProduct(id) {
    const numId = parseInt(id, 10) || id;
    await this._api(`/api/products/${numId}`, 'DELETE');
    try {
      const live = await this._fetchJsonWithRetry(() => this._productsUrl('/api/products'), { maxRetries: 1, timeoutMs: 12000 });
      if (Array.isArray(live)) {
        this.saveProducts(live);
        return true;
      }
    } catch (e) {}
    let prods = this.getProducts().filter(p => p.id !== parseInt(id, 10) && String(p.id) !== String(id));
    this.saveProducts(prods);
    return true;
  },

  // Backwards compatibility for PRODUCT_DETAILS map
  getProductDetails() {
    const prods = this.getProducts();
    const map = {};
    prods.forEach(p => {
      map[p.id] = {
        description: p.description || "An iconic piece from Dazzle by Dua crafted with timeless grace.",
        material: p.material || "18K Champagne Gold Vermeil",
        dimensions: p.dimensions || "Standard Fine Jewellery Sizing",
        sku: p.sku || `DBD-${p.id}`,
        variants: p.variants || ["18K Champagne Gold"],
        images: p.images && p.images.length ? p.images : [p.img, "featured_collection.jpg"]
      };
    });
    return map;
  },
  saveProductDetails(map) {
    const prods = this.getProducts();
    let changed = false;
    prods.forEach(p => {
      if (map[p.id]) {
        Object.assign(p, map[p.id]);
        changed = true;
      }
    });
    if (changed) this.saveProducts(prods);
  },

  // Categories
  getCategories() {
    return this._get(this.KEYS.CATEGORIES, DEFAULT_CATEGORIES);
  },
  saveCategories(arr) {
    this._set(this.KEYS.CATEGORIES, arr);
  },
  async addCategory(cat) {
    const res = await this._api('/api/categories', 'POST', cat);
    try {
      const live = await fetch(`${API_BASE_URL}/api/categories`).then(r => r.ok ? r.json() : null);
      if (Array.isArray(live)) {
        this.saveCategories(live);
        return res;
      }
    } catch (e) {}
    const list = this.getCategories().filter(c => c.id !== res.id);
    list.push(res);
    this.saveCategories(list);
    return res;
  },
  async updateCategory(id, updates) {
    const res = await this._api(`/api/categories/${id}`, 'PUT', updates);
    try {
      const live = await fetch(`${API_BASE_URL}/api/categories`).then(r => r.ok ? r.json() : null);
      if (Array.isArray(live)) {
        this.saveCategories(live);
        return res;
      }
    } catch (e) {}
    const list = this.getCategories();
    const idx = list.findIndex(c => c.id === id);
    if (idx >= 0) {
      list[idx] = res;
      this.saveCategories(list);
    }
    return res;
  },
  async deleteCategory(id) {
    await this._api(`/api/categories/${id}`, 'DELETE');
    try {
      const live = await fetch(`${API_BASE_URL}/api/categories`).then(r => r.ok ? r.json() : null);
      if (Array.isArray(live)) {
        this.saveCategories(live);
        return true;
      }
    } catch (e) {}
    let list = this.getCategories().filter(c => c.id !== id);
    this.saveCategories(list);
    return true;
  },

  // Reviews
  getReviews() {
    let list = this._get(this.KEYS.REVIEWS, DEFAULT_REVIEWS);
    const fakeNames = ["Ayesha K.", "Priya M.", "Nadia R.", "Sarah L.", "Fatima Z.", "Maha B."];
    if (Array.isArray(list) && list.some(r => fakeNames.includes(r.name))) {
      list = list.filter(r => !fakeNames.includes(r.name));
      this.saveReviews(list);
    }
    return list;
  },
  saveReviews(arr) {
    this._set(this.KEYS.REVIEWS, arr);
  },
  async addReview(r) {
    const newRev = {
      id: r.id || Date.now(),
      name: r.name || "Customer",
      product: r.product || "General",
      rating: Number(r.rating) || 5,
      text: r.text || "",
      date: r.date || new Date().toLocaleDateString("en-GB", { day: 'numeric', month: 'short', year: 'numeric' }),
      verified: r.verified !== false,
      approved: r.approved !== false
    };
    let list = this.getReviews().filter(item => item.id !== newRev.id);
    list.unshift(newRev);
    this.saveReviews(list);

    try {
      const res = await this._api('/api/reviews', 'POST', newRev);
      if (res && res.id) {
        const idx = list.findIndex(item => item.id === newRev.id);
        if (idx >= 0) {
          list[idx] = Object.assign(newRev, res);
          this.saveReviews(list);
        }
      }
    } catch (e) {
      console.warn("Could not sync review to backend:", e);
    }
    return newRev;
  },
  async updateReview(id, updates) {
    const numId = parseInt(id, 10) || id;
    let res = null;
    if (Object.keys(updates).length === 1 && typeof updates.approved === "boolean") {
      res = await this._api(`/api/reviews/${numId}/status`, 'PATCH', { approved: updates.approved });
    } else {
      res = await this._api(`/api/reviews/${numId}`, 'PUT', updates);
    }
    try {
      const live = await fetch(`${API_BASE_URL}/api/reviews`).then(r => r.ok ? r.json() : null);
      if (Array.isArray(live)) {
        this.saveReviews(live);
        return res;
      }
    } catch (e) {}
    return res;
  },
  async deleteReview(id) {
    const numId = parseInt(id, 10) || id;
    await this._api(`/api/reviews/${numId}`, 'DELETE');
    try {
      const live = await fetch(`${API_BASE_URL}/api/reviews`).then(r => r.ok ? r.json() : null);
      if (Array.isArray(live)) {
        this.saveReviews(live);
        return true;
      }
    } catch (e) {}
    let list = this.getReviews().filter(r => r.id !== parseInt(id, 10) && String(r.id) !== String(id));
    this.saveReviews(list);
    return true;
  },

  // Offers & Combos
  getOffers() {
    return this._get(this.KEYS.OFFERS, DEFAULT_OFFERS);
  },
  saveOffers(data) {
    this._set(this.KEYS.OFFERS, data);
  },
  async getAvailableCoupons() {
    try {
      const res = await this._api('/api/offers/coupons/public', 'GET');
      if (Array.isArray(res) && res.length > 0) return res;
    } catch (e) {}
    try {
      const res = await this._api('/api/offers/coupons?active_only=true', 'GET');
      if (Array.isArray(res) && res.length > 0) return res;
    } catch (e) {}
    const offs = this.getOffers();
    return (offs && Array.isArray(offs.coupons)) ? offs.coupons.filter(c => c.active !== false) : [];
  },
  async getCoupons() {
    try {
      const res = await this._api('/api/offers/coupons', 'GET');
      if (Array.isArray(res)) return res;
    } catch (e) {}
    const offs = this.getOffers();
    return (offs && Array.isArray(offs.coupons)) ? offs.coupons : [];
  },
  async addCoupon(coupon) {
    const res = await this._api('/api/offers/coupons', 'POST', coupon);
    try {
      const live = await fetch(`${API_BASE_URL}/api/offers`).then(r => r.ok ? r.json() : null);
      if (live) this.saveOffers(live);
    } catch (e) {}
    return res;
  },
  async updateCoupon(id, updates) {
    const res = await this._api(`/api/offers/coupons/${id}`, 'PUT', updates);
    try {
      const live = await fetch(`${API_BASE_URL}/api/offers`).then(r => r.ok ? r.json() : null);
      if (live) this.saveOffers(live);
    } catch (e) {}
    return res;
  },
  async deleteCoupon(id) {
    await this._api(`/api/offers/coupons/${id}`, 'DELETE');
    try {
      const live = await fetch(`${API_BASE_URL}/api/offers`).then(r => r.ok ? r.json() : null);
      if (live) this.saveOffers(live);
    } catch (e) {}
    return true;
  },
  async addCombo(combo) {
    const res = await this._api('/api/offers/combos', 'POST', combo);
    try {
      const live = await fetch(`${API_BASE_URL}/api/offers`, { cache: "no-store" }).then(r => r.ok ? r.json() : null);
      if (live) this.saveOffers(live);
    } catch (e) {}
    return res;
  },
  async updateCombo(id, updates) {
    const res = await this._api(`/api/offers/combos/${encodeURIComponent(id)}`, 'PUT', updates);
    try {
      const live = await fetch(`${API_BASE_URL}/api/offers`, { cache: "no-store" }).then(r => r.ok ? r.json() : null);
      if (live) this.saveOffers(live);
    } catch (e) {}
    return res;
  },
  async toggleComboStock(id, inStock) {
    const res = await this._api(`/api/offers/combos/${encodeURIComponent(id)}/stock`, 'PATCH', { inStock: Boolean(inStock) });
    try {
      const live = await fetch(`${API_BASE_URL}/api/offers`, { cache: "no-store" }).then(r => r.ok ? r.json() : null);
      if (live) this.saveOffers(live);
    } catch (e) {}
    return res;
  },
  async deleteCombo(id) {
    await this._api(`/api/offers/combos/${encodeURIComponent(id)}`, 'DELETE');
    try {
      const live = await fetch(`${API_BASE_URL}/api/offers`, { cache: "no-store" }).then(r => r.ok ? r.json() : null);
      if (live) this.saveOffers(live);
    } catch (e) {}
    return true;
  },
  async validateCoupon(payload, orderTotal) {
    const body = (typeof payload === 'object' && payload !== null)
      ? payload
      : { code: payload, orderTotal: orderTotal || 0 };
    return await this._api('/api/offers/coupons/validate', 'POST', body);
  },

  // Homepage
  getHomepage() {
    return this._get(this.KEYS.HOMEPAGE, DEFAULT_HOMEPAGE);
  },
  async saveHomepage(data) {
    this._set(this.KEYS.HOMEPAGE, data);
    const res = await this._api('/api/homepage', 'PUT', data);
    if (res) this._set(this.KEYS.HOMEPAGE, res);
    return res || data;
  },

  // Orders
  getOrders() {
    return this._get(this.KEYS.ORDERS, DEFAULT_ORDERS);
  },
  saveOrders(arr) {
    this._set(this.KEYS.ORDERS, arr);
  },
  async addOrder(order) {
    const res = await this._api('/api/orders', 'POST', order);
    try {
      const live = await fetch(`${API_BASE_URL}/api/orders`, { credentials: "include" }).then(r => r.ok ? r.json() : null);
      if (Array.isArray(live)) {
        this.saveOrders(live);
        return res;
      }
    } catch (e) {}
    const list = this.getOrders().filter(o => o.id !== res.id);
    list.unshift(res);
    this.saveOrders(list);
    return res;
  },
  async getDeliveryCharge(payload) {
    return await this._api("/api/orders/delivery-charge", "POST", payload);
  },
  async createRazorpayOrder(orderData) {
    return await this._api('/api/orders/razorpay/create-order', 'POST', orderData);
  },
  async verifyRazorpayPayment(paymentData) {
    const res = await this._api('/api/orders/razorpay/verify-payment', 'POST', paymentData);
    if (res && res.order) {
      try {
        const cur = this.getOrders().filter(o => o.id !== res.order.id);
        cur.unshift(res.order);
        this.saveOrders(cur);
      } catch (e) {}
    }
    return res;
  },
  async recordPaymentFailure(failureData) {
    return await this._api('/api/orders/razorpay/payment-failed', 'POST', failureData);
  },
  async getRazorpayConfig() {
    return await this._api('/api/orders/razorpay/config', 'GET');
  },
  async getPaymentStatus(orderId, rzpOrderId = null) {
    const qs = rzpOrderId ? `?rzp_order_id=${encodeURIComponent(rzpOrderId)}` : '';
    return await this._api('/api/orders/' + encodeURIComponent(orderId) + '/payment-status' + qs, 'GET');
  },
  async updateOrderStatus(id, status) {
    const res = await this._api(`/api/orders/${id}/status`, 'PATCH', { status });
    try {
      const live = await this._api('/api/orders', 'GET');
      if (Array.isArray(live)) {
        this.saveOrders(live);
        return res;
      }
    } catch (e) {}
    const list = this.getOrders();
    const order = list.find(o => o.id === id);
    if (order) {
      order.status = (res && res.status) ? res.status : status;
      if (res && res.paymentStatus) order.paymentStatus = res.paymentStatus;
      this.saveOrders(list);
    }
    return res;
  },
  async deleteOrder(id) {
    await this._api(`/api/orders/${id}`, 'DELETE');
    try {
      const live = await fetch(`${API_BASE_URL}/api/orders`, { credentials: "include" }).then(r => r.ok ? r.json() : null);
      if (Array.isArray(live)) {
        this.saveOrders(live);
        return true;
      }
    } catch (e) {}
    let list = this.getOrders().filter(o => o.id !== id);
    this.saveOrders(list);
    return true;
  },

  // Settings
  getSettings() {
    return this._get(this.KEYS.SETTINGS, DEFAULT_SETTINGS);
  },
  async saveSettings(data) {
    this._set(this.KEYS.SETTINGS, data);
    const res = await this._api('/api/settings', 'PUT', data);
    if (res) this._set(this.KEYS.SETTINGS, res);
    return res || data;
  },
  async getMaintenanceStatus() {
    const res = await fetch(`${API_BASE_URL}/api/settings/maintenance?_t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`Failed to fetch maintenance status (${res.status})`);
    return await res.json();
  },
  async saveMaintenanceConfig(payloadOrBool) {
    const body = (typeof payloadOrBool === "object" && payloadOrBool !== null)
      ? payloadOrBool
      : { maintenanceMode: Boolean(payloadOrBool) };
    const res = await this._api('/api/settings/maintenance', 'PATCH', body);
    if (res && typeof res === "object") {
      const current = this.getSettings();
      this._set(this.KEYS.SETTINGS, {
        ...current,
        maintenanceMode: typeof res.maintenanceMode === "boolean" ? res.maintenanceMode : Boolean(current.maintenanceMode),
        maintenanceTemplate: res.maintenanceTemplate || current.maintenanceTemplate || "default",
        maintenanceCustomMessage: res.maintenanceCustomMessage !== undefined ? res.maintenanceCustomMessage : (current.maintenanceCustomMessage || null)
      });
    }
    return res;
  },
  async setMaintenanceMode(enabled) {
    return await this.saveMaintenanceConfig(enabled);
  },

  // Navigation
  getNavigation() {
    return this._get(this.KEYS.NAVIGATION, DEFAULT_NAVIGATION);
  },
  async saveNavigation(data) {
    this._set(this.KEYS.NAVIGATION, data);
    const res = await this._api('/api/navigation', 'PUT', data);
    if (res) this._set(this.KEYS.NAVIGATION, res);
    return res || data;
  },

  // Pages
  getPages() {
    return this._get(this.KEYS.PAGES, {});
  },
  async savePages(data) {
    this._set(this.KEYS.PAGES, data);
    const res = await this._api('/api/pages', 'PUT', data);
    if (res) this._set(this.KEYS.PAGES, res);
    return res || data;
  },

  // Data Export / Reset
  exportAll() {
    return JSON.stringify({
      products: this.getProducts(),
      categories: this.getCategories(),
      reviews: this.getReviews(),
      offers: this.getOffers(),
      homepage: this.getHomepage(),
      orders: this.getOrders(),
      settings: this.getSettings(),
      navigation: this.getNavigation()
    }, null, 2);
  },
  // Media & Cloudinary Storage
  async uploadImage(file, folder = "dazzle_by_dua") {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", folder);

    const headers = { "X-Auth-Mode": "cookie" };
    const csrfTok = await this._ensureCsrfToken(false);
    if (csrfTok) headers["X-CSRF-Token"] = csrfTok;

    let res = await fetch(`${API_BASE_URL}/api/upload/image`, {
      method: "POST",
      headers,
      credentials: "include",
      body: formData
    });
    let parsedErr = null;
    if (!res.ok && res.status === 403) {
      parsedErr = await res.json().catch(() => null);
      if (parsedErr && /csrf/i.test(String(parsedErr.detail || parsedErr.message || ""))) {
        const freshCsrf = await this._ensureCsrfToken(true);
        if (freshCsrf) {
          headers["X-CSRF-Token"] = freshCsrf;
          res = await fetch(`${API_BASE_URL}/api/upload/image`, {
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
      const err = parsedErr || (await res.json().catch(() => ({})));
      throw new Error(err.detail || "Cloudinary image upload failed.");
    }
    return await res.json();
  },

  async deleteImage(publicId) {
    const headers = { "Content-Type": "application/json", "X-Auth-Mode": "cookie" };
    const csrfTok = await this._ensureCsrfToken(false);
    if (csrfTok) headers["X-CSRF-Token"] = csrfTok;

    let res = await fetch(`${API_BASE_URL}/api/upload/image`, {
      method: "DELETE",
      headers,
      credentials: "include",
      body: JSON.stringify({ public_id: publicId })
    });
    let parsedErr = null;
    if (!res.ok && res.status === 403) {
      parsedErr = await res.json().catch(() => null);
      if (parsedErr && /csrf/i.test(String(parsedErr.detail || parsedErr.message || ""))) {
        const freshCsrf = await this._ensureCsrfToken(true);
        if (freshCsrf) {
          headers["X-CSRF-Token"] = freshCsrf;
          res = await fetch(`${API_BASE_URL}/api/upload/image`, {
            method: "DELETE",
            headers,
            credentials: "include",
            body: JSON.stringify({ public_id: publicId })
          });
          parsedErr = null;
        }
      }
    }
    if (!res.ok) {
      const err = parsedErr || (await res.json().catch(() => ({})));
      throw new Error(err.detail || "Cloudinary image deletion failed.");
    }
    return await res.json();
  },

  async getMedia() {
    try {
      const res = await fetch(`${API_BASE_URL}/api/media`, { credentials: "include" });
      if (res.ok) return await res.json();
    } catch (e) {}
    return [];
  },

  importAll(jsonStr) {
    try {
      const data = typeof jsonStr === "string" ? JSON.parse(jsonStr) : jsonStr;
      if (data.products) this.saveProducts(data.products);
      if (data.categories) this.saveCategories(data.categories);
      if (data.reviews) this.saveReviews(data.reviews);
      if (data.offers) this.saveOffers(data.offers);
      if (data.homepage) this.saveHomepage(data.homepage);
      if (data.orders) this.saveOrders(data.orders);
      if (data.settings) this.saveSettings(data.settings);
      if (data.navigation) this.saveNavigation(data.navigation);
      return true;
    } catch (e) {
      console.error("Import failed", e);
      return false;
    }
  },
  async resetAll(adminPassword = null) {
    const extraHeaders = { "X-Admin-Confirm": "true" };
    if (adminPassword) extraHeaders["X-Admin-Password"] = adminPassword;
    await this._api('/api/backup/reset', 'POST', null, extraHeaders);
    this.saveProducts(DEFAULT_PRODUCTS);
    this.saveCategories(DEFAULT_CATEGORIES);
    this.saveReviews(DEFAULT_REVIEWS);
    this.saveOffers(DEFAULT_OFFERS);
    this.saveHomepage(DEFAULT_HOMEPAGE);
    this.saveOrders(DEFAULT_ORDERS);
    this.saveSettings(DEFAULT_SETTINGS);
    this.saveNavigation(DEFAULT_NAVIGATION);
    return true;
  }
};

var DazzleStore = window.DazzleStore;
window.DazzleStore = DazzleStore;

// Define reactive window getters/setters for backward compatibility
Object.defineProperty(window, "PRODUCTS", {
  get() { return DazzleStore.getProducts(); },
  set(val) { DazzleStore.saveProducts(val); },
  configurable: true
});
Object.defineProperty(window, "REVIEWS", {
  get() { return DazzleStore.getReviews(); },
  set(val) { DazzleStore.saveReviews(val); },
  configurable: true
});
Object.defineProperty(window, "PRODUCT_DETAILS", {
  get() { return DazzleStore.getProductDetails(); },
  set(val) { DazzleStore.saveProductDetails(val); },
  configurable: true
});

// ---- Cart & Wishlist State ----
const state = {
  cart: JSON.parse(localStorage.getItem("dazzle_cart") || "[]"),
  wishlist: JSON.parse(localStorage.getItem("dazzle_wishlist") || "[]")
};

function loadState() {
  try {
    state.cart = JSON.parse(localStorage.getItem("dazzle_cart") || "[]");
    if (!Array.isArray(state.cart)) state.cart = [];
  } catch (e) {
    state.cart = [];
  }
  try {
    state.wishlist = JSON.parse(localStorage.getItem("dazzle_wishlist") || "[]");
    if (!Array.isArray(state.wishlist)) state.wishlist = [];
  } catch (e) {
    state.wishlist = [];
  }
}

function saveState() {
  localStorage.setItem("dazzle_cart", JSON.stringify(state.cart));
  localStorage.setItem("dazzle_wishlist", JSON.stringify(state.wishlist));
}

function isInCart(productId, variant = undefined) {
  if (productId == null) return false;
  const targetId = String(productId);
  const checkVariant = variant !== undefined;
  const variantKey = (checkVariant && variant && String(variant).trim().length > 0) ? String(variant).trim() : null;
  return state.cart.some(x => {
    if (!x || String(x.id) !== targetId) return false;
    if (!checkVariant) return true;
    return (x.variant || null) === variantKey;
  });
}

function syncCartButtonStates(rootEl = document) {
  const scope = (rootEl && typeof rootEl.querySelectorAll === "function") ? rootEl : document;
  scope.querySelectorAll(".atc-animated-btn").forEach((btn) => {
    if (btn.dataset.atcBusy === "1") return;
    if (btn.disabled || btn.classList.contains("is-out-of-stock")) {
      if (window.DazzleAddToCartAnim && typeof window.DazzleAddToCartAnim.setState === "function") {
        window.DazzleAddToCartAnim.setState(btn, "idle");
      }
      return;
    }
    const id = btn.dataset.id;
    const nextState = isInCart(id) ? "success" : "idle";
    if (window.DazzleAddToCartAnim && typeof window.DazzleAddToCartAnim.setState === "function") {
      window.DazzleAddToCartAnim.setState(btn, nextState);
    } else {
      btn.dataset.state = nextState;
    }
  });
  if (typeof window.syncDetailAddToCartState === "function") {
    window.syncDetailAddToCartState();
  }
}
window.isInCart = isInCart;
window.syncCartButtonStates = syncCartButtonStates;

// ---- Cart Operations ----
function addToCart(productId, qty = 1, variant = null, img = null) {
  const p = DazzleStore.getCatalogItemById(productId) || (window.PRODUCTS || []).find(x => String(x.id) === String(productId));
  if (!p) {
    showToast("Could not find this jewellery item.");
    return false;
  }
  if (p.inStock === false) {
    showToast("Sorry, " + (p.name || "this item") + " is currently out of stock.");
    return false;
  }
  const num = Math.max(1, Math.min(99, parseInt(qty, 10) || 1));
  const variantKey = (variant && String(variant).trim().length > 0) ? String(variant).trim() : null;
  const itemImg = (img && String(img).trim().length > 0) ? String(img).trim() : (p.img || "product_flower_necklace.jpg");
  const existing = state.cart.find(x => String(x.id) === String(p.id) && (x.variant || null) === variantKey);
  if (existing) {
    existing.qty = Math.min(99, (existing.qty || 1) + num);
    existing.price = Number(p.price) || existing.price;
    existing.oldPrice = Number(p.oldPrice) || 0;
    existing.discount = p.discount || existing.discount || "";
    existing.name = p.name || existing.name;
    existing.isCombo = Boolean(p.isCombo);
    if (p.isCombo) {
      existing.comboItems = p.comboItems || p.items || existing.comboItems || [];
      existing.itemIds = Array.isArray(p.itemIds) ? p.itemIds : existing.itemIds;
    }
    if (itemImg && itemImg !== p.img) existing.img = itemImg;
  } else {
    state.cart.push({
      id: p.id,
      name: p.name,
      category: p.category || (p.isCombo ? "combos" : "jewellery"),
      sku: p.sku || "",
      price: Number(p.price) || 0,
      oldPrice: Number(p.oldPrice) || 0,
      discount: p.discount || "",
      img: itemImg,
      qty: num,
      variant: variantKey,
      inStock: p.inStock !== false,
      isCombo: Boolean(p.isCombo),
      comboItems: p.isCombo ? (p.comboItems || p.items || []) : undefined,
      itemIds: p.isCombo && Array.isArray(p.itemIds) ? p.itemIds : undefined
    });
  }
  saveState();
  updateNavBadges();
  syncCartButtonStates();
  const variantLabel = variantKey ? ` (${variantKey})` : "";
  showToast("✦ Added to cart — " + p.name + variantLabel + (num > 1 ? ` (x${num})` : ""));
  if (typeof window.ga4AddToCart === "function") {
    try { window.ga4AddToCart(p, num); } catch (e) {}
  }
  return true;
}

function buyNow(productId, qty = 1, variant = null, img = null) {
  const ok = addToCart(productId, qty, variant, img);
  if (ok !== false) {
    window.location.href = "checkout.html";
  }
}

function updateCartQty(productId, delta, variant = null) {
  const variantKey = (variant && String(variant).trim().length > 0) ? String(variant).trim() : null;
  const item = state.cart.find(x => {
    if (String(x.id) !== String(productId)) return false;
    if (variantKey !== null) return (x.variant || null) === variantKey;
    return true;
  });
  if (!item) return;
  const newQty = (item.qty || 1) + delta;
  if (newQty <= 0) {
    removeFromCart(productId, item.variant || null);
  } else {
    item.qty = Math.min(99, newQty);
    saveState();
    updateNavBadges();
    syncCartButtonStates();
  }
}

function getCartSubtotal() {
  return state.cart.reduce((sum, item) => sum + ((Number(item.price) || 0) * (item.qty || 1)), 0);
}

function clearCart() {
  state.cart = [];
  saveState();
  updateNavBadges();
  syncCartButtonStates();
}

function removeFromCart(productId, variant = null) {
  const variantKey = (variant && String(variant).trim().length > 0) ? String(variant).trim() : null;
  const p = state.cart.find(x => {
    if (String(x.id) !== String(productId)) return false;
    if (variantKey !== null) return (x.variant || null) === variantKey;
    return true;
  });
  if (variantKey !== null) {
    state.cart = state.cart.filter(x => !(String(x.id) === String(productId) && (x.variant || null) === variantKey));
  } else {
    state.cart = state.cart.filter(x => String(x.id) !== String(productId));
  }
  saveState();
  updateNavBadges();
  syncCartButtonStates();
  if (p) {
    const variantLabel = p.variant ? ` (${p.variant})` : "";
    showToast("Removed " + p.name + variantLabel + " from cart");
    if (typeof window.ga4RemoveFromCart === "function") {
      try { window.ga4RemoveFromCart(p, p.qty || 1); } catch (e) {}
    }
  }
}

// ---- Wishlist Operations ----
function toggleWishlist(productId) {
  const p = DazzleStore.getCatalogItemById(productId) || (window.PRODUCTS || []).find(x => String(x.id) === String(productId));
  if (!p) return false;
  const idx = state.wishlist.findIndex(x => String(x.id) === String(p.id));
  if (idx >= 0) {
    state.wishlist.splice(idx, 1);
    showToast("♡ Removed from wishlist");
  } else {
    state.wishlist.push(p);
    showToast("♥ Added to wishlist — " + p.name);
    if (typeof window.ga4AddToWishlist === "function") {
      try { window.ga4AddToWishlist(p); } catch (e) {}
    }
  }
  saveState();
  updateNavBadges();
  return idx < 0;
}

function isInWishlist(productId) {
  return state.wishlist.some(x => String(x.id) === String(productId));
}

// ---- Nav Badges ----
function updateNavBadges() {
  const cartBadges = document.querySelectorAll(".cart-badge");
  const wishBadges = document.querySelectorAll(".wish-badge");
  const cartCount = state.cart.reduce((s, x) => s + (x.qty || 1), 0);
  const wishCount = state.wishlist.length;
  cartBadges.forEach(b => { b.textContent = cartCount; });
  wishBadges.forEach(b => { b.textContent = wishCount; });
}

// ---- Toast Notifications ----
function showToast(msg, duration = 3000) {
  let container = document.querySelector(".toast-container");
  if (!container) {
    container = document.createElement("div");
    container.className = "toast-container";
    document.body.appendChild(container);
  }
  const toast = document.createElement("div");
  toast.className = "toast";
  const iconSpan = document.createElement("span");
  iconSpan.className = "toast-icon";
  iconSpan.textContent = "✦";
  const msgSpan = document.createElement("span");
  msgSpan.textContent = msg == null ? "" : String(msg);
  toast.appendChild(iconSpan);
  toast.appendChild(msgSpan);
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add("removing");
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ---- Stars Helper ----
function renderStars(rating) {
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5;
  let s = "";
  for (let i = 0; i < 5; i++) {
    if (i < full) s += "★";
    else if (i === full && half) s += "☆";
    else s += "☆";
  }
  return s;
}

// ---- Business WhatsApp Order Helpers ----
const DEFAULT_BUSINESS_WHATSAPP_NUMBER = "916309139498";
const LEGACY_PLACEHOLDER_WHATSAPP_NUMBERS = new Set(["919876543210", "9876543210"]);

function normalizeWhatsAppNumber(raw) {
  const text = String(raw == null ? "" : raw).trim();
  if (!text) return "";
  const cleaned = text.split("?")[0].split("#")[0];
  const digits = cleaned.replace(/[^\d]/g, "");
  if (!digits) return "";
  if (digits.length === 10) return "91" + digits;
  if (digits.length === 11 && digits.startsWith("0")) return "91" + digits.slice(1);
  return digits;
}

function getBusinessWhatsAppNumber() {
  try {
    const settings = (window.DazzleStore && typeof window.DazzleStore.getSettings === "function")
      ? window.DazzleStore.getSettings()
      : (typeof DEFAULT_SETTINGS !== "undefined" ? DEFAULT_SETTINGS : null);
    const candidates = [
      settings && settings.whatsappNumber,
      settings && settings.social && settings.social.whatsapp,
      settings && settings.phone
    ];
    for (const c of candidates) {
      const normalized = normalizeWhatsAppNumber(c);
      if (normalized && !LEGACY_PLACEHOLDER_WHATSAPP_NUMBERS.has(normalized)) {
        return normalized;
      }
    }
  } catch (e) {}
  return normalizeWhatsAppNumber(DEFAULT_SETTINGS && DEFAULT_SETTINGS.social && DEFAULT_SETTINGS.social.whatsapp) || DEFAULT_BUSINESS_WHATSAPP_NUMBER;
}

function shouldShowWhatsAppOrderButton() {
  try {
    const p = (window.location && window.location.pathname ? window.location.pathname : "").toLowerCase();
    if (p.includes("cart") || p.includes("checkout") || p.includes("orders") || p.includes("/admin")) {
      return false;
    }
    if (typeof document !== "undefined" && document.getElementById("cart-items-list")) {
      return false;
    }
    return true;
  } catch (e) {
    return true;
  }
}

function buildProductDetailsUrl(id) {
  const rawId = id == null ? "" : String(id);
  try {
    if (typeof window !== "undefined" && window.location && /^https?:$/i.test(window.location.protocol)) {
      const u = new URL("product-details.html", window.location.href);
      u.searchParams.set("id", rawId);
      return u.toString();
    }
  } catch (e) {}
  return `https://dazzlebydua.com/product-details.html?id=${encodeURIComponent(rawId)}`;
}

function formatINRPrice(amount) {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString("en-IN")}`;
}

function buildWhatsAppOrderMessage(item, opts = {}) {
  const qty = Math.max(1, parseInt(opts.qty, 10) || 1);
  const id = item && item.id != null ? String(item.id) : (opts.id != null ? String(opts.id) : "");
  const name = (item && item.name ? String(item.name).trim() : "") || "Jewellery Item";
  const sellingPrice = Number(item && item.price != null ? item.price : opts.price) || 0;
  const oldPrice = Number(item && item.oldPrice != null ? item.oldPrice : opts.oldPrice) || 0;
  const sku = (item && item.sku ? String(item.sku).trim() : "") || (opts.sku ? String(opts.sku).trim() : "");
  const isCombo = Boolean(
    (item && (item.isCombo || String(item.category || "").toLowerCase() === "combos" || (Array.isArray(item.items) && item.items.length > 0)))
    || opts.isCombo
  );
  const link = buildProductDetailsUrl(id);
  const variant = opts.variant ? String(opts.variant).trim() : "";

  const savings = oldPrice > sellingPrice ? (oldPrice - sellingPrice) : 0;
  let discountLabel = (item && item.discount ? String(item.discount).trim() : "") || (opts.discount ? String(opts.discount).trim() : "");
  if (!discountLabel && savings > 0 && oldPrice > 0) {
    const pct = Math.round((savings / oldPrice) * 100);
    if (pct > 0) discountLabel = `${pct}% OFF`;
  }

  if (isCombo) {
    const comboItems = (item && Array.isArray(item.items) && item.items.length)
      ? item.items
      : (item && Array.isArray(item.comboItems) && item.comboItems.length)
        ? item.comboItems
        : (Array.isArray(opts.items) ? opts.items : []);
    const lines = [
      "Hello Dazzle by Dua! I am interested in ordering this jewellery combo.",
      "",
      "Combo Details:",
      `- Combo Name: ${name}`,
      `- Combo ID: ${id}`,
      ...(sku ? [`- SKU: ${sku}`] : []),
      ...(comboItems.length ? ["- Included Items:", ...comboItems.map(ci => `  • ${String(ci).trim()}`)] : []),
      `- Quantity: ${qty}`,
      `- Combo Price: ${formatINRPrice(sellingPrice)}`,
      ...(oldPrice > sellingPrice ? [`- Original Price: ${formatINRPrice(oldPrice)}`] : []),
      ...(savings > 0 ? [`- You Save: ${formatINRPrice(savings)}${discountLabel ? ` (${discountLabel})` : ""}`] : []),
      ...(variant ? [`- Variant: ${variant}`] : []),
      `- Combo Link: ${link}`,
      "",
      "Please confirm availability and help me place the order."
    ];
    return lines.join("\n");
  }

  let variantLine = "";
  if (variant) {
    variantLine = `- Variant: ${variant}`;
  } else if (item && Array.isArray(item.variants) && item.variants.length > 0) {
    const names = item.variants.map(v => (typeof v === "string" ? v : (v && (v.color || v.name || v.label)))).filter(Boolean);
    if (names.length > 0) {
      variantLine = `- Available Variants: ${names.join(", ")}`;
    }
  }

  const lines = [
    "Hello Dazzle by Dua! I am interested in ordering this product.",
    "",
    "Product Details:",
    `- Product Name: ${name}`,
    `- Product ID: ${id}`,
    ...(sku ? [`- SKU: ${sku}`] : []),
    `- Quantity: ${qty}`,
    `- Price: ${formatINRPrice(sellingPrice)}`,
    ...(oldPrice > sellingPrice ? [`- Original Price: ${formatINRPrice(oldPrice)}${discountLabel ? ` (${discountLabel})` : ""}`] : []),
    ...(variantLine ? [variantLine] : []),
    `- Product Link: ${link}`,
    "",
    "Please confirm availability and help me place the order."
  ];
  return lines.join("\n");
}

function buildWhatsAppOrderUrl(item, opts = {}) {
  const number = getBusinessWhatsAppNumber();
  const message = buildWhatsAppOrderMessage(item, opts);
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

function orderOnWhatsApp(event, productId, extraOpts = {}) {
  if (event) {
    if (typeof event.preventDefault === "function") event.preventDefault();
    if (typeof event.stopPropagation === "function") event.stopPropagation();
  }

  const targetEl = (event && event.currentTarget) || (event && event.target && typeof event.target.closest === "function" ? event.target.closest("button, a") : null);
  const resolvedId = productId != null && String(productId).trim() !== ""
    ? String(productId).trim()
    : (targetEl && targetEl.dataset ? (targetEl.dataset.id || targetEl.dataset.comboId || "") : "");

  const cardEl = targetEl && typeof targetEl.closest === "function" ? targetEl.closest(".product-card, .combo-card") : null;

  let qty = extraOpts.qty != null ? parseInt(extraOpts.qty, 10) : 1;
  if (cardEl && extraOpts.qty == null) {
    const qtyInput = cardEl.querySelector('input[type="number"], .qty-input, select.qty-select, [data-qty-input]');
    if (qtyInput && qtyInput.value != null) {
      const parsed = parseInt(qtyInput.value, 10);
      if (Number.isFinite(parsed) && parsed > 0) qty = parsed;
    }
  }
  qty = Math.max(1, Math.min(99, qty || 1));

  let selectedVariant = extraOpts.variant || null;
  if (!selectedVariant && cardEl) {
    const variantInput = cardEl.querySelector('select[data-variant-select], .variant-select, .color-swatch.active, .variant-pill.active');
    if (variantInput) {
      selectedVariant = variantInput.value || (variantInput.dataset && (variantInput.dataset.variant || variantInput.dataset.color)) || variantInput.textContent;
      if (selectedVariant) selectedVariant = String(selectedVariant).trim();
    }
  }

  let catalogItem = (window.DazzleStore && typeof window.DazzleStore.getCatalogItemById === "function")
    ? window.DazzleStore.getCatalogItemById(resolvedId)
    : null;
  if (!catalogItem && Array.isArray(window.PRODUCTS)) {
    catalogItem = window.PRODUCTS.find(x => String(x.id) === String(resolvedId)) || null;
  }

  if (!catalogItem && cardEl) {
    const isComboCard = cardEl.classList.contains("combo-card");
    const nameEl = cardEl.querySelector(".product-name a, .product-name, .combo-name");
    const priceEl = cardEl.querySelector(".product-price, .combo-price-new");
    const oldPriceEl = cardEl.querySelector(".product-price-old, .combo-price-old");
    const discountEl = cardEl.querySelector(".combo-discount, .product-discount-tag");
    const parseCurrency = (el) => el ? (parseFloat(String(el.textContent || "").replace(/[^\d.]/g, "")) || 0) : 0;
    const items = isComboCard ? Array.from(cardEl.querySelectorAll(".combo-includes li")).map(li => String(li.textContent || "").trim()).filter(Boolean) : [];
    catalogItem = {
      id: resolvedId,
      name: (nameEl ? nameEl.textContent : "") || (targetEl && targetEl.dataset && targetEl.dataset.comboName) || "Jewellery Item",
      price: parseCurrency(priceEl),
      oldPrice: parseCurrency(oldPriceEl),
      discount: discountEl ? String(discountEl.textContent || "").trim() : "",
      isCombo: isComboCard,
      items
    };
  }

  if (!catalogItem) {
    showToast("Could not load product details for WhatsApp.");
    return null;
  }

  const waUrl = buildWhatsAppOrderUrl(catalogItem, { ...extraOpts, id: resolvedId || catalogItem.id, qty, variant: selectedVariant });
  if (typeof window !== "undefined") {
    const opened = window.open(waUrl, "_blank", "noopener,noreferrer");
    if (!opened && window.location && typeof window.location.assign === "function") {
      window.location.assign(waUrl);
    }
  }
  return waUrl;
}

window.DazzleWhatsApp = {
  normalizeWhatsAppNumber,
  getBusinessWhatsAppNumber,
  shouldShowWhatsAppOrderButton,
  buildProductDetailsUrl,
  buildWhatsAppOrderMessage,
  buildWhatsAppOrderUrl,
  orderOnWhatsApp
};
window.orderOnWhatsApp = orderOnWhatsApp;

// ---- Shared Premium Add-to-Cart Button Animation Controller ----
const DazzleAddToCartAnim = (() => {
  const _buttons = new Set();
  const _stateMap = new WeakMap();
  let _listenersBound = false;
  let _rafId = null;

  function _canMagneticForButton(btn) {
    if (!btn || !btn.isConnected || btn.disabled || btn.classList.contains("is-out-of-stock")) return false;
    if (btn.dataset.state === "loading" || btn.dataset.atcBusy === "1") return false;
    const fineHover = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return Boolean(fineHover && !reduced);
  }

  function _getMotionState(btn) {
    let st = _stateMap.get(btn);
    if (!st) {
      st = { curX: 0, curY: 0, targetX: 0, targetY: 0, wasNear: false, busy: false, resetTimer: null };
      _stateMap.set(btn, st);
    }
    return st;
  }

  function _stepAll() {
    let keepRunning = false;
    for (const btn of Array.from(_buttons)) {
      if (!btn.isConnected) {
        _buttons.delete(btn);
        continue;
      }
      const st = _getMotionState(btn);
      st.curX += (st.targetX - st.curX) * 0.18;
      st.curY += (st.targetY - st.curY) * 0.18;
      if (Math.abs(st.targetX - st.curX) < 0.05 && Math.abs(st.targetY - st.curY) < 0.05) {
        st.curX = st.targetX;
        st.curY = st.targetY;
      }
      btn.style.setProperty("--mag-x", `${st.curX.toFixed(2)}px`);
      btn.style.setProperty("--mag-y", `${st.curY.toFixed(2)}px`);
      if (st.curX !== st.targetX || st.curY !== st.targetY) {
        keepRunning = true;
      } else if (st.targetX === 0 && st.targetY === 0) {
        btn.classList.remove("is-magnetic-active");
      }
    }
    if (keepRunning) {
      _rafId = requestAnimationFrame(_stepAll);
    } else {
      _rafId = null;
    }
  }

  function _schedule() {
    if (!_rafId) _rafId = requestAnimationFrame(_stepAll);
  }

  function _resetButton(btn) {
    const st = _getMotionState(btn);
    st.wasNear = false;
    if (st.targetX === 0 && st.targetY === 0 && st.curX === 0 && st.curY === 0) return;
    st.targetX = 0;
    st.targetY = 0;
    _schedule();
  }

  function _resetAll() {
    for (const btn of Array.from(_buttons)) {
      if (!btn.isConnected) {
        _buttons.delete(btn);
        continue;
      }
      _resetButton(btn);
    }
  }

  function _bindGlobalListeners() {
    if (_listenersBound || typeof document === "undefined") return;
    _listenersBound = true;

    document.addEventListener("pointermove", (e) => {
      if (_buttons.size === 0) return;
      if (e.pointerType && e.pointerType !== "mouse") {
        _resetAll();
        return;
      }
      for (const btn of Array.from(_buttons)) {
        if (!btn.isConnected) {
          _buttons.delete(btn);
          continue;
        }
        const st = _getMotionState(btn);
        if (!_canMagneticForButton(btn)) {
          if (st.wasNear) _resetButton(btn);
          continue;
        }
        const rect = btn.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;

        const restLeft = rect.left - st.curX;
        const restTop = rect.top - st.curY;
        const halo = 26;
        const near =
          e.clientX >= restLeft - halo &&
          e.clientX <= restLeft + rect.width + halo &&
          e.clientY >= restTop - halo &&
          e.clientY <= restTop + rect.height + halo;

        if (!near) {
          if (st.wasNear) _resetButton(btn);
          continue;
        }

        const centerX = restLeft + rect.width / 2;
        const centerY = restTop + rect.height / 2;
        const normX = Math.max(-1, Math.min(1, (e.clientX - centerX) / (rect.width / 2 + halo)));
        const normY = Math.max(-1, Math.min(1, (e.clientY - centerY) / (rect.height / 2 + halo)));
        st.wasNear = true;
        st.targetX = normX * 5;
        st.targetY = normY * 4;
        btn.classList.add("is-magnetic-active");
        _schedule();
      }
    }, { passive: true });

    document.addEventListener("pointerleave", _resetAll);
    window.addEventListener("blur", _resetAll);
  }

  function buttonContentHTML({ inStock = true, includeBagIcon = false, initialState = "idle" } = {}) {
    const idleLabel = inStock ? "Add to Cart" : "Out of Stock";
    const target = (initialState === "loading" || initialState === "success") ? initialState : "idle";
    const bagIcon = includeBagIcon ? '<i class="fa fa-shopping-bag" aria-hidden="true"></i>' : "";
    return `<span class="atc-shimmer" aria-hidden="true"></span><span class="atc-content"><span class="atc-state atc-state-idle" aria-hidden="${target === "idle" ? "false" : "true"}">${bagIcon}<span>${idleLabel}</span></span><span class="atc-state atc-state-loading" aria-hidden="${target === "loading" ? "false" : "true"}"><span class="atc-spinner" aria-hidden="true"></span><span>Adding...</span></span><span class="atc-state atc-state-success" aria-hidden="${target === "success" ? "false" : "true"}"><i class="fa fa-check" aria-hidden="true"></i><span>Added to Cart</span></span></span>`;
  }

  function setState(btn, nextState) {
    if (!btn) return;
    const target = (nextState === "loading" || nextState === "success") ? nextState : "idle";
    btn.dataset.state = target;
    const idleEl = btn.querySelector(".atc-state-idle");
    const loadEl = btn.querySelector(".atc-state-loading");
    const okEl = btn.querySelector(".atc-state-success");
    if (idleEl) idleEl.setAttribute("aria-hidden", target === "idle" ? "false" : "true");
    if (loadEl) loadEl.setAttribute("aria-hidden", target === "loading" ? "false" : "true");
    if (okEl) okEl.setAttribute("aria-hidden", target === "success" ? "false" : "true");
    if (target === "loading") {
      btn.setAttribute("aria-busy", "true");
    } else {
      btn.removeAttribute("aria-busy");
    }
  }

  function registerContainer(rootEl) {
    if (!rootEl || typeof rootEl.querySelectorAll !== "function") return;
    _bindGlobalListeners();
    rootEl.querySelectorAll(".atc-animated-btn").forEach((btn) => {
      _getMotionState(btn);
      _buttons.add(btn);
    });
  }

  async function trigger(btn, addFn, options = {}) {
    if (!btn || typeof addFn !== "function") return false;
    if (btn.disabled || btn.classList.contains("is-out-of-stock")) return false;
    const st = _getMotionState(btn);
    if (st.busy || btn.dataset.atcBusy === "1") return false;

    if (st.resetTimer) {
      clearTimeout(st.resetTimer);
      st.resetTimer = null;
    }

    if (window.matchMedia && window.matchMedia("(hover: none), (pointer: coarse)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      btn.classList.remove("is-touch-shimmer");
      void btn.offsetWidth;
      btn.classList.add("is-touch-shimmer");
      setTimeout(() => btn.classList.remove("is-touch-shimmer"), 800);
    }

    st.busy = true;
    btn.dataset.atcBusy = "1";
    st.wasNear = false;
    st.curX = 0;
    st.curY = 0;
    st.targetX = 0;
    st.targetY = 0;
    btn.style.setProperty("--mag-x", "0px");
    btn.style.setProperty("--mag-y", "0px");
    btn.classList.remove("is-magnetic-active");
    if (options.setDisabled) {
      btn.disabled = true;
    }
    setState(btn, "loading");

    const startedAt = Date.now();
    let added = false;
    try {
      const raw = addFn();
      added = (raw && typeof raw.then === "function") ? await raw : Boolean(raw);
    } catch (err) {
      console.error("Add to cart error:", err);
      added = false;
    }

    if (!added) {
      st.busy = false;
      delete btn.dataset.atcBusy;
      if (options.setDisabled) {
        btn.disabled = typeof options.isOutOfStock === "function" ? Boolean(options.isOutOfStock()) : false;
      }
      setState(btn, "idle");
      return false;
    }

    const minLoadingMs = (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) ? 0 : 220;
    const remaining = Math.max(0, minLoadingMs - (Date.now() - startedAt));
    if (remaining > 0) {
      await new Promise((resolve) => setTimeout(resolve, remaining));
    }

    st.busy = false;
    delete btn.dataset.atcBusy;
    if (options.setDisabled) {
      btn.disabled = typeof options.isOutOfStock === "function" ? Boolean(options.isOutOfStock()) : false;
    }
    const idAttr = btn.dataset.id;
    const stillInCart = idAttr != null && idAttr !== "" ? isInCart(idAttr) : true;
    setState(btn, stillInCart ? "success" : "idle");
    return true;
  }

  return { buttonContentHTML, setState, registerContainer, trigger };
})();
window.DazzleAddToCartAnim = DazzleAddToCartAnim;

// ---- Product Card HTML ----
function productCardHTML(p, options = {}) {
  const useAnimatedAtc = Boolean(options && typeof options === "object" && options.animatedAddToCart === true);
  const rawId = String(p.id ?? "");
  const attrId = escapeHtml(rawId);
  const encodedId = encodeURIComponent(rawId);
  const inWish = isInWishlist(rawId);
  const badgesHTML = (Array.isArray(p.badges) ? p.badges : []).map(b => {
    const safeBadgeSlug = String(b || "").replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase();
    return `<span class="badge badge-${escapeHtml(safeBadgeSlug)}">${escapeHtml(b)}</span>`;
  }).join("");
  const outOfStock = !p.inStock ? '<span class="badge badge-oos">Out of Stock</span>' : "";
  const detailUrl = `product-details.html?id=${encodedId}`;

  const actualPrice = parseFloat(p.oldPrice) || 0;
  const sellingPrice = parseFloat(p.price) || 0;
  let discountTagHTML = "";
  if (p.isCombo && p.discount) {
    discountTagHTML = `<span class="product-discount-tag">${escapeHtml(p.discount)}</span>`;
  } else if (actualPrice > sellingPrice && actualPrice > 0) {
    const discountPercent = Math.round(((actualPrice - sellingPrice) / actualPrice) * 100);
    if (discountPercent > 0) {
      discountTagHTML = `<span class="product-discount-tag">${discountPercent}% OFF</span>`;
    }
  }

  // Resolve display image safely
  let displayImg = p.img || "";
  const isDefaultLocal = !displayImg || displayImg === "product_flower_necklace.jpg" || displayImg === "product_pearl_earrings.jpg";
  if ((isDefaultLocal || !displayImg.startsWith("http")) && Array.isArray(p.images) && p.images.length) {
    const cloudImg = p.images.find(im => typeof im === "string" && (im.startsWith("http://") || im.startsWith("https://")));
    if (cloudImg) {
      displayImg = cloudImg;
    } else if (p.images[0]) {
      displayImg = p.images[0];
    }
  }
  const safeImg = sanitizeUrl(displayImg, "product_flower_necklace.jpg");
  const safeName = escapeHtml(p.name || "");
  const inCart = useAnimatedAtc && p.inStock && isInCart(rawId);

  return `
  <div class="product-card" data-id="${attrId}" onclick="handleCardClick(event, this.dataset.id)" style="cursor:pointer">
    <div class="product-img-wrap">
      <img src="${escapeHtml(safeImg)}" alt="${safeName}" loading="lazy">
      <div class="product-badges">${badgesHTML}${outOfStock}</div>
      <div class="product-img-actions">
        <button type="button" class="btn-icon wish-toggle${inWish ? " active" : ""}" data-id="${attrId}" onclick="event.stopPropagation();handleWishToggle(this, this.dataset.id)" title="Wishlist">♥</button>
      </div>
      ${discountTagHTML}
    </div>
    <div class="product-body">
      <h4 class="product-name"><a href="${escapeHtml(detailUrl)}" onclick="event.stopPropagation()">${safeName}</a></h4>
      <div class="product-rating">
        <span class="stars">${renderStars(p.rating || 5)}</span>
        <span class="rating-count">(${Number(p.reviews || 0)})</span>
      </div>
      <div class="product-price-wrap">
        <span class="product-price">₹${Number(p.price || 0).toLocaleString()}</span>
        ${actualPrice > sellingPrice ? `<span class="product-price-old">₹${Number(p.oldPrice || 0).toLocaleString()}</span>` : ""}
      </div>
      ${useAnimatedAtc
        ? `<button type="button" class="btn btn-dark btn-sm atc-animated-btn${!p.inStock ? " is-out-of-stock" : ""}" data-id="${attrId}" data-state="${inCart ? "success" : "idle"}" onclick="event.stopPropagation();DazzleAddToCartAnim.trigger(this, () => addToCart(this.dataset.id))" ${!p.inStock ? "disabled aria-disabled=\"true\"" : ""}>${DazzleAddToCartAnim.buttonContentHTML({ inStock: p.inStock, includeBagIcon: false, initialState: inCart ? "success" : "idle" })}</button>`
        : `<button type="button" class="btn btn-dark btn-sm" data-id="${attrId}" onclick="event.stopPropagation();addToCart(this.dataset.id)" ${!p.inStock ? "disabled style='opacity:.5;cursor:not-allowed'" : ""}>${!p.inStock ? "Out of Stock" : "Add to Cart"}</button>`}
    </div>
  </div>`;
}

function handleCardClick(event, id) {
  if (event.target.closest("button") || event.target.closest("a") || event.target.closest(".wish-toggle") || event.target.closest(".btn") || event.target.closest(".btn-icon")) {
    return;
  }
  if (!id) return;
  window.location.href = `product-details.html?id=${encodeURIComponent(id)}`;
}

// ---- Review Card HTML ----
function reviewCardHTML(r) {
  const safeName = escapeHtml(r.name || "Customer");
  const initial = (safeName && safeName[0]) ? safeName[0].toUpperCase() : "D";
  const safeDate = escapeHtml(r.date || "");
  const safeText = escapeHtml(r.text || "");
  const safeProduct = r.product ? escapeHtml(r.product) : "";

  return `
  <div class="review-card">
    <div class="review-header">
      <div class="reviewer-avatar">${initial}</div>
      <div>
        <div class="reviewer-name">${safeName}</div>
        <div class="stars-row">${renderStars(r.rating || 5)}</div>
        <div class="review-date">${safeDate}</div>
      </div>
    </div>
    <p class="review-text">&ldquo;${safeText}&rdquo;</p>
    ${safeProduct ? `<div style="font-size:0.75rem;color:var(--gold);margin-top:0.6rem;font-weight:600;"><i class="fa fa-gem" style="margin-right:4px;"></i>${safeProduct}</div>` : ''}
    ${r.verified ? '<div class="review-verified">✓ Verified Purchase</div>' : ''}
  </div>`;
}

// ---- Wishlist toggle handler ----
function handleWishToggle(btn, id) {
  const added = toggleWishlist(id);
  btn.classList.toggle("active", added);
}

// ---- Mobile menu ----
function initMobileMenu() {
  const hamburger = document.querySelector(".hamburger");
  const menu = document.querySelector(".mobile-menu");
  const close = document.querySelector(".mobile-menu-close");
  if (!hamburger || !menu) return;
  hamburger.addEventListener("click", () => menu.classList.add("open"));
  if (close) close.addEventListener("click", () => menu.classList.remove("open"));
  menu.addEventListener("click", e => { if (e.target === menu) menu.classList.remove("open"); });
}

// ---- Scroll navbar ----
function initScrollNav() {
  const nav = document.querySelector(".navbar");
  if (!nav) return;
  window.addEventListener("scroll", () => {
    nav.classList.toggle("scrolled", window.scrollY > 20);
  });
}

// ---- Active nav link ----
function setActiveNavLink() {
  const page = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav-link, .mobile-nav-link").forEach(link => {
    const href = link.getAttribute("href");
    if (href === page) link.classList.add("active");
  });
}

// ---- FAQ accordion ----
function initFAQ() {
  document.querySelectorAll(".faq-item").forEach(item => {
    const q = item.querySelector(".faq-q");
    if (q) q.addEventListener("click", () => item.classList.toggle("open"));
  });
}

// ---- Countdown timer ----
function initCountdown(endTimeMs) {
  function tick() {
    const diff = endTimeMs - Date.now();
    if (diff <= 0) return;
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    const pad = n => String(n).padStart(2, "0");
    const els = {
      days: document.getElementById("cd-days"),
      hours: document.getElementById("cd-hours"),
      mins: document.getElementById("cd-mins"),
      secs: document.getElementById("cd-secs"),
    };
    if (els.days) els.days.textContent = pad(d);
    if (els.hours) els.hours.textContent = pad(h);
    if (els.mins) els.mins.textContent = pad(m);
    if (els.secs) els.secs.textContent = pad(s);
  }
  tick();
  setInterval(tick, 1000);
}

// ---- Orders tab switching & rendering ----
function renderOrdersPage() {
  const container = document.getElementById("panel-all");
  if (!container) return;

  const orders = DazzleStore.getOrders();
  const tabs = document.querySelectorAll(".orders-tab");
  let activeTab = "panel-all";

  tabs.forEach(tab => {
    if (tab.classList.contains("active")) {
      activeTab = tab.dataset.panel || "panel-all";
    }
  });

  const statusFilter = activeTab.replace("panel-", ""); // 'all', 'processing', 'shipped', 'delivered', 'cancelled'

  const filtered = statusFilter === "all"
    ? orders
    : orders.filter(o => (o.status || "").toLowerCase() === statusFilter);

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="padding:3rem 1rem">
        <div class="empty-icon">📦</div>
        <h3 class="empty-title">No ${statusFilter === "all" ? "" : statusFilter} orders found</h3>
        <p class="empty-sub">When you place orders, they will appear here with live tracking.</p>
        <a href="shop.html" class="btn btn-gold btn-sm">Explore Collection</a>
      </div>`;
    return;
  }

  function getStatusClass(status) {
    const s = (status || "").toLowerCase();
    if (s === "delivered") return "status-delivered";
    if (s === "shipped" || s === "out for delivery") return "status-shipped";
    if (s === "processing" || s === "packed") return "status-processing";
    return "status-processing";
  }

  function renderTracking(status) {
    const s = (status || "").toLowerCase();
    const steps = ["Confirmed", "Packed", "Shipped", "Delivered"];
    let activeIdx = 0;
    if (s === "packed") activeIdx = 1;
    else if (s === "shipped" || s === "out for delivery") activeIdx = 2;
    else if (s === "delivered") activeIdx = 3;

    return `
      <div class="tracking-steps">
        ${steps.map((st, i) => {
          let cls = "";
          let dotContent = "";
          if (i < activeIdx || (i === activeIdx && activeIdx === 3)) {
            cls = "done";
            dotContent = "&#10003;";
          } else if (i === activeIdx) {
            cls = "current";
            dotContent = i === 2 ? "&#x2708;" : "&#9679;";
          }
          return `
            <div class="tracking-step ${cls}">
              <div class="tracking-dot">${dotContent}</div>
              <div class="tracking-label">${st}</div>
            </div>`;
        }).join("")}
      </div>`;
  }

  container.innerHTML = filtered.map(order => {
    const itemsHTML = (order.items || []).map(item => {
      const itemIdStr = item && item.id != null ? String(item.id) : "";
      const isComboItem = Boolean(item.isCombo || (Array.isArray(item.comboItems) && item.comboItems.length) || String(item.category || "").toLowerCase() === "combos");
      const comboList = Array.isArray(item.comboItems) ? item.comboItems : [];
      const itemHref = itemIdStr ? `product-details.html?id=${encodeURIComponent(itemIdStr)}` : "#";
      const safeItemImg = escapeHtml(sanitizeUrl(item.img || 'product_flower_necklace.jpg', 'product_flower_necklace.jpg'));
      const safeItemName = escapeHtml(item.name || 'Jewellery');
      return `
      <div class="order-item">
        <a href="${itemHref}" class="order-item-img"><img src="${safeItemImg}" alt="${safeItemName}"></a>
        <div>
          <div class="order-item-name">
            <a href="${itemHref}" style="color:inherit;text-decoration:none">${safeItemName}</a>
            ${isComboItem ? '<span class="cart-combo-badge">Combo Set</span>' : ''}
          </div>
          <div class="order-item-meta">Qty: ${Number(item.qty) || 1} ${item.variant ? '&nbsp;|&nbsp; ' + escapeHtml(item.variant) : ''}</div>
          ${comboList.length ? `<div class="cart-combo-includes">Includes: ${comboList.map(ci => escapeHtml(ci)).join(" · ")}</div>` : ''}
        </div>
        <div class="order-item-price">₹${Number((item.price || 0) * (item.qty || 1)).toLocaleString()}</div>
      </div>
    `;
    }).join("");

    const safeOrderId = escapeHtml(order.id || '');
    const safeCustomer = escapeHtml(order.customer || 'Customer');
    const safeDate = escapeHtml(order.date || 'Recent');
    const safeMethod = escapeHtml(order.paymentMethod || 'Online');
    const safePayStatus = escapeHtml(order.paymentStatus || 'Pending');
    const rawFirstId = (order.items && order.items[0] && order.items[0].id != null) ? String(order.items[0].id) : "1";
    const encodedFirstId = encodeURIComponent(rawFirstId);

    return `
      <div class="order-card" style="margin-bottom:1.5rem">
        <div class="order-header">
          <div>
            <div class="order-id">Order #${safeOrderId}</div>
            <div class="order-date">Placed on ${safeDate} &bull; Customer: ${safeCustomer}</div>
          </div>
          <span class="order-status ${getStatusClass(order.status)}">${escapeHtml(order.status || '')}</span>
        </div>
        <div class="order-body">
          ${renderTracking(order.status)}
          <div class="order-items">
            ${itemsHTML}
          </div>
          <div class="order-footer">
            <div>
              <div class="order-total-label">
                Order Total &bull; ${safeMethod}
                <span style="margin-left:6px;font-size:0.7rem;padding:2px 6px;border-radius:4px;font-weight:700;background:${safePayStatus.toLowerCase()==='paid'?'#e6f4ea':'#fef7e0'};color:${safePayStatus.toLowerCase()==='paid'?'#137333':'#b06000'}">
                  ${safePayStatus.toUpperCase()}
                </span>
              </div>
              <div class="order-total-value">₹${Number(order.total || 0).toLocaleString()}</div>
              ${order.razorpay_payment_id ? `<div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px;font-family:monospace">Payment ID: ${escapeHtml(order.razorpay_payment_id)}</div>` : ''}
            </div>
            <div class="order-actions">
              <button type="button" class="btn btn-outline btn-sm btn-order-invoice" data-order-id="${safeOrderId}">Invoice</button>
              ${((order.status || '').toLowerCase() === 'delivered')
                ? `<a href="product-details.html?id=${encodedFirstId}&order_id=${encodeURIComponent(order.id || '')}" class="btn btn-gold btn-sm" style="display:inline-flex;align-items:center;gap:4px;"><i class="fa fa-pen"></i> Write Review &rarr;</a>`
                : `<button type="button" class="btn btn-ghost btn-sm btn-order-rate-wait">Rate &amp; Review</button>`
              }
              <button type="button" class="btn btn-gold btn-sm btn-order-reorder" data-order-id="${safeOrderId}">Reorder</button>
            </div>
          </div>
        </div>
      </div>`;
  }).join("");

  container.querySelectorAll(".btn-order-invoice").forEach(btn => {
    btn.addEventListener("click", () => showToast("Invoice downloaded for Order #" + (btn.dataset.orderId || "")));
  });
  container.querySelectorAll(".btn-order-rate-wait").forEach(btn => {
    btn.addEventListener("click", () => showToast("Review writing becomes available once your piece is delivered."));
  });
  container.querySelectorAll(".btn-order-reorder").forEach(btn => {
    btn.addEventListener("click", () => {
      const targetOrder = filtered.find(o => String(o.id) === String(btn.dataset.orderId || ""));
      if (!targetOrder || !Array.isArray(targetOrder.items) || targetOrder.items.length === 0) {
        showToast("No items found in this order.");
        return;
      }
      let addedCount = 0;
      targetOrder.items.forEach(it => {
        if (it && it.id != null && DazzleStore.getCatalogItemById(it.id)) {
          if (addToCart(it.id, Number(it.qty) || 1, it.variant || null, it.img || null)) {
            addedCount += 1;
          }
        }
      });
      if (addedCount > 0) {
        showToast(`✦ Added ${addedCount} item${addedCount > 1 ? "s" : ""} from Order #${targetOrder.id} to cart!`);
      } else {
        showToast("Items from this order are currently unavailable.");
      }
    });
  });
}

function initOrderTabs() {
  const tabs = document.querySelectorAll(".orders-tab");
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      renderOrdersPage();
    });
  });
  renderOrdersPage();
}

// ---- Copy coupon ----
function copyCoupon(code) {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(code).then(() => showToast("✦ Coupon code copied: " + code));
  } else {
    showToast("✦ Coupon code: " + code);
  }
}

// ---- Homepage Hydration ----
function hydrateHomePage() {
  const hp = DazzleStore.getHomepage();
  if (!hp) return;

  // 1. Announcement Bar
  const annEl = document.querySelector(".announcement-bar");
  if (annEl && hp.announcement) {
    if (hp.announcement.enabled === false) {
      annEl.style.display = "none";
    } else {
      annEl.style.display = "";
      let annText = (hp.announcement.text || '').replace(/(\d+)\?/g, '₹$1').replace(/\?(\d+)/g, '₹$1');
      let annLink = (hp.announcement.linkText || 'View Offers →').trim();
      if (annLink.endsWith('?')) annLink = annLink.replace(/\s*\?+$/, '') + ' →';
      else if (!annLink.includes('→') && !annLink.includes('&rarr;')) annLink += ' →';
      annLink = annLink.replace(/&rarr;/g, '→');
      const safeAnnUrl = sanitizeUrl(hp.announcement.linkUrl, "offers.html");
      annEl.textContent = "";
      annEl.appendChild(document.createTextNode(annText + " "));
      const aEl = document.createElement("a");
      aEl.href = safeAnnUrl;
      aEl.textContent = annLink;
      annEl.appendChild(aEl);
    }
  }

  // 2. Hero Section
  const heroEl = document.querySelector(".hero");
  if (heroEl && hp.hero) {
    if (hp.hero.enabled === false) {
      heroEl.style.display = "none";
    } else {
      heroEl.style.display = "";
      const bgImg = heroEl.querySelector(".hero-bg img");
      if (bgImg && hp.hero.bgImg) bgImg.src = sanitizeUrl(hp.hero.bgImg, bgImg.getAttribute("src") || "");

      const tagEl = heroEl.querySelector(".hero-tag");
      if (tagEl && hp.hero.tag) tagEl.innerHTML = sanitizeRichTextHtml(hp.hero.tag);

      const titleEl = heroEl.querySelector(".hero-title");
      if (titleEl && hp.hero.title) titleEl.innerHTML = sanitizeRichTextHtml(hp.hero.title);

      const subEl = heroEl.querySelector(".hero-sub");
      if (subEl && hp.hero.desc) subEl.innerHTML = sanitizeRichTextHtml(hp.hero.desc);

      const btns = heroEl.querySelectorAll(".hero-btns a");
      if (btns.length >= 1 && hp.hero.btn1Text) {
        let b1 = (hp.hero.btn1Text || 'Shop Collection →').trim();
        if (b1.endsWith('?')) b1 = b1.replace(/\s*\?+$/, '') + ' →';
        btns[0].textContent = b1.replace(/&rarr;/g, '→');
        if (hp.hero.btn1Url) btns[0].href = sanitizeUrl(hp.hero.btn1Url, "shop.html");
      }
      if (btns.length >= 2 && hp.hero.btn2Text) {
        btns[1].textContent = String(hp.hero.btn2Text).replace(/&rarr;/g, '→');
        if (hp.hero.btn2Url) btns[1].href = sanitizeUrl(hp.hero.btn2Url, "#");
      }
    }
  }

  // 3. Categories Strip
  const catSection = document.getElementById("categories");
  if (catSection && hp.categories) {
    if (hp.categories.enabled === false) {
      catSection.style.display = "none";
    } else {
      catSection.style.display = "";
      const catGrid = catSection.querySelector(".cat-grid");
      if (catGrid) {
        const cats = DazzleStore.getCategories();
        catGrid.innerHTML = cats.map(c => `
          <a href="shop.html?category=${encodeURIComponent(c.id || '')}" class="cat-card">
            <div class="cat-img"><img src="${escapeHtml(sanitizeUrl(c.img, 'product_flower_necklace.jpg'))}" alt="${escapeHtml(c.name || '')}"></div>
            <div class="cat-body">
              <div class="cat-name">${escapeHtml(c.name || '')}</div>
              <div class="cat-count">${Number(c.count || 0)} Products</div>
            </div>
          </a>
        `).join("");
      }
    }
  }

  // 4. New Arrivals
  const newArrSection = document.querySelector("#new-arrivals-grid")?.closest(".section");
  if (newArrSection && hp.newArrivals) {
    if (hp.newArrivals.enabled === false) {
      newArrSection.style.display = "none";
    } else {
      newArrSection.style.display = "";
      const grid = document.getElementById("new-arrivals-grid");
      if (grid) {
        const count = hp.newArrivals.count || 4;
        const prods = DazzleStore.getProducts();
        grid.innerHTML = prods.slice(0, count).map(productCardHTML).join("");
      }
    }
  }

  // 5. Featured Collection
  const featSection = document.querySelector(".featured-banner");
  if (featSection && hp.featured) {
    if (hp.featured.enabled === false) {
      featSection.style.display = "none";
    } else {
      featSection.style.display = "";
      const imgEl = featSection.querySelector(".featured-img img");
      if (imgEl && hp.featured.img) imgEl.src = sanitizeUrl(hp.featured.img, imgEl.getAttribute("src") || "");

      const tagEl = featSection.querySelector(".section-tag");
      if (tagEl && hp.featured.tag) tagEl.innerHTML = sanitizeRichTextHtml(hp.featured.tag);

      const titleEl = featSection.querySelector(".featured-title");
      if (titleEl && hp.featured.title) titleEl.innerHTML = sanitizeRichTextHtml(hp.featured.title);

      const descEl = featSection.querySelector(".featured-desc");
      if (descEl && hp.featured.desc) {
        descEl.innerHTML = sanitizeRichTextHtml(hp.featured.desc.replace(/\s*\?\s*/g, ' &mdash; '));
      }

      const stats = featSection.querySelectorAll(".featured-stats > div");
      if (stats.length >= 3) {
        if (hp.featured.stat1Num) stats[0].querySelector(".stat-num").textContent = hp.featured.stat1Num;
        if (hp.featured.stat1Label) stats[0].querySelector(".stat-label").textContent = hp.featured.stat1Label;
        if (hp.featured.stat2Num) stats[1].querySelector(".stat-num").textContent = hp.featured.stat2Num;
        if (hp.featured.stat2Label) stats[1].querySelector(".stat-label").textContent = hp.featured.stat2Label;
        if (hp.featured.stat3Num) {
          stats[2].querySelector(".stat-num").textContent = String(hp.featured.stat3Num).replace(/\?+$/, '★');
        }
        if (hp.featured.stat3Label) stats[2].querySelector(".stat-label").textContent = hp.featured.stat3Label;
      }

      const btnEl = featSection.querySelector(".featured-content a.btn");
      if (btnEl) {
        if (hp.featured.btnText) {
          let fb = hp.featured.btnText.trim();
          if (fb.endsWith('?')) fb = fb.replace(/\s*\?+$/, '') + ' →';
          btnEl.textContent = fb.replace(/&rarr;/g, '→');
        }
        if (hp.featured.btnUrl) btnEl.href = sanitizeUrl(hp.featured.btnUrl, "shop.html");
      }
    }
  }

  // 6. Why Choose Us
  const whySection = document.querySelector(".features-grid")?.closest(".section");
  if (whySection && hp.whyChooseUs) {
    if (hp.whyChooseUs.enabled === false) {
      whySection.style.display = "none";
    } else {
      whySection.style.display = "";
      const grid = whySection.querySelector(".features-grid");
      if (grid && hp.whyChooseUs.items) {
        grid.innerHTML = hp.whyChooseUs.items.map(item => {
          const safeIcon = String(item.icon || "fa-gem").replace(/[^a-zA-Z0-9_-]/g, "");
          return `
          <div class="feature-card">
            <div class="feature-icon"><i class="fa ${escapeHtml(safeIcon)}"></i></div>
            <h4 class="feature-title">${escapeHtml(item.title || "")}</h4>
            <p class="feature-text">${escapeHtml(item.desc || "")}</p>
          </div>`;
        }).join("");
      }
    }
  }

  // 7. Customer Reviews
  const reviewsSection = document.querySelector(".reviews-section");
  if (reviewsSection && hp.reviewsSection) {
    if (hp.reviewsSection.enabled === false) {
      reviewsSection.style.display = "none";
    } else {
      reviewsSection.style.display = "";
      const rv = document.getElementById("home-reviews");
      if (rv) {
        if (typeof window.renderHomeReviews === "function") {
          window.renderHomeReviews();
        } else {
          const approved = DazzleStore.getReviews().filter(r => r.approved !== false);
          rv.innerHTML = approved.slice(0, 3).map(reviewCardHTML).join("");
        }
      }
    }
  }

  // 8. Instagram Section
  const instaSection = document.querySelector(".instagram-section");
  if (instaSection && hp.instagram) {
    if (hp.instagram.enabled === false) {
      instaSection.style.display = "none";
    } else {
      instaSection.style.display = "";
      const titleEl = instaSection.querySelector(".section-title");
      if (titleEl && hp.instagram.handle) titleEl.textContent = hp.instagram.handle;
      const subEl = instaSection.querySelector(".section-subtitle");
      if (subEl && hp.instagram.subtitle) subEl.textContent = hp.instagram.subtitle;
    }
  }
}

// ---- Hydrate Site Footer ----
function hydrateFooter() {
  const settings = DazzleStore.getSettings();
  if (!settings) return;

  // Update footer brand name/tagline if present
  document.querySelectorAll(".footer-brand-name").forEach(el => {
    el.textContent = settings.siteName || "Dazzle by Dua";
  });
  document.querySelectorAll(".footer-brand-tag").forEach(el => {
    el.textContent = settings.tagline || "Fine Jewellery";
  });
}


// ---- Global Button & Arrow Sanitizer ----
function sanitizeButtonArrows() {
  document.querySelectorAll('a, button, .btn').forEach(el => {
    // Only inspect interactive buttons, links, and banners
    if (el.matches('.btn, .btn-gold, .btn-outline, .btn-dark, .announcement-bar a, .hero-btns a, .featured-content a, .section-header a')) {
      let html = el.innerHTML.trim();
      if (html.endsWith('?') || /\s\?$/.test(html)) {
        el.innerHTML = html.replace(/\s*\?+$/, '') + ' &rarr;';
      }
    }
  });
}

// ---- Offers Page Hydration ----
function hydrateOffersPage() {
  const currentOffersGrid = document.querySelector("#current-offers .grid-3");
  const combosGrid = document.querySelector("#combos .grid-3");
  const offersData = DazzleStore.getOffers();

  if (currentOffersGrid && offersData.coupons) {
    currentOffersGrid.innerHTML = offersData.coupons.filter(c => c && c.active !== false).map((c, idx) => {
      const cType = String(c.type || "percent").toLowerCase();
      const isFreeShip = cType === "free_shipping" || String(c.code || "").toUpperCase() === "FREESHIP";
      const isFreeDel = cType === "free_delivery";
      const isFixed = cType === "fixed";
      const safeDiscount = escapeHtml(c.discount ?? 0);
      let valDisplay = `${safeDiscount}% <span>OFF</span>`;
      if (isFreeShip) {
        valDisplay = `FREE <span>SHIPPING</span>`;
      } else if (isFreeDel) {
        valDisplay = `FREE <span>DELIVERY</span>`;
      } else if (isFixed) {
        valDisplay = `₹${Number(c.discount || 0).toLocaleString()} <span>OFF</span>`;
      }
      const isFeatured = idx === 1 ? " featured-offer" : "";
      const badgeStyle = idx === 1 ? ' style="background:var(--gold);color:#fff"' : "";
      const safeCode = escapeHtml(c.code || "");

      const actionHTML = isFreeShip
        ? `<span class="offer-auto-badge">&#10003; Auto-Applied</span><a href="shop.html" class="btn btn-outline btn-sm">Shop Now</a>`
        : `<span class="offer-code-box js-copy-coupon" data-code="${safeCode}" title="Click to copy code">${safeCode}</span>
           <button type="button" class="btn btn-gold btn-sm js-copy-coupon" data-code="${safeCode}">Copy Code</button>`;

      return `
      <div class="current-offer-card${isFeatured}">
        <div class="current-offer-top">
          <div class="current-offer-badge"${badgeStyle}>${escapeHtml(c.badge || 'Offer')}</div>
          <div class="current-offer-val">${valDisplay}</div>
        </div>
        <div class="current-offer-body">
          <h3 class="current-offer-title">${escapeHtml(c.title || c.code || '')}</h3>
          <p class="current-offer-desc">${escapeHtml(c.desc || '')}</p>
          <div class="current-offer-meta">&#10022; Min. order ₹${Number(c.minOrder || 0).toLocaleString()}</div>
          <div class="current-offer-code-row">
            ${actionHTML}
          </div>
        </div>
      </div>`;
    }).join("");

    currentOffersGrid.querySelectorAll(".js-copy-coupon").forEach(el => {
      el.addEventListener("click", () => copyCoupon(el.dataset.code || ""));
    });
  }

  if (combosGrid && offersData.combos) {
    const normalizedCombos = offersData.combos.map(rawCb => DazzleStore.normalizeComboAsProduct(rawCb)).filter(Boolean);
    combosGrid.innerHTML = normalizedCombos.map(cb => {
      const components = Array.isArray(cb.components) && cb.components.length
        ? cb.components
        : (cb.images || []).map((img, i) => ({ name: (cb.items && cb.items[i]) || "Item", img, isGiftPackaging: false }));

      const imgsHTML = components.map((comp, i) => {
        const plus = i > 0 ? '<span class="combo-plus" aria-hidden="true">+</span>' : "";
        if (comp.isGiftPackaging || !comp.img) {
          return `${plus}<div class="combo-product-img combo-gift-tile" title="${escapeHtml(comp.name)}"><i class="fa fa-gift" aria-hidden="true"></i><span>Gift Box</span></div>`;
        }
        return `${plus}<div class="combo-product-img"><img src="${escapeHtml(sanitizeUrl(comp.img, 'product_flower_necklace.jpg'))}" alt="${escapeHtml(comp.name)}" loading="lazy"></div>`;
      }).join("");

      const itemsListHTML = (cb.items || []).map(item => `<li>${escapeHtml(item)}</li>`).join("");
      const safeComboId = escapeHtml(cb.id);
      const safeComboName = escapeHtml(cb.name || "Combo");
      const detailUrl = `product-details.html?id=${encodeURIComponent(cb.id)}`;
      const isOutOfStock = cb.inStock === false;
      const hasOldPrice = Number(cb.oldPrice || 0) > Number(cb.price || 0);

      return `
      <div class="combo-card${isOutOfStock ? " combo-card-oos" : ""}" data-combo-id="${safeComboId}" role="link" tabindex="0" aria-label="View ${safeComboName} details" onclick="handleComboCardClick(event, this.dataset.comboId)" onkeydown="if((event.key==='Enter'||event.key===' ')&&!event.target.closest('button,a')){event.preventDefault();handleComboCardClick(event,this.dataset.comboId);}">
        <div class="combo-header">
          <div class="combo-header-title-wrap">
            <a href="${escapeHtml(detailUrl)}" class="combo-name" onclick="event.stopPropagation()">${safeComboName}</a>
          </div>
          <span class="combo-discount">${escapeHtml(isOutOfStock ? "Out of Stock" : (cb.discount || "Special"))}</span>
        </div>
        <div class="combo-products">
          ${imgsHTML}
        </div>
        <div class="combo-body">
          <ul class="combo-includes">
            ${itemsListHTML}
          </ul>
          <a href="${escapeHtml(detailUrl)}" class="combo-view-link" onclick="event.stopPropagation()">View Set Details &rarr;</a>
          <div class="combo-price-wrap">
            <div>
              <div class="combo-price-new">₹${Number(cb.price || 0).toLocaleString()}</div>
              ${hasOldPrice ? `<div class="combo-price-old">₹${Number(cb.oldPrice || 0).toLocaleString()}</div>` : ""}
            </div>
            <button type="button" class="btn btn-gold btn-sm js-combo-add" data-combo-id="${safeComboId}" data-combo-name="${safeComboName}" ${isOutOfStock ? 'disabled style="opacity:.5;cursor:not-allowed"' : ""}>${isOutOfStock ? "Out of Stock" : "Add to Cart"}</button>
          </div>
        </div>
      </div>`;
    }).join("");

    combosGrid.querySelectorAll(".js-combo-add").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        addToCart(btn.dataset.comboId || "");
      });
    });
  }
}

function handleComboCardClick(event, comboId) {
  if (event && event.target && (event.target.closest("button") || event.target.closest(".btn") || event.target.closest(".js-combo-add") || event.target.closest("a"))) {
    return;
  }
  if (!comboId) return;
  window.location.href = `product-details.html?id=${encodeURIComponent(comboId)}`;
}

// ---- Auto-Init on DOM Ready ----

// ========================================================
// DAZZLE BY DUA - Customer Authentication UI Controller
// ========================================================

function getCustomerSessionData() {
  try {
    if (window.DazzleApi && window.DazzleApi.customer && typeof window.DazzleApi.customer.getSession === "function") {
      const sess = window.DazzleApi.customer.getSession();
      if (sess && sess.user) return sess;
    }
    const raw = sessionStorage.getItem("dazzle_customer_session") || localStorage.getItem("dazzle_customer_session");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.user) return parsed;
    }
  } catch (e) {
    console.warn("Error reading customer session data:", e);
  }
  return null;
}

async function initCustomerAuthUI() {
  const navActions = document.querySelector(".nav-actions");
  const mobileNavLinks = document.querySelector(".mobile-nav-links");
  if (!navActions && !mobileNavLinks) return;

  // Immediate synchronous detection from storage - no lag, no placeholder icon
  const session = getCustomerSessionData();
  const isAuth = Boolean(session && session.user);
  const customerUser = session ? session.user : null;

  // Always display the customer's username immediately
  renderAuthNavElements(isAuth, customerUser);

  // Background non-blocking verification with backend
  if (isAuth && window.DazzleApi && window.DazzleApi.customer) {
    window.DazzleApi.customer.me().then(profile => {
      if (profile && profile.name) {
        const cur = getCustomerSessionData();
        if (cur && (cur.user.name !== profile.name || cur.user.email !== profile.email)) {
          cur.user.name = profile.name;
          cur.user.email = profile.email;
          sessionStorage.setItem("dazzle_customer_session", JSON.stringify(cur));
          if (localStorage.getItem("dazzle_customer_session")) {
            localStorage.setItem("dazzle_customer_session", JSON.stringify(cur));
          }
          renderAuthNavElements(true, cur.user);
        }
      }
    }).catch(err => {
      if (err && err.status === 401) {
        sessionStorage.removeItem("dazzle_customer_session");
        localStorage.removeItem("dazzle_customer_session");
  localStorage.removeItem("dazzle_orders");
  localStorage.removeItem("dazzle_my_orders");
  if (window.DazzleStore && typeof window.DazzleStore._set === "function") {
    window.DazzleStore._set(window.DazzleStore.KEYS.ORDERS, []);
  }
        renderAuthNavElements(false, null);
      }
    });
  }
}

function renderAuthNavElements(isAuth, customerUser) {
  const navActions = document.querySelector(".nav-actions");
  const mobileNavLinks = document.querySelector(".mobile-nav-links");

  // Remove existing injected auth elements
  document.querySelectorAll(".nav-user-container, .user-nav-btn, .mobile-auth-link").forEach(el => el.remove());

  if (isAuth && customerUser) {
    const fullName = customerUser.name || "Customer";
    const firstName = fullName.split(" ")[0];
    const userEmail = customerUser.email || "";

    // 1. Desktop Nav Icon / Dropdown (safe DOM creation + textContent)
    if (navActions) {
      const userContainer = document.createElement("div");
      userContainer.className = "nav-user-container";

      const navBtn = document.createElement("button");
      navBtn.type = "button";
      navBtn.className = "nav-user-btn";
      navBtn.setAttribute("aria-label", "Customer Account");
      navBtn.addEventListener("click", (e) => toggleNavUserDropdown(e));

      const userIcon = document.createElement("i");
      userIcon.className = "fa fa-user-circle";
      const nameSpan = document.createElement("span");
      nameSpan.textContent = firstName;
      const chevIcon = document.createElement("i");
      chevIcon.className = "fa fa-chevron-down";
      chevIcon.style.fontSize = "0.6rem";
      chevIcon.style.marginLeft = "2px";
      navBtn.appendChild(userIcon);
      navBtn.appendChild(nameSpan);
      navBtn.appendChild(chevIcon);

      const dropdown = document.createElement("div");
      dropdown.className = "nav-user-dropdown";
      dropdown.id = "nav-user-dropdown-menu";

      const dropHeader = document.createElement("div");
      dropHeader.className = "nav-user-dropdown-header";
      const dropName = document.createElement("div");
      dropName.className = "nav-user-dropdown-name";
      dropName.textContent = fullName;
      const dropEmail = document.createElement("div");
      dropEmail.className = "nav-user-dropdown-email";
      dropEmail.textContent = userEmail;
      dropHeader.appendChild(dropName);
      dropHeader.appendChild(dropEmail);

      const logoutBtn = document.createElement("button");
      logoutBtn.type = "button";
      logoutBtn.style.cssText = "color:#C62828;width:100%;text-align:left;display:flex;align-items:center;gap:0.5rem;padding:0.75rem 1rem;background:none;border:none;cursor:pointer;font-family:inherit;font-size:0.85rem;font-weight:600;transition:all var(--transition);";
      logoutBtn.innerHTML = '<i class="fa fa-sign-out-alt"></i> Sign Out / Logout';
      logoutBtn.addEventListener("click", () => handleCustomerLogout());

      dropdown.appendChild(dropHeader);
      dropdown.appendChild(logoutBtn);
      userContainer.appendChild(navBtn);
      userContainer.appendChild(dropdown);

      const hamburger = navActions.querySelector(".hamburger");
      if (hamburger) {
        navActions.insertBefore(userContainer, hamburger);
      } else {
        navActions.appendChild(userContainer);
      }
    }

    // Update orders.html customer banner if present
    const banner = document.getElementById("customer-account-banner");
    if (banner) {
      banner.style.display = "flex";
      const nameEl = document.getElementById("banner-customer-name");
      const emailEl = document.getElementById("banner-customer-email");
      if (nameEl) nameEl.textContent = fullName;
      if (emailEl) emailEl.textContent = userEmail;
    }

    // 2. Mobile Nav Links (safe DOM creation + textContent)
    if (mobileNavLinks) {
      const li = document.createElement("li");
      li.className = "mobile-auth-link";

      const wrap = document.createElement("div");
      wrap.style.cssText = "margin-top:1.25rem;padding-top:1.25rem;border-top:1px solid var(--border);";

      const row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;gap:0.75rem;margin-bottom:0.75rem;";

      const avatar = document.createElement("div");
      avatar.style.cssText = "width:40px;height:40px;border-radius:50%;background:rgba(212,175,124,0.22);display:flex;align-items:center;justify-content:center;color:var(--gold);font-size:1.2rem;flex-shrink:0;";
      avatar.innerHTML = '<i class="fa fa-user"></i>';

      const info = document.createElement("div");
      info.style.overflow = "hidden";
      const mobName = document.createElement("div");
      mobName.style.cssText = "font-weight:700;font-size:0.92rem;color:var(--text-dark);";
      mobName.textContent = fullName;
      const mobEmail = document.createElement("div");
      mobEmail.style.cssText = "font-size:0.72rem;color:var(--text-muted);text-overflow:ellipsis;overflow:hidden;white-space:nowrap;";
      mobEmail.textContent = userEmail;
      info.appendChild(mobName);
      info.appendChild(mobEmail);

      row.appendChild(avatar);
      row.appendChild(info);

      const mobLogoutBtn = document.createElement("button");
      mobLogoutBtn.type = "button";
      mobLogoutBtn.className = "btn btn-outline btn-sm";
      mobLogoutBtn.style.cssText = "color:#C62828;border-color:rgba(198,40,40,0.35);width:100%;padding:0.6rem;margin-top:0.4rem;display:flex;align-items:center;justify-content:center;gap:0.5rem;font-size:0.8rem;border-radius:var(--radius-sm);";
      mobLogoutBtn.innerHTML = '<i class="fa fa-sign-out-alt"></i> Sign Out / Logout';
      mobLogoutBtn.addEventListener("click", () => handleCustomerLogout());

      wrap.appendChild(row);
      wrap.appendChild(mobLogoutBtn);
      li.appendChild(wrap);
      mobileNavLinks.appendChild(li);
    }

  } else {
    // Unauthenticated State: Show Sign In link / User Icon
    if (navActions) {
      const authLink = document.createElement("a");
      authLink.href = "auth.html";
      authLink.className = "nav-icon user-nav-btn";
      authLink.title = "Sign In / Register";
      authLink.innerHTML = `<i class="fa fa-user"></i>`;
      const hamburger = navActions.querySelector(".hamburger");
      if (hamburger) {
        navActions.insertBefore(authLink, hamburger);
      } else {
        navActions.appendChild(authLink);
      }
    }

    if (mobileNavLinks) {
      const li = document.createElement("li");
      li.className = "mobile-auth-link";
      li.innerHTML = `<a href="auth.html" class="mobile-nav-link" style="color:var(--gold);font-weight:600;"><i class="fa fa-user"></i> Sign In / Register</a>`;
      mobileNavLinks.appendChild(li);
    }
  }
}

async function handleCustomerLogout() {
  if (window.DazzleApi && window.DazzleApi.customer) {
    try {
      await window.DazzleApi.customer.logout();
    } catch (e) {
      console.warn("Logout error:", e);
    }
  }
  sessionStorage.removeItem("dazzle_customer_session");
  localStorage.removeItem("dazzle_customer_session");
  localStorage.removeItem("dazzle_orders");
  localStorage.removeItem("dazzle_my_orders");
  if (window.DazzleStore && typeof window.DazzleStore._set === "function") {
    window.DazzleStore._set(window.DazzleStore.KEYS.ORDERS, []);
  }
  if (typeof showToast === "function") {
    showToast("You have been signed out.");
  }
  setTimeout(() => {
    window.location.href = "auth.html?mode=login&logged_out=1";
  }, 400);
}
window.handleCustomerLogout = handleCustomerLogout;

// Automatically sync orders for authenticated customer on orders.html
async function syncAuthenticatedCustomerOrders() {
  if (window.DazzleApi && window.DazzleApi.customer && window.DazzleApi.customer.isLoggedIn()) {
    try {
      const orders = await window.DazzleApi.customer.getOrders();
      if (Array.isArray(orders)) {
        if (window.DazzleStore && typeof window.DazzleStore._set === "function") {
          window.DazzleStore._set(window.DazzleStore.KEYS.ORDERS, orders);
        }
        if (typeof renderOrdersPage === "function") {
          renderOrdersPage();
        }
      }
    } catch (e) {
      console.warn("Could not sync customer orders:", e);
    }
  }
}

// Automatically prefill checkout fields for authenticated customers
function prefillAuthenticatedCheckout() {
  if (window.DazzleApi && window.DazzleApi.customer && window.DazzleApi.customer.isLoggedIn()) {
    const session = window.DazzleApi.customer.getSession();
    if (session && session.user) {
      const nameInput = document.getElementById("ch-name");
      const emailInput = document.getElementById("ch-email");
      if (nameInput && !nameInput.value) {
        nameInput.value = session.user.name || "";
      }
      if (emailInput && !emailInput.value) {
        emailInput.value = session.user.email || "";
      }
    }
  }
}

// ---- Custom Luxury Dropdowns (Replaces Native Select Popups) ----
const initCustomSelects = (() => {
  let selectCounter = 0;
  let activeDropdown = null;
  let globalListenersBound = false;

  const valueDescriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  const indexDescriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "selectedIndex");

  function closeActiveDropdown(restoreFocus = false) {
    if (!activeDropdown) return;
    const current = activeDropdown;
    activeDropdown = null;
    current.trigger.classList.remove("is-open");
    current.trigger.setAttribute("aria-expanded", "false");
    if (current.wrapper) current.wrapper.classList.remove("is-open");
    current.menu.classList.remove("is-open", "is-dropup");
    current.menu.hidden = true;
    current.focusedIdx = -1;
    if (restoreFocus) {
      try { current.trigger.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function positionDropdown(ctx) {
    const { anchorEl, menu, isShop } = ctx;
    if (!anchorEl || !menu || menu.hidden) return;

    const rect = anchorEl.getBoundingClientRect();
    const vw = window.innerWidth || document.documentElement.clientWidth;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const edgePad = 12;
    const gap = 6;

    // Close if anchor has scrolled completely off-screen
    if (rect.bottom < 0 || rect.top > vh) {
      closeActiveDropdown(false);
      return;
    }

    const maxAllowedW = Math.max(160, vw - edgePad * 2);
    if (isShop) {
      const minW = Math.min(Math.max(rect.width, 200), maxAllowedW);
      menu.style.minWidth = `${minW}px`;
      menu.style.width = "max-content";
      menu.style.maxWidth = `${maxAllowedW}px`;
    } else {
      const targetW = Math.min(rect.width, maxAllowedW);
      menu.style.width = `${targetW}px`;
      menu.style.minWidth = `${targetW}px`;
      menu.style.maxWidth = `${maxAllowedW}px`;
    }

    menu.style.maxHeight = "300px";
    const menuRect = menu.getBoundingClientRect();
    const naturalHeight = Math.min(menu.scrollHeight || menuRect.height || 200, 300);
    const actualWidth = Math.min(menuRect.width || rect.width, maxAllowedW);

    const spaceBelow = vh - rect.bottom - edgePad;
    const spaceAbove = rect.top - edgePad;
    const openUp = spaceBelow < Math.min(naturalHeight, 180) && spaceAbove > spaceBelow;

    const availableSpace = Math.max(120, (openUp ? spaceAbove : spaceBelow) - gap);
    const maxHeight = Math.min(300, availableSpace);
    menu.style.maxHeight = `${maxHeight}px`;

    const renderedHeight = Math.min(naturalHeight, maxHeight);
    const top = openUp
      ? Math.max(edgePad, rect.top - gap - renderedHeight)
      : Math.min(vh - edgePad - renderedHeight, rect.bottom + gap);

    let left = rect.left;
    if (left + actualWidth > vw - edgePad) {
      left = rect.right - actualWidth;
    }
    left = Math.max(edgePad, Math.min(left, vw - actualWidth - edgePad));

    menu.style.top = `${Math.round(top)}px`;
    menu.style.left = `${Math.round(left)}px`;
    menu.classList.toggle("is-dropup", openUp);
  }

  function bindGlobalListeners() {
    if (globalListenersBound) return;
    globalListenersBound = true;

    document.addEventListener("pointerdown", (e) => {
      if (!activeDropdown) return;
      const t = e.target;
      if (activeDropdown.menu.contains(t) || activeDropdown.anchorEl.contains(t) || activeDropdown.trigger.contains(t)) {
        return;
      }
      closeActiveDropdown(false);
    }, true);

    window.addEventListener("resize", () => {
      if (activeDropdown) positionDropdown(activeDropdown);
    });

    window.addEventListener("scroll", (e) => {
      if (!activeDropdown) return;
      if (e.target && activeDropdown.menu.contains(e.target)) return;
      positionDropdown(activeDropdown);
    }, true);

    document.addEventListener("keydown", (e) => {
      if (!activeDropdown) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeActiveDropdown(true);
      } else if (e.key === "Tab") {
        closeActiveDropdown(false);
      }
    });
  }

  function enhanceSelect(selectEl) {
    if (!selectEl || selectEl.dataset.dazzleEnhanced === "1") return;
    if (selectEl.multiple || (selectEl.size && selectEl.size > 1)) return;

    selectEl.dataset.dazzleEnhanced = "1";
    const uid = ++selectCounter;
    const menuId = `dazzle-select-menu-${uid}`;
    const triggerId = `dazzle-select-trigger-${uid}`;

    const isShop = selectEl.classList.contains("shop-select");
    const isPolicy = selectEl.classList.contains("policy-select");
    const isForm = !isShop && !isPolicy;

    const wrapper = isShop
      ? selectEl.closest(".filter-select-wrapper")
      : (isPolicy ? selectEl.closest(".policy-dropdown-wrapper") : null);

    // Hide native <select> from touch, pointer, and focus so Android Chrome never triggers native popup
    selectEl.classList.add("dazzle-native-select-hidden");
    selectEl.setAttribute("tabindex", "-1");
    selectEl.setAttribute("aria-hidden", "true");

    // Build custom trigger button
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.id = triggerId;
    trigger.className = "dazzle-select-trigger " + (
      isShop ? "dazzle-select-trigger--shop"
      : isPolicy ? "dazzle-select-trigger--policy"
      : "dazzle-select-trigger--form"
    );
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", menuId);

    const ariaLabel = selectEl.getAttribute("aria-label");
    if (ariaLabel) trigger.setAttribute("aria-label", ariaLabel);

    const valueSpan = document.createElement("span");
    valueSpan.className = "dazzle-select-value";
    trigger.appendChild(valueSpan);

    if (!isPolicy) {
      const chevron = document.createElement("span");
      chevron.className = "dazzle-select-chevron";
      chevron.setAttribute("aria-hidden", "true");
      chevron.innerHTML = '<svg width="10" height="6" viewBox="0 0 10 6" fill="none"><path d="M1 1L5 5L9 1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      trigger.appendChild(chevron);
    }

    selectEl.insertAdjacentElement("afterend", trigger);

    // Re-point any <label for="selectId"> to the custom trigger so tapping label never activates native select
    if (selectEl.id) {
      const escapedId = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(selectEl.id) : selectEl.id;
      document.querySelectorAll(`label[for="${escapedId}"]`).forEach((lbl) => {
        lbl.htmlFor = triggerId;
      });
    }

    // Build floating menu portal on document.body
    const menu = document.createElement("ul");
    menu.id = menuId;
    menu.className = "dazzle-select-menu";
    menu.setAttribute("role", "listbox");
    menu.hidden = true;
    document.body.appendChild(menu);

    const anchorEl = wrapper || trigger;
    const ctx = {
      selectEl,
      trigger,
      valueSpan,
      menu,
      wrapper,
      anchorEl,
      isShop,
      isPolicy,
      isForm,
      optionButtons: [],
      focusedIdx: -1
    };

    function syncSelectedUI() {
      const opts = selectEl.options;
      const selIdx = selectEl.selectedIndex >= 0 ? selectEl.selectedIndex : 0;
      const selOpt = opts[selIdx];

      valueSpan.textContent = selOpt ? selOpt.textContent.trim() : "";
      if (isForm) {
        trigger.classList.toggle("is-placeholder", !selOpt || selOpt.value === "");
      }

      ctx.optionButtons.forEach((btn, idx) => {
        const isSel = idx === selIdx;
        btn.classList.toggle("is-selected", isSel);
        btn.setAttribute("aria-selected", isSel ? "true" : "false");
      });
    }

    function setFocusedOption(idx) {
      ctx.optionButtons.forEach((b, i) => b.classList.toggle("is-focused", i === idx));
      ctx.focusedIdx = idx;
      if (idx >= 0 && ctx.optionButtons[idx]) {
        ctx.optionButtons[idx].scrollIntoView({ block: "nearest" });
      }
    }

    function selectOptionByIndex(idx, restoreFocus = false) {
      const prevIdx = selectEl.selectedIndex;
      const prevVal = valueDescriptor.get.call(selectEl);
      indexDescriptor.set.call(selectEl, idx);
      const nextVal = valueDescriptor.get.call(selectEl);

      syncSelectedUI();
      closeActiveDropdown(restoreFocus);

      if (prevIdx !== idx || prevVal !== nextVal) {
        selectEl.dispatchEvent(new Event("input", { bubbles: true }));
        selectEl.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }

    function buildOptions() {
      menu.innerHTML = "";
      ctx.optionButtons = [];
      const opts = Array.from(selectEl.options);
      opts.forEach((opt, idx) => {
        const li = document.createElement("li");
        li.setAttribute("role", "presentation");

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "dazzle-select-option";
        btn.setAttribute("role", "option");
        btn.dataset.value = opt.value;
        btn.dataset.index = String(idx);
        if (opt.disabled) {
          btn.classList.add("is-disabled");
          btn.disabled = true;
        }

        const labelSpan = document.createElement("span");
        labelSpan.className = "dazzle-select-option-label";
        labelSpan.textContent = opt.textContent.trim();

        const checkSpan = document.createElement("span");
        checkSpan.className = "dazzle-select-check";
        checkSpan.setAttribute("aria-hidden", "true");
        checkSpan.textContent = "✓";

        btn.appendChild(labelSpan);
        btn.appendChild(checkSpan);

        btn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (opt.disabled) return;
          selectOptionByIndex(idx, false);
        });

        li.appendChild(btn);
        menu.appendChild(li);
        ctx.optionButtons.push(btn);
      });
      syncSelectedUI();
      if (activeDropdown === ctx) {
        positionDropdown(ctx);
      }
    }

    function openMenu() {
      if (selectEl.disabled || ctx.optionButtons.length === 0) return;
      if (activeDropdown === ctx) return;
      closeActiveDropdown(false);
      activeDropdown = ctx;
      menu.hidden = false;
      trigger.classList.add("is-open");
      trigger.setAttribute("aria-expanded", "true");
      if (wrapper) wrapper.classList.add("is-open");
      positionDropdown(ctx);
      requestAnimationFrame(() => {
        if (activeDropdown === ctx) {
          menu.classList.add("is-open");
          const selIdx = selectEl.selectedIndex >= 0 ? selectEl.selectedIndex : 0;
          setFocusedOption(selIdx);
        }
      });
    }

    function toggleMenu() {
      if (activeDropdown === ctx) {
        closeActiveDropdown(false);
      } else {
        openMenu();
      }
    }

    trigger.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleMenu();
    });

    if (wrapper) {
      wrapper.addEventListener("click", (e) => {
        if (trigger.contains(e.target) || menu.contains(e.target)) return;
        e.preventDefault();
        e.stopPropagation();
        toggleMenu();
        try { trigger.focus({ preventScroll: true }); } catch (err) {}
      });
    }

    trigger.addEventListener("keydown", (e) => {
      const enabledIndices = ctx.optionButtons
        .map((b, i) => (!b.disabled ? i : -1))
        .filter((i) => i !== -1);
      if (enabledIndices.length === 0) return;

      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (activeDropdown !== ctx) {
          openMenu();
          return;
        }
        const curPos = enabledIndices.indexOf(ctx.focusedIdx);
        const nextPos = e.key === "ArrowDown"
          ? (curPos + 1) % enabledIndices.length
          : (curPos <= 0 ? enabledIndices.length - 1 : curPos - 1);
        setFocusedOption(enabledIndices[nextPos]);
      } else if (e.key === "Home" && activeDropdown === ctx) {
        e.preventDefault();
        setFocusedOption(enabledIndices[0]);
      } else if (e.key === "End" && activeDropdown === ctx) {
        e.preventDefault();
        setFocusedOption(enabledIndices[enabledIndices.length - 1]);
      } else if ((e.key === "Enter" || e.key === " ") && activeDropdown === ctx) {
        e.preventDefault();
        if (ctx.focusedIdx >= 0) {
          selectOptionByIndex(ctx.focusedIdx, true);
        } else {
          closeActiveDropdown(true);
        }
      }
    });

    // Keep UI synced if JS updates select.value, select.selectedIndex, or options
    if (valueDescriptor && valueDescriptor.configurable) {
      Object.defineProperty(selectEl, "value", {
        configurable: true,
        get() {
          return valueDescriptor.get.call(this);
        },
        set(val) {
          valueDescriptor.set.call(this, val);
          syncSelectedUI();
        }
      });
    }

    if (indexDescriptor && indexDescriptor.configurable) {
      Object.defineProperty(selectEl, "selectedIndex", {
        configurable: true,
        get() {
          return indexDescriptor.get.call(this);
        },
        set(idx) {
          indexDescriptor.set.call(this, idx);
          syncSelectedUI();
        }
      });
    }

    const observer = new MutationObserver(() => {
      buildOptions();
    });
    observer.observe(selectEl, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["selected", "disabled", "label"]
    });

    selectEl.addEventListener("change", syncSelectedUI);
    if (selectEl.form) {
      selectEl.form.addEventListener("reset", () => setTimeout(syncSelectedUI, 0));
    }

    buildOptions();
  }

  return function initCustomSelectsImpl() {
    if (!document.querySelector('link[href*="styles.css"]')) return;
    bindGlobalListeners();
    document.querySelectorAll("select").forEach(enhanceSelect);
  };
})();
window.initCustomSelects = initCustomSelects;

function refreshStorefrontUI(options = {}) {
  hydrateFooter();
  sanitizeButtonArrows();
  if (document.querySelector(".hero") || document.getElementById("new-arrivals-grid")) {
    hydrateHomePage();
    sanitizeButtonArrows();
  }
  if (document.getElementById("current-offers")) {
    hydrateOffersPage();
  }
  if (typeof renderProductsGrid === "function") renderProductsGrid();
  if (typeof populateShopFilters === "function") populateShopFilters();
  if (typeof renderShop === "function") renderShop();
  if (typeof renderProductDetails === "function") {
    const hasInteractiveDetailView = Boolean(document.getElementById("detail-qty-input"));
    if (!hasInteractiveDetailView || !options.fromBackgroundProductSync) {
      renderProductDetails();
    }
  }
  if (typeof renderCheckout === "function") renderCheckout();
  if (typeof renderCart === "function") renderCart();
  if (typeof renderWishlist === "function") renderWishlist();
  if (typeof renderWishlistRecommendations === "function") renderWishlistRecommendations();
  syncCartButtonStates();
}
window.refreshStorefrontUI = refreshStorefrontUI;

document.addEventListener("DOMContentLoaded", () => {
  initCustomSelects();
  initMobileMenu();
  initCustomerAuthUI();
  syncAuthenticatedCustomerOrders();
  prefillAuthenticatedCheckout();
  initScrollNav();
  setActiveNavLink();
  initFAQ();
  updateNavBadges();
  sanitizeButtonArrows();
  hydrateFooter();

  // Background synchronize with Render MongoDB Backend
  if (window.DazzleStore && typeof window.DazzleStore.syncFromBackend === "function") {
    window.DazzleStore.syncFromBackend().then(() => {
      refreshStorefrontUI();
    });
  }

  // If on index.html
  if (document.querySelector(".hero") || document.getElementById("new-arrivals-grid")) {
    hydrateHomePage();
    sanitizeButtonArrows();
  }

  // If on offers.html
  if (document.getElementById("current-offers")) {
    hydrateOffersPage();
  }
});

// Re-fetch fresh products when navigating back via browser bfcache (pageshow)
// or returning to an open storefront tab (visibilitychange)
if (typeof window !== "undefined") {
  window.addEventListener("pageshow", (event) => {
    const isAdminPage = String(window.location?.pathname || "").toLowerCase().includes("/admin");
    if (isAdminPage) return;
    if (event && event.persisted) {
      loadState();
      updateNavBadges();
      syncCartButtonStates();
      if (window.DazzleMaintenance && typeof window.DazzleMaintenance.check === "function") {
        window.DazzleMaintenance.check();
      }
      if (window.DazzleStore && typeof window.DazzleStore.syncFromBackend === "function") {
        window.DazzleStore.syncFromBackend({ force: true }).then(() => refreshStorefrontUI({ fromBackgroundProductSync: true }));
      }
    }
  });

  document.addEventListener("visibilitychange", () => {
    const isAdminPage = String(window.location?.pathname || "").toLowerCase().includes("/admin");
    if (isAdminPage || document.visibilityState !== "visible" || !window.DazzleStore) return;
    if (window.DazzleMaintenance && typeof window.DazzleMaintenance.check === "function") {
      window.DazzleMaintenance.check();
    }
    const staleMs = Date.now() - (window.DazzleStore._productsLastSyncedAt || 0);
    if (!window._dazzleProductsSynced || staleMs > 10000) {
      if (typeof window.DazzleStore.fetchFreshProducts === "function") {
        window.DazzleStore.fetchFreshProducts();
      }
    }
  });
}


function toggleNavUserDropdown(e) {
  if (e) e.stopPropagation();
  const menu = document.getElementById("nav-user-dropdown-menu");
  if (menu) {
    menu.classList.toggle("show");
  }
}

document.addEventListener("click", () => {
  const menu = document.getElementById("nav-user-dropdown-menu");
  if (menu && menu.classList.contains("show")) {
    menu.classList.remove("show");
  }
});

// Multi-tab customer logout & live catalog synchronization
window.addEventListener("storage", function(e) {
  if (e.key === "dazzle_customer_session" && !e.newValue) {
    if (typeof updateNavAuthButton === "function") {
      updateNavAuthButton();
    }
    const path = window.location.pathname.toLowerCase();
    if (path.includes("orders.html")) {
      window.location.replace("auth.html?redirect=orders.html");
    }
  } else if (e.key === "dazzle_cart") {
    loadState();
    updateNavBadges();
    syncCartButtonStates();
  } else if ((e.key === "dazzle_products" || e.key === "dazzle_categories" || e.key === "dazzle_offers") && typeof refreshStorefrontUI === "function") {
    refreshStorefrontUI({ fromBackgroundProductSync: true });
  }
});


