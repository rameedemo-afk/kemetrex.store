import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// ============================================================================
// STATE & I18N
// ============================================================================
const state = {
  lang: localStorage.getItem("kmx_lang") || "ar",
  route: "home",
  adminTab: "overview",
  customerTab: "orders",
  config: window.KEMETREX_CONFIG || { TIMEZONE: "Australia/Sydney", CURRENCY: "USD" },
  supabase: null,
  session: null,
  profile: null,
  products: [],
  articles: [],
  reviews: [],
  settings: { cms: {}, seo: {}, payments: {} },
  cart: JSON.parse(localStorage.getItem("kmx_cart") || "[]"),
  selectedProduct: null,
  selectedArticle: null
};

const T = {
  ar: {
    home: "الرئيسية", store: "المتجر الرقمي", articles: "المقالات", contact: "تواصل معنا",
    myAccount: "لوحة العميل", adminPanel: "لوحة التحكم", login: "تسجيل الدخول", logout: "تسجيل الخروج",
    cart: "السلة", addToCart: "أضف للسلة", viewDetails: "التفاصيل والتقييمات", buyStripe: "الدفع عبر Stripe (USD)",
    buyPaypal: "الدفع عبر PayPal (USD)", freeClaim: "احصل عليه مجانًا", emptyCart: "سلة المشتريات فارغة حاليًا.",
    total: "الإجمالي", pages: "صفحة", downloads: "تحميل", featured: "مميز",
    browseStore: "تصفح المنتجات الرقمية", readArticles: "اقرأ المقالات", latestProducts: "أحدث الكتب والمنتجات الرقمية",
    latestArticles: "أحدث المقالات والأدلة", reviews: "تقييمات العملاء", addReview: "أضف تقييمك",
    submit: "إرسال", save: "حفظ التغييرات", cancel: "إلغاء", delete: "حذف", edit: "تعديل",
    orders: "طلباتي وتتبعها", library: "مكتبتي وتحميلات PDF", profile: "بياناتي", messages: "رسائلي",
    downloadPdf: "تحميل ملف PDF الآمن", status: "الحالة", date: "التاريخ (توقيت أستراليا)",
    signInTitle: "تسجيل الدخول إلى حسابك", signUpTitle: "إنشاء حساب جديد",
    email: "البريد الإلكتروني", password: "كلمة المرور", fullName: "الاسم الكامل", phone: "رقم الجوال",
    contactTitle: "تواصل معنا", contactSub: "أرسل استفسارك أو طلب الدعم وسنرد عليك في أقرب وقت.",
    subject: "الموضوع", messageBody: "نص الرسالة", sendMessage: "إرسال الرسالة",
    noData: "لا توجد بيانات حاليًا.", loginRequired: "يرجى تسجيل الدخول أولًا لإتمام هذه العملية.",
    overview: "نظرة عامة", manageProducts: "المنتجات والكتب", manageArticles: "المقالات",
    manageCms: "النصوص والصور (CMS)", manageOrders: "الطلبات", manageUsers: "المستخدمين",
    manageMessages: "رسائل العملاء", manageReviews: "التقييمات", manageSeo: "إعدادات SEO"
  },
  en: {
    home: "Home", store: "Digital Store", articles: "Articles", contact: "Contact",
    myAccount: "My Dashboard", adminPanel: "Admin Panel", login: "Sign In", logout: "Sign Out",
    cart: "Cart", addToCart: "Add to Cart", viewDetails: "Details & Reviews", buyStripe: "Pay with Stripe (USD)",
    buyPaypal: "Pay with PayPal (USD)", freeClaim: "Get Free Instant Access", emptyCart: "Your cart is currently empty.",
    total: "Total", pages: "pages", downloads: "downloads", featured: "Featured",
    browseStore: "Browse Digital Store", readArticles: "Read Articles", latestProducts: "Featured E-Books & Digital Products",
    latestArticles: "Latest Articles & Guides", reviews: "Customer Reviews", addReview: "Write a Review",
    submit: "Submit", save: "Save Changes", cancel: "Cancel", delete: "Delete", edit: "Edit",
    orders: "My Orders & Tracking", library: "My PDF Library", profile: "Profile", messages: "My Messages",
    downloadPdf: "Secure PDF Download", status: "Status", date: "Date (Australia Time)",
    signInTitle: "Sign In to Your Account", signUpTitle: "Create a New Account",
    email: "Email Address", password: "Password", fullName: "Full Name", phone: "Phone Number",
    contactTitle: "Contact Us", contactSub: "Have a question or support request? Send us a message.",
    subject: "Subject", messageBody: "Message", sendMessage: "Send Message",
    noData: "No records found.", loginRequired: "Please sign in first to continue.",
    overview: "Overview", manageProducts: "Products & Books", manageArticles: "Articles",
    manageCms: "Texts & Images (CMS)", manageOrders: "Orders", manageUsers: "Users",
    manageMessages: "Customer Messages", manageReviews: "Reviews", manageSeo: "SEO Settings"
  }
};

const t = (k) => (T[state.lang] && T[state.lang][k]) || k;
const fField = (obj, base) => (obj ? (obj[`${base}_${state.lang}`] || obj[`${base}_ar`] || obj[`${base}_en`] || "") : "");
const fmtUsd = (n) => `$${Number(n || 0).toFixed(2)} USD`;
const fmtDate = (iso) => {
  if (!iso) return "-";
  try {
    return new Intl.DateTimeFormat(state.lang === "ar" ? "ar-EG" : "en-AU", {
      timeZone: state.config.TIMEZONE || "Australia/Sydney",
      dateStyle: "medium",
      timeStyle: "short"
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString();
  }
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));

function toast(msg, isError = false) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.className = `toast show${isError ? " error" : ""}`;
  setTimeout(() => { el.className = "toast"; }, 3600);
}

function openModal(html) {
  document.getElementById("modal-content").innerHTML = html;
  document.getElementById("modal-backdrop").classList.add("open");
}

function closeModal() {
  document.getElementById("modal-backdrop").classList.remove("open");
}

// ============================================================================
// BOOTSTRAP
// ============================================================================
async function init() {
  try {
    const res = await fetch("/api/config");
    if (res.ok) {
      const liveCfg = await res.json();
      state.config = { ...state.config, ...liveCfg };
    }
  } catch {
    // Local static fallback
  }

  if (state.config.SUPABASE_URL && state.config.SUPABASE_ANON_KEY) {
    state.supabase = createClient(state.config.SUPABASE_URL, state.config.SUPABASE_ANON_KEY);
    const { data } = await state.supabase.auth.getSession();
    state.session = data?.session || null;
    if (state.session) await loadProfile();

    state.supabase.auth.onAuthStateChange(async (_event, session) => {
      state.session = session;
      if (session) await loadProfile();
      else state.profile = null;
      renderNav();
      renderRoute();
    });
  }

  applyLanguageDir();
  await loadPublicData();
  await handlePaymentReturnParams();
  bindGlobalEvents();
  renderAll();
}

async function loadProfile() {
  if (!state.supabase || !state.session) return;
  const { data } = await state.supabase.from("profiles").select("*").eq("id", state.session.user.id).single();
  state.profile = data || null;
}

async function loadPublicData() {
  if (!state.supabase) return;
  const [prodRes, artRes, revRes, setRes] = await Promise.all([
    state.supabase.from("products").select("*").order("created_at", { ascending: false }),
    state.supabase.from("articles").select("*").order("created_at", { ascending: false }),
    state.supabase.from("reviews").select("*").eq("is_approved", true).order("created_at", { ascending: false }),
    state.supabase.from("site_settings").select("*")
  ]);
  state.products = prodRes.data || [];
  state.articles = artRes.data || [];
  state.reviews = revRes.data || [];
  (setRes.data || []).forEach((row) => { state.settings[row.key] = row.value || {}; });
  applySeoMeta();
}

function applyLanguageDir() {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === "ar" ? "rtl" : "ltr";
  document.getElementById("lang-toggle").textContent = state.lang === "ar" ? "EN" : "عربي";
}

function applySeoMeta() {
  const seo = state.settings.seo || {};
  const title = fField(seo, "site_title") || "Kemetrex — Digital Books & PDF Store";
  const desc = fField(seo, "meta_description") || "";
  document.title = title;
  const setMeta = (id, val) => { const el = document.getElementById(id); if (el && val) el.setAttribute("content", val); };
  setMeta("meta-description", desc);
  setMeta("meta-keywords", seo.keywords);
  setMeta("og-title", title);
  setMeta("og-description", desc);
  setMeta("og-image", seo.og_image);
}

async function handlePaymentReturnParams() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("paypal_capture") === "1" && params.get("token")) {
    try {
      const res = await fetch("/api/paypal-capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paypal_order_id: params.get("token") })
      });
      const data = await res.json();
      if (data.ok) {
        state.cart = [];
        localStorage.setItem("kmx_cart", "[]");
        toast(state.lang === "ar" ? "تم الدفع عبر PayPal بنجاح! يمكنك تحميل كتبك الآن من لوحة العميل." : "PayPal payment confirmed! Download your books from My Dashboard.");
        state.route = "customer";
      }
    } catch {}
    window.history.replaceState({}, "", "/");
  } else if (params.get("payment") === "success") {
    state.cart = [];
    localStorage.setItem("kmx_cart", "[]");
    toast(state.lang === "ar" ? "تم الدفع بنجاح! طلبك متاح الآن في لوحة العميل." : "Payment successful! Your order is now in My Dashboard.");
    state.route = "customer";
    window.history.replaceState({}, "", "/");
  }
}

function bindGlobalEvents() {
  document.getElementById("brand-home").onclick = () => navigate("home");
  document.getElementById("lang-toggle").onclick = () => {
    state.lang = state.lang === "ar" ? "en" : "ar";
    localStorage.setItem("kmx_lang", state.lang);
    applyLanguageDir();
    applySeoMeta();
    renderAll();
  };
  document.getElementById("cart-btn").onclick = openCartModal;
  document.getElementById("auth-btn").onclick = () => {
    if (state.session) navigate(state.profile?.role === "admin" ? "admin" : "customer");
    else openAuthModal("signin");
  };
  document.getElementById("modal-backdrop").onclick = (e) => {
    if (e.target.id === "modal-backdrop") closeModal();
  };
}

function navigate(route) {
  state.route = route;
  window.scrollTo({ top: 0, behavior: "smooth" });
  renderNav();
  renderRoute();
}

function renderAll() {
  renderChrome();
  renderNav();
  renderRoute();
}

function renderChrome() {
  const cms = state.settings.cms || {};
  document.getElementById("announcement-bar").textContent =
    fField(cms, "announcement") || (state.lang === "ar" ? "تحميل فوري لكتب الـ PDF — الدفع عبر PayPal و Stripe بالدولار" : "Instant PDF Downloads — PayPal & Stripe (USD)");
  document.getElementById("brand-name").textContent = cms.brand_name || "KEMETREX";
  if (cms.logo_url) {
    document.getElementById("brand-logo").src = cms.logo_url;
    document.getElementById("brand-logo").style.display = "block";
    document.getElementById("brand-mark").style.display = "none";
  } else {
    document.getElementById("brand-logo").style.display = "none";
    document.getElementById("brand-mark").style.display = "grid";
  }
  document.getElementById("cart-label").textContent = t("cart");
  document.getElementById("cart-count").textContent = String(state.cart.length);

  document.getElementById("footer-copy").textContent = fField(cms, "footer_text") || "© 2026 Kemetrex.com";
  document.getElementById("footer-grid").innerHTML = `
    <div>
      <h4>${esc(cms.brand_name || "KEMETREX")}</h4>
      <p style="font-size:0.9rem;color:#D4C7B4;">${esc(fField(cms, "about_body"))}</p>
    </div>
    <div>
      <h4>${state.lang === "ar" ? "روابط سريعة" : "Quick Links"}</h4>
      <div style="display:flex;flex-direction:column;gap:6px;font-size:0.9rem;">
        <a href="javascript:void(0)" onclick="window._nav('store')">${t("store")}</a>
        <a href="javascript:void(0)" onclick="window._nav('articles')">${t("articles")}</a>
        <a href="javascript:void(0)" onclick="window._nav('contact')">${t("contact")}</a>
      </div>
    </div>
    <div>
      <h4>${state.lang === "ar" ? "الدفع والأمان" : "Payments & Support"}</h4>
      <p style="font-size:0.9rem;color:#D4C7B4;">Stripe • PayPal • USD ($)<br/>${esc(cms.contact_email || "its.rymio@gmail.com")}</p>
    </div>
  `;
}

function renderNav() {
  const nav = document.getElementById("main-nav");
  const items = [
    ["home", t("home")],
    ["store", t("store")],
    ["articles", t("articles")],
    ["contact", t("contact")]
  ];
  if (state.session) items.push(["customer", t("myAccount")]);
  if (state.profile?.role === "admin") items.push(["admin", t("adminPanel")]);

  nav.innerHTML = items.map(([r, label]) =>
    `<button class="nav-link ${state.route === r ? "active" : ""}" onclick="window._nav('${r}')">${label}</button>`
  ).join("");

  const authBtn = document.getElementById("auth-btn");
  if (state.session) {
    authBtn.textContent = state.profile?.full_name || state.session.user.email.split("@")[0];
  } else {
    authBtn.textContent = t("login");
  }
  document.getElementById("cart-count").textContent = String(state.cart.length);
}

window._nav = navigate;

// ============================================================================
// ROUTE RENDERER
// ============================================================================
function renderRoute() {
  const root = document.getElementById("app-root");
  if (!state.supabase) {
    root.innerHTML = `<div class="container section"><div class="panel"><h2>Kemetrex.com</h2><p>Supabase environment variables are not connected yet. Configure SUPABASE_URL and SUPABASE_ANON_KEY in Cloudflare Pages.</p></div></div>`;
    return;
  }
  if (state.route === "home") renderHome(root);
  else if (state.route === "store") renderStore(root);
  else if (state.route === "articles") renderArticles(root);
  else if (state.route === "contact") renderContact(root);
  else if (state.route === "customer") renderCustomerDashboard(root);
  else if (state.route === "admin") renderAdminDashboard(root);
}

// ============================================================================
// HOME, STORE & PRODUCT CARDS
// ============================================================================
function productRating(productId) {
  const list = state.reviews.filter((r) => r.product_id === productId);
  if (!list.length) return { avg: 5.0, count: 0 };
  const avg = list.reduce((s, r) => s + Number(r.rating), 0) / list.length;
  return { avg: Number(avg.toFixed(1)), count: list.length };
}

function productCardHtml(p) {
  const { avg, count } = productRating(p.id);
  const stars = "★".repeat(Math.round(avg)) + "☆".repeat(5 - Math.round(avg));
  return `
    <article class="card">
      <div class="card-img-wrap">
        <img src="${esc(p.cover_url || "/assets/cover-ai-content-guide.jpg")}" alt="${esc(fField(p, "title"))}" />
        ${p.is_featured ? `<span class="card-badge">${t("featured")}</span>` : ""}
      </div>
      <div class="card-body">
        <div class="card-cat">${esc(fField(p, "category"))} • ${esc(p.file_size_label || "PDF")}</div>
        <h3 class="card-title">${esc(fField(p, "title"))}</h3>
        <p class="card-desc">${esc(fField(p, "description"))}</p>
        <div class="stars">${stars} <span style="color:var(--ink-muted);font-size:0.82rem;">(${count})</span></div>
        <div class="price-row">
          <span class="price-now">${fmtUsd(p.price_usd)}</span>
          ${p.compare_price_usd ? `<span class="price-old">${fmtUsd(p.compare_price_usd)}</span>` : ""}
        </div>
        <div style="display:flex;gap:8px;margin-top:8px;">
          <button class="btn btn-primary btn-sm" style="flex:1;" onclick="window._addToCart('${p.id}')">${t("addToCart")}</button>
          <button class="btn btn-outline btn-sm" onclick="window._openProduct('${p.id}')">${t("viewDetails")}</button>
        </div>
      </div>
    </article>
  `;
}

function renderHome(root) {
  const cms = state.settings.cms || {};
  const activeProducts = state.products.filter((p) => p.is_active);
  const activeArticles = state.articles.filter((a) => a.is_published).slice(0, 3);

  root.innerHTML = `
    <section class="hero">
      <div class="container hero-grid">
        <div>
          <span class="hero-badge">${esc(fField(cms, "hero_badge") || "Kemetrex Digital Store")}</span>
          <h1>${esc(fField(cms, "hero_title"))}</h1>
          <p>${esc(fField(cms, "hero_subtitle"))}</p>
          <div class="hero-cta">
            <button class="btn btn-primary" onclick="window._nav('store')">${t("browseStore")}</button>
            <button class="btn btn-ghost-light" onclick="window._nav('articles')">${t("readArticles")}</button>
          </div>
        </div>
        <div class="hero-card">
          <img src="${esc(cms.hero_image_url || "/assets/cover-ai-content-guide.jpg")}" alt="Featured Digital Book" />
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header">
          <div>
            <h2 class="section-title">${t("latestProducts")}</h2>
          </div>
          <button class="btn btn-outline btn-sm" onclick="window._nav('store')">${t("browseStore")}</button>
        </div>
        <div class="grid-3">
          ${activeProducts.length ? activeProducts.slice(0, 6).map(productCardHtml).join("") : `<p>${t("noData")}</p>`}
        </div>
      </div>
    </section>

    <section class="section section-white">
      <div class="container">
        <h2 class="section-title" style="margin-bottom:12px;">${esc(fField(cms, "about_title"))}</h2>
        <p style="max-width:780px;color:var(--ink-muted);font-size:1.03rem;">${esc(fField(cms, "about_body"))}</p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header">
          <h2 class="section-title">${t("latestArticles")}</h2>
          <button class="btn btn-outline btn-sm" onclick="window._nav('articles')">${t("readArticles")}</button>
        </div>
        <div class="grid-3">
          ${activeArticles.map((a) => `
            <article class="card">
              <div class="card-img-wrap"><img src="${esc(a.cover_url || "/assets/cover-ai-content-guide.jpg")}" alt="${esc(fField(a, "title"))}" /></div>
              <div class="card-body">
                <div class="card-cat">${esc(fField(a, "category"))}</div>
                <h3 class="card-title">${esc(fField(a, "title"))}</h3>
                <p class="card-desc">${esc(fField(a, "excerpt"))}</p>
                <button class="btn btn-navy btn-sm" style="margin-top:auto;" onclick="window._openArticle('${a.id}')">${state.lang === "ar" ? "اقرأ المقال" : "Read Article"}</button>
              </div>
            </article>
          `).join("")}
        </div>
      </div>
    </section>
  `;
}

function renderStore(root) {
  const activeProducts = state.products.filter((p) => p.is_active);
  root.innerHTML = `
    <section class="section">
      <div class="container">
        <div class="section-header">
          <div>
            <h1 class="section-title">${t("store")}</h1>
            <p class="section-subtitle">${state.lang === "ar" ? "جميع الأسعار بالدولار الأمريكي (USD) مع تحميل فوري بعد الدفع." : "All prices in USD with instant secure PDF downloads."}</p>
          </div>
          <input type="text" id="store-search" placeholder="${state.lang === "ar" ? "ابحث عن كتاب أو منتج..." : "Search books or products..."}" style="max-width:300px;" />
        </div>
        <div class="grid-3" id="store-grid">
          ${activeProducts.map(productCardHtml).join("")}
        </div>
      </div>
    </section>
  `;
  document.getElementById("store-search").oninput = (e) => {
    const q = e.target.value.toLowerCase();
    const filtered = activeProducts.filter((p) =>
      `${p.title_ar} ${p.title_en} ${p.description_ar} ${p.description_en}`.toLowerCase().includes(q)
    );
    document.getElementById("store-grid").innerHTML = filtered.length ? filtered.map(productCardHtml).join("") : `<p>${t("noData")}</p>`;
  };
}

// ============================================================================
// PRODUCT DETAIL & REVIEWS MODAL
// ============================================================================
window._openProduct = (id) => {
  const p = state.products.find((x) => x.id === id);
  if (!p) return;
  const prodReviews = state.reviews.filter((r) => r.product_id === p.id);

  openModal(`
    <div class="modal-header">
      <h2>${esc(fField(p, "title"))}</h2>
      <button class="close-btn" onclick="window._closeModal()">×</button>
    </div>
    <img src="${esc(p.cover_url || "/assets/cover-ai-content-guide.jpg")}" style="width:100%;max-height:280px;object-fit:cover;border-radius:10px;margin-bottom:16px;" />
    <p style="margin-bottom:14px;color:var(--ink-muted);white-space:pre-line;">${esc(fField(p, "description"))}</p>
    <div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:18px;font-size:0.9rem;">
      <span class="pill pill-admin">${esc(p.file_size_label || "PDF")}</span>
      ${p.pages_count ? `<span class="pill pill-pending">${p.pages_count} ${t("pages")}</span>` : ""}
      <span class="pill pill-paid">${fmtUsd(p.price_usd)}</span>
    </div>
    <div style="display:flex;gap:10px;margin-bottom:24px;">
      <button class="btn btn-primary" style="flex:1;" onclick="window._addToCart('${p.id}');window._closeModal();window._openCart();">${t("addToCart")}</button>
    </div>
    <h3 style="margin-bottom:10px;color:var(--navy);">${t("reviews")} (${prodReviews.length})</h3>
    <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:18px;">
      ${prodReviews.length ? prodReviews.map((r) => `
        <div style="background:var(--beige);padding:12px;border-radius:8px;">
          <div style="display:flex;justify-content:space-between;">
            <strong>${esc(r.user_name || "Customer")}</strong>
            <span class="stars">${"★".repeat(r.rating)}</span>
          </div>
          <p style="font-size:0.9rem;margin-top:4px;">${esc(r.comment)}</p>
        </div>
      `).join("") : `<p style="font-size:0.9rem;color:var(--ink-muted);">${t("noData")}</p>`}
    </div>
    ${state.session ? `
      <form id="review-form" style="border-top:1px solid var(--border);padding-top:14px;">
        <h4 style="margin-bottom:8px;">${t("addReview")}</h4>
        <div class="form-group">
          <select id="rev-rating">
            <option value="5">★★★★★ (5/5)</option>
            <option value="4">★★★★☆ (4/5)</option>
            <option value="3">★★★☆☆ (3/5)</option>
            <option value="2">★★☆☆☆ (2/5)</option>
            <option value="1">★☆☆☆☆ (1/5)</option>
          </select>
        </div>
        <div class="form-group">
          <textarea id="rev-comment" rows="3" placeholder="${state.lang === "ar" ? "اكتب رأيك في المنتج..." : "Write your review..."}"></textarea>
        </div>
        <button class="btn btn-navy btn-sm" type="submit">${t("submit")}</button>
      </form>
    ` : `<p style="font-size:0.88rem;color:var(--ink-muted);">${t("loginRequired")}</p>`}
  `);

  const form = document.getElementById("review-form");
  if (form) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const rating = Number(document.getElementById("rev-rating").value);
      const comment = document.getElementById("rev-comment").value.trim();
      const { error } = await state.supabase.from("reviews").upsert({
        product_id: p.id,
        user_id: state.session.user.id,
        user_name: state.profile?.full_name || state.session.user.email.split("@")[0],
        rating,
        comment,
        is_approved: true
      }, { onConflict: "product_id,user_id" });
      if (error) return toast(error.message, true);
      toast(state.lang === "ar" ? "تم حفظ تقييمك بنجاح!" : "Review saved!");
      await loadPublicData();
      window._openProduct(p.id);
    };
  }
};

window._closeModal = closeModal;

// ============================================================================
// CART & CHECKOUT (STRIPE + PAYPAL)
// ============================================================================
window._addToCart = (id) => {
  if (!state.cart.includes(id)) {
    state.cart.push(id);
    localStorage.setItem("kmx_cart", JSON.stringify(state.cart));
    renderNav();
  }
  toast(state.lang === "ar" ? "تمت إضافة المنتج إلى السلة" : "Added to cart");
};

window._removeFromCart = (id) => {
  state.cart = state.cart.filter((x) => x !== id);
  localStorage.setItem("kmx_cart", JSON.stringify(state.cart));
  renderNav();
  openCartModal();
};

function openCartModal() {
  const items = state.products.filter((p) => state.cart.includes(p.id));
  const total = items.reduce((s, p) => s + Number(p.price_usd || 0), 0);

  openModal(`
    <div class="modal-header">
      <h2>${t("cart")} (${items.length})</h2>
      <button class="close-btn" onclick="window._closeModal()">×</button>
    </div>
    ${items.length ? `
      <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:18px;">
        ${items.map((p) => `
          <div style="display:flex;justify-content:space-between;align-items:center;background:var(--beige);padding:12px;border-radius:8px;">
            <div>
              <strong>${esc(fField(p, "title"))}</strong>
              <div style="font-size:0.85rem;color:var(--ink-muted);">${fmtUsd(p.price_usd)}</div>
            </div>
            <button class="btn btn-red btn-sm" onclick="window._removeFromCart('${p.id}')">${t("delete")}</button>
          </div>
        `).join("")}
      </div>
      <div style="display:flex;justify-content:space-between;font-size:1.2rem;font-weight:900;margin-bottom:18px;">
        <span>${t("total")}</span>
        <span style="color:var(--navy);">${fmtUsd(total)}</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${total <= 0
          ? `<button class="btn btn-primary" onclick="window._checkout('stripe')">${t("freeClaim")}</button>`
          : `
            <button class="btn btn-navy" onclick="window._checkout('stripe')">💳 ${t("buyStripe")}</button>
            <button class="btn btn-primary" onclick="window._checkout('paypal')">🅿️ ${t("buyPaypal")}</button>
          `
        }
      </div>
    ` : `<p>${t("emptyCart")}</p>`}
  `);
}
window._openCart = openCartModal;

window._checkout = async (method) => {
  if (!state.session) {
    closeModal();
    openAuthModal("signin");
    return toast(t("loginRequired"), true);
  }
  const endpoint = method === "paypal" ? "/api/checkout-paypal" : "/api/checkout-stripe";
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${state.session.access_token}`
      },
      body: JSON.stringify({ product_ids: state.cart })
    });
    const data = await res.json();
    if (!res.ok) return toast(data.error || "Checkout error", true);
    if (data.free_completed) {
      state.cart = [];
      localStorage.setItem("kmx_cart", "[]");
      closeModal();
      renderNav();
      toast(state.lang === "ar" ? "تم تفعيل طلبك المجاني! يمكنك التحميل الآن." : "Free order activated!");
      return navigate("customer");
    }
    const url = data.checkout_url || data.approve_url;
    if (url) window.location.href = url;
  } catch (err) {
    toast(err.message, true);
  }
};

// ============================================================================
// ARTICLES & CONTACT
// ============================================================================
function renderArticles(root) {
  const list = state.articles.filter((a) => a.is_published);
  root.innerHTML = `
    <section class="section">
      <div class="container">
        <h1 class="section-title" style="margin-bottom:24px;">${t("articles")}</h1>
        <div class="grid-3">
          ${list.length ? list.map((a) => `
            <article class="card">
              <div class="card-img-wrap"><img src="${esc(a.cover_url || "/assets/cover-ai-content-guide.jpg")}" /></div>
              <div class="card-body">
                <div class="card-cat">${esc(fField(a, "category"))} • ${fmtDate(a.created_at)}</div>
                <h3 class="card-title">${esc(fField(a, "title"))}</h3>
                <p class="card-desc">${esc(fField(a, "excerpt"))}</p>
                <button class="btn btn-navy btn-sm" style="margin-top:auto;" onclick="window._openArticle('${a.id}')">${state.lang === "ar" ? "اقرأ المزيد" : "Read More"}</button>
              </div>
            </article>
          `).join("") : `<p>${t("noData")}</p>`}
        </div>
      </div>
    </section>
  `;
}

window._openArticle = (id) => {
  const a = state.articles.find((x) => x.id === id);
  if (!a) return;
  openModal(`
    <div class="modal-header">
      <h2>${esc(fField(a, "title"))}</h2>
      <button class="close-btn" onclick="window._closeModal()">×</button>
    </div>
    <p style="font-size:0.85rem;color:var(--ink-muted);margin-bottom:14px;">${esc(fField(a, "category"))} • ${fmtDate(a.created_at)}</p>
    ${a.cover_url ? `<img src="${esc(a.cover_url)}" style="width:100%;max-height:260px;object-fit:cover;border-radius:10px;margin-bottom:16px;" />` : ""}
    <div style="white-space:pre-line;line-height:1.8;">${esc(fField(a, "content"))}</div>
  `);
};

function renderContact(root) {
  root.innerHTML = `
    <section class="section">
      <div class="container" style="max-width:720px;">
        <div class="panel">
          <h1 class="section-title" style="margin-bottom:8px;">${t("contactTitle")}</h1>
          <p class="section-subtitle" style="margin-bottom:20px;">${t("contactSub")}</p>
          <form id="contact-form">
            <div class="form-grid">
              <div class="form-group">
                <label>${t("fullName")}</label>
                <input type="text" id="c-name" required value="${esc(state.profile?.full_name || "")}" />
              </div>
              <div class="form-group">
                <label>${t("email")}</label>
                <input type="email" id="c-email" required value="${esc(state.session?.user?.email || "")}" />
              </div>
              <div class="form-group full">
                <label>${t("subject")}</label>
                <input type="text" id="c-subject" required />
              </div>
              <div class="form-group full">
                <label>${t("messageBody")}</label>
                <textarea id="c-body" rows="5" required></textarea>
              </div>
            </div>
            <button class="btn btn-primary" type="submit">${t("sendMessage")}</button>
          </form>
        </div>
      </div>
    </section>
  `;
  document.getElementById("contact-form").onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await state.supabase.from("messages").insert({
      user_id: state.session?.user?.id || null,
      sender_name: document.getElementById("c-name").value.trim(),
      sender_email: document.getElementById("c-email").value.trim(),
      subject: document.getElementById("c-subject").value.trim(),
      body: document.getElementById("c-body").value.trim()
    });
    if (error) return toast(error.message, true);
    toast(state.lang === "ar" ? "تم إرسال رسالتك بنجاح!" : "Message sent successfully!");
    e.target.reset();
  };
}

// ============================================================================
// AUTH MODAL (SIGN IN / SIGN UP)
// ============================================================================
function openAuthModal(mode = "signin") {
  const isUp = mode === "signup";
  openModal(`
    <div class="modal-header">
      <h2>${isUp ? t("signUpTitle") : t("signInTitle")}</h2>
      <button class="close-btn" onclick="window._closeModal()">×</button>
    </div>
    <form id="auth-form">
      ${isUp ? `<div class="form-group"><label>${t("fullName")}</label><input type="text" id="a-name" required /></div>` : ""}
      <div class="form-group"><label>${t("email")}</label><input type="email" id="a-email" required /></div>
      <div class="form-group"><label>${t("password")}</label><input type="password" id="a-pass" required minlength="6" /></div>
      <button class="btn btn-primary" style="width:100%;" type="submit">${isUp ? t("signUpTitle") : t("login")}</button>
    </form>
    <div style="margin-top:14px;text-align:center;font-size:0.9rem;">
      ${isUp
        ? `<a href="javascript:void(0)" style="color:var(--orange);font-weight:700;" onclick="window._authMode('signin')">${t("signInTitle")}</a>`
        : `<a href="javascript:void(0)" style="color:var(--orange);font-weight:700;" onclick="window._authMode('signup')">${t("signUpTitle")}</a>`
      }
    </div>
  `);

  document.getElementById("auth-form").onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById("a-email").value.trim();
    const password = document.getElementById("a-pass").value;
    if (isUp) {
      const full_name = document.getElementById("a-name").value.trim();
      const { error } = await state.supabase.auth.signUp({ email, password, options: { data: { full_name } } });
      if (error) return toast(error.message, true);
      toast(state.lang === "ar" ? "تم إنشاء الحساب بنجاح! تفقد بريدك أو سجل الدخول." : "Account created!");
      closeModal();
    } else {
      const { error } = await state.supabase.auth.signInWithPassword({ email, password });
      if (error) return toast(error.message, true);
      toast(state.lang === "ar" ? "أهلًا بك!" : "Welcome back!");
      closeModal();
    }
  };
}
window._authMode = openAuthModal;

// ============================================================================
// CUSTOMER DASHBOARD
// ============================================================================
async function renderCustomerDashboard(root) {
  if (!state.session) { openAuthModal("signin"); return navigate("home"); }

  const [ordersRes, msgRes] = await Promise.all([
    state.supabase.from("orders").select("*, order_items(*)").eq("user_id", state.session.user.id).order("created_at", { ascending: false }),
    state.supabase.from("messages").select("*").eq("user_id", state.session.user.id).order("created_at", { ascending: false })
  ]);
  const orders = ordersRes.data || [];
  const msgs = msgRes.data || [];
  const purchasedIds = [...new Set(
    orders.filter((o) => ["paid", "completed"].includes(o.payment_status))
      .flatMap((o) => (o.order_items || []).map((i) => i.product_id))
  )];
  const libraryProducts = state.products.filter((p) => purchasedIds.includes(p.id) || Number(p.price_usd) === 0);

  let panelHtml = "";
  if (state.customerTab === "orders") {
    panelHtml = `
      <h2 style="margin-bottom:16px;color:var(--navy);">${t("orders")}</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>#</th><th>${t("date")}</th><th>${t("total")}</th><th>Method</th><th>${t("status")}</th></tr></thead>
          <tbody>
            ${orders.length ? orders.map((o) => `
              <tr>
                <td><strong>${esc(o.order_number)}</strong></td>
                <td>${fmtDate(o.created_at)}</td>
                <td>${fmtUsd(o.total_usd)}</td>
                <td>${esc(o.payment_method.toUpperCase())}</td>
                <td><span class="pill pill-${esc(o.payment_status)}">${esc(o.payment_status)}</span></td>
              </tr>
            `).join("") : `<tr><td colspan="5">${t("noData")}</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  } else if (state.customerTab === "library") {
    panelHtml = `
      <h2 style="margin-bottom:16px;color:var(--navy);">${t("library")}</h2>
      <div class="grid-2">
        ${libraryProducts.length ? libraryProducts.map((p) => `
          <div class="card">
            <div class="card-body">
              <h3 class="card-title">${esc(fField(p, "title"))}</h3>
              <p style="font-size:0.86rem;color:var(--ink-muted);">${esc(p.file_size_label || "PDF")} • ${p.pages_count || ""} ${t("pages")}</p>
              <div style="display:flex;gap:8px;margin-top:10px;">
                <button class="btn btn-primary btn-sm" onclick="window._downloadProduct('${p.id}')">⬇ ${t("downloadPdf")}</button>
                <button class="btn btn-outline btn-sm" onclick="window._openProduct('${p.id}')">★ ${t("addReview")}</button>
              </div>
            </div>
          </div>
        `).join("") : `<p>${t("noData")}</p>`}
      </div>
    `;
  } else if (state.customerTab === "messages") {
    panelHtml = `
      <h2 style="margin-bottom:16px;color:var(--navy);">${t("messages")}</h2>
      ${msgs.length ? msgs.map((m) => `
        <div style="background:var(--beige);padding:14px;border-radius:10px;margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;"><strong>${esc(m.subject)}</strong><span class="pill pill-${esc(m.status)}">${esc(m.status)}</span></div>
          <p style="margin-top:6px;">${esc(m.body)}</p>
          ${m.admin_reply ? `<div style="margin-top:10px;padding:10px;background:var(--white);border-inline-start:3px solid var(--orange);"><strong>Admin:</strong> ${esc(m.admin_reply)}</div>` : ""}
        </div>
      `).join("") : `<p>${t("noData")}</p>`}
    `;
  } else if (state.customerTab === "profile") {
    panelHtml = `
      <h2 style="margin-bottom:16px;color:var(--navy);">${t("profile")}</h2>
      <form id="profile-form" style="max-width:480px;">
        <div class="form-group"><label>${t("email")}</label><input type="email" disabled value="${esc(state.session.user.email)}" /></div>
        <div class="form-group"><label>${t("fullName")}</label><input type="text" id="p-name" value="${esc(state.profile?.full_name || "")}" /></div>
        <div class="form-group"><label>${t("phone")}</label><input type="text" id="p-phone" value="${esc(state.profile?.phone || "")}" /></div>
        <button class="btn btn-primary" type="submit">${t("save")}</button>
      </form>
    `;
  }

  root.innerHTML = `
    <section class="section">
      <div class="container dashboard-layout">
        <aside class="sidebar">
          <div class="sidebar-title">${t("myAccount")}</div>
          <button class="sidebar-btn ${state.customerTab === "orders" ? "active" : ""}" onclick="window._custTab('orders')">${t("orders")}</button>
          <button class="sidebar-btn ${state.customerTab === "library" ? "active" : ""}" onclick="window._custTab('library')">${t("library")}</button>
          <button class="sidebar-btn ${state.customerTab === "messages" ? "active" : ""}" onclick="window._custTab('messages')">${t("messages")}</button>
          <button class="sidebar-btn ${state.customerTab === "profile" ? "active" : ""}" onclick="window._custTab('profile')">${t("profile")}</button>
          <button class="sidebar-btn" style="margin-top:16px;background:var(--red);color:#fff;" onclick="window._logout()">${t("logout")}</button>
        </aside>
        <div class="panel">${panelHtml}</div>
      </div>
    </section>
  `;

  const pForm = document.getElementById("profile-form");
  if (pForm) {
    pForm.onsubmit = async (e) => {
      e.preventDefault();
      const { error } = await state.supabase.from("profiles").update({
        full_name: document.getElementById("p-name").value.trim(),
        phone: document.getElementById("p-phone").value.trim(),
        updated_at: new Date().toISOString()
      }).eq("id", state.session.user.id);
      if (error) return toast(error.message, true);
      await loadProfile();
      toast(state.lang === "ar" ? "تم تحديث بياناتك" : "Profile updated");
    };
  }
}

window._custTab = (tab) => { state.customerTab = tab; renderRoute(); };
window._logout = async () => { await state.supabase.auth.signOut(); navigate("home"); };

window._downloadProduct = async (productId) => {
  try {
    const res = await fetch("/api/download", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${state.session.access_token}`
      },
      body: JSON.stringify({ product_id: productId })
    });
    const data = await res.json();
    if (!res.ok) return toast(data.error || "Download failed", true);
    window.open(data.download_url, "_blank");
  } catch (err) {
    toast(err.message, true);
  }
};

// ============================================================================
// FULL ADMIN DASHBOARD
// ============================================================================
async function renderAdminDashboard(root) {
  if (!state.session || state.profile?.role !== "admin") {
    toast("Admin access required", true);
    return navigate("home");
  }

  const [ordersRes, msgsRes, revRes] = await Promise.all([
    state.supabase.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }),
    state.supabase.from("messages").select("*").order("created_at", { ascending: false }),
    state.supabase.from("reviews").select("*").order("created_at", { ascending: false })
  ]);
  const orders = ordersRes.data || [];
  const messages = msgsRes.data || [];
  const allReviews = revRes.data || [];

  let users = [];
  try {
    const uRes = await fetch("/api/admin-users", {
      headers: { Authorization: `Bearer ${state.session.access_token}` }
    });
    const uData = await uRes.json();
    users = uData.users || [];
  } catch {}

  const paidRevenue = orders.filter((o) => ["paid", "completed"].includes(o.payment_status)).reduce((s, o) => s + Number(o.total_usd || 0), 0);
  let body = "";

  if (state.adminTab === "overview") {
    body = `
      <h2 style="margin-bottom:18px;color:var(--navy);">${t("overview")}</h2>
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">Revenue (USD)</div><div class="kpi-val">${fmtUsd(paidRevenue)}</div></div>
        <div class="kpi-card"><div class="kpi-label">${t("manageOrders")}</div><div class="kpi-val">${orders.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">${t("manageProducts")}</div><div class="kpi-val">${state.products.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">${t("manageUsers")}</div><div class="kpi-val">${users.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">${t("manageMessages")}</div><div class="kpi-val">${messages.filter((m) => m.status === "unread").length}</div></div>
      </div>
      <p style="color:var(--ink-muted);font-size:0.92rem;">Timezone: <strong>Australia/Sydney</strong> • Currency: <strong>USD ($)</strong> • Primary Admin: <strong>its.rymio@gmail.com</strong></p>
    `;
  } else if (state.adminTab === "products") {
    body = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
        <h2 style="color:var(--navy);">${t("manageProducts")}</h2>
        <button class="btn btn-primary btn-sm" onclick="window._adminEditProduct(null)">+ ${state.lang === "ar" ? "إضافة منتج رقمي" : "Add Product"}</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Title</th><th>USD</th><th>PDF File</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${state.products.map((p) => `
              <tr>
                <td><strong>${esc(p.title_ar)}</strong><br/><small>${esc(p.title_en)}</small></td>
                <td>${fmtUsd(p.price_usd)}</td>
                <td><code>${esc(p.file_path || "-")}</code></td>
                <td><span class="pill ${p.is_active ? "pill-active" : "pill-blocked"}">${p.is_active ? "Active" : "Hidden"}</span></td>
                <td>
                  <button class="btn btn-outline btn-sm" onclick="window._adminEditProduct('${p.id}')">${t("edit")}</button>
                  <button class="btn btn-red btn-sm" onclick="window._adminDeleteProduct('${p.id}')">${t("delete")}</button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  } else if (state.adminTab === "articles") {
    body = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
        <h2 style="color:var(--navy);">${t("manageArticles")}</h2>
        <button class="btn btn-primary btn-sm" onclick="window._adminEditArticle(null)">+ ${state.lang === "ar" ? "إضافة مقال" : "Add Article"}</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Title</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead>
          <tbody>
            ${state.articles.map((a) => `
              <tr>
                <td><strong>${esc(a.title_ar)}</strong><br/><small>${esc(a.title_en)}</small></td>
                <td><span class="pill ${a.is_published ? "pill-active" : "pill-pending"}">${a.is_published ? "Published" : "Draft"}</span></td>
                <td>${fmtDate(a.created_at)}</td>
                <td>
                  <button class="btn btn-outline btn-sm" onclick="window._adminEditArticle('${a.id}')">${t("edit")}</button>
                  <button class="btn btn-red btn-sm" onclick="window._adminDeleteArticle('${a.id}')">${t("delete")}</button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  } else if (state.adminTab === "cms") {
    const c = state.settings.cms || {};
    body = `
      <h2 style="margin-bottom:16px;color:var(--navy);">${t("manageCms")}</h2>
      <form id="cms-form" class="form-grid">
        <div class="form-group"><label>Brand Name</label><input type="text" id="cms-brand" value="${esc(c.brand_name || "")}" /></div>
        <div class="form-group"><label>Contact Email</label><input type="email" id="cms-email" value="${esc(c.contact_email || "")}" /></div>
        <div class="form-group"><label>Logo URL (or upload below)</label><input type="text" id="cms-logo" value="${esc(c.logo_url || "")}" /><input type="file" id="cms-logo-file" accept="image/*" /></div>
        <div class="form-group"><label>Hero Image URL (or upload below)</label><input type="text" id="cms-hero-img" value="${esc(c.hero_image_url || "")}" /><input type="file" id="cms-hero-file" accept="image/*" /></div>
        <div class="form-group"><label>Announcement (AR)</label><input type="text" id="cms-ann-ar" value="${esc(c.announcement_ar || "")}" /></div>
        <div class="form-group"><label>Announcement (EN)</label><input type="text" id="cms-ann-en" value="${esc(c.announcement_en || "")}" /></div>
        <div class="form-group"><label>Hero Title (AR)</label><input type="text" id="cms-ht-ar" value="${esc(c.hero_title_ar || "")}" /></div>
        <div class="form-group"><label>Hero Title (EN)</label><input type="text" id="cms-ht-en" value="${esc(c.hero_title_en || "")}" /></div>
        <div class="form-group"><label>Hero Subtitle (AR)</label><textarea id="cms-hs-ar" rows="2">${esc(c.hero_subtitle_ar || "")}</textarea></div>
        <div class="form-group"><label>Hero Subtitle (EN)</label><textarea id="cms-hs-en" rows="2">${esc(c.hero_subtitle_en || "")}</textarea></div>
        <div class="form-group"><label>About Title (AR)</label><input type="text" id="cms-at-ar" value="${esc(c.about_title_ar || "")}" /></div>
        <div class="form-group"><label>About Title (EN)</label><input type="text" id="cms-at-en" value="${esc(c.about_title_en || "")}" /></div>
        <div class="form-group"><label>About Body (AR)</label><textarea id="cms-ab-ar" rows="3">${esc(c.about_body_ar || "")}</textarea></div>
        <div class="form-group"><label>About Body (EN)</label><textarea id="cms-ab-en" rows="3">${esc(c.about_body_en || "")}</textarea></div>
        <div class="form-group"><label>Footer Text (AR)</label><input type="text" id="cms-ft-ar" value="${esc(c.footer_text_ar || "")}" /></div>
        <div class="form-group"><label>Footer Text (EN)</label><input type="text" id="cms-ft-en" value="${esc(c.footer_text_en || "")}" /></div>
        <div class="form-group full"><button class="btn btn-primary" type="submit">${t("save")}</button></div>
      </form>
    `;
  } else if (state.adminTab === "orders") {
    body = `
      <h2 style="margin-bottom:16px;color:var(--navy);">${t("manageOrders")}</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Order #</th><th>Customer</th><th>Total</th><th>Method</th><th>Date</th><th>Status</th></tr></thead>
          <tbody>
            ${orders.map((o) => `
              <tr>
                <td><strong>${esc(o.order_number)}</strong></td>
                <td>${esc(o.user_email)}</td>
                <td>${fmtUsd(o.total_usd)}</td>
                <td>${esc(o.payment_method)}</td>
                <td>${fmtDate(o.created_at)}</td>
                <td>
                  <select onchange="window._adminOrderStatus('${o.id}', this.value)">
                    ${["pending", "paid", "completed", "cancelled", "refunded"].map((st) =>
                      `<option value="${st}" ${o.payment_status === st ? "selected" : ""}>${st}</option>`
                    ).join("")}
                  </select>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  } else if (state.adminTab === "users") {
    body = `
      <h2 style="margin-bottom:16px;color:var(--navy);">${t("manageUsers")}</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Email</th><th>Name</th><th>Role</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead>
          <tbody>
            ${users.map((u) => `
              <tr>
                <td><strong>${esc(u.email)}</strong></td>
                <td>${esc(u.full_name)}</td>
                <td><span class="pill ${u.role === "admin" ? "pill-admin" : "pill-pending"}">${esc(u.role)}</span></td>
                <td><span class="pill ${u.is_blocked ? "pill-blocked" : "pill-active"}">${u.is_blocked ? "Blocked" : "Active"}</span></td>
                <td>${fmtDate(u.created_at)}</td>
                <td>
                  <button class="btn btn-outline btn-sm" onclick="window._adminUserPatch('${u.id}', '${u.role === "admin" ? "customer" : "admin"}', ${u.is_blocked})">Toggle Role</button>
                  <button class="btn btn-red btn-sm" onclick="window._adminUserPatch('${u.id}', '${u.role}', ${!u.is_blocked})">${u.is_blocked ? "Unblock" : "Block"}</button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  } else if (state.adminTab === "messages") {
    body = `
      <h2 style="margin-bottom:16px;color:var(--navy);">${t("manageMessages")}</h2>
      ${messages.length ? messages.map((m) => `
        <div style="background:var(--beige);padding:16px;border-radius:10px;margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;">
            <strong>${esc(m.subject)} — ${esc(m.sender_name)} (${esc(m.sender_email)})</strong>
            <span class="pill pill-${esc(m.status)}">${esc(m.status)} • ${fmtDate(m.created_at)}</span>
          </div>
          <p style="margin:8px 0;">${esc(m.body)}</p>
          <div style="display:flex;gap:8px;margin-top:8px;">
            <input type="text" id="reply-${m.id}" value="${esc(m.admin_reply || "")}" placeholder="Admin reply..." />
            <button class="btn btn-navy btn-sm" onclick="window._adminReplyMsg('${m.id}')">Save Reply</button>
          </div>
        </div>
      `).join("") : `<p>${t("noData")}</p>`}
    `;
  } else if (state.adminTab === "reviews") {
    body = `
      <h2 style="margin-bottom:16px;color:var(--navy);">${t("manageReviews")}</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>User</th><th>Rating</th><th>Comment</th><th>Approved</th><th>Actions</th></tr></thead>
          <tbody>
            ${allReviews.map((r) => `
              <tr>
                <td>${esc(r.user_name)}</td>
                <td class="stars">${"★".repeat(r.rating)}</td>
                <td>${esc(r.comment)}</td>
                <td>${r.is_approved ? "Yes" : "No"}</td>
                <td>
                  <button class="btn btn-outline btn-sm" onclick="window._adminToggleReview('${r.id}', ${!r.is_approved})">${r.is_approved ? "Hide" : "Approve"}</button>
                  <button class="btn btn-red btn-sm" onclick="window._adminDeleteReview('${r.id}')">${t("delete")}</button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  } else if (state.adminTab === "seo") {
    const s = state.settings.seo || {};
    body = `
      <h2 style="margin-bottom:16px;color:var(--navy);">${t("manageSeo")}</h2>
      <form id="seo-form" class="form-grid">
        <div class="form-group"><label>Site Title (AR)</label><input type="text" id="seo-t-ar" value="${esc(s.site_title_ar || "")}" /></div>
        <div class="form-group"><label>Site Title (EN)</label><input type="text" id="seo-t-en" value="${esc(s.site_title_en || "")}" /></div>
        <div class="form-group"><label>Meta Description (AR)</label><textarea id="seo-d-ar" rows="2">${esc(s.meta_description_ar || "")}</textarea></div>
        <div class="form-group"><label>Meta Description (EN)</label><textarea id="seo-d-en" rows="2">${esc(s.meta_description_en || "")}</textarea></div>
        <div class="form-group full"><label>Keywords</label><input type="text" id="seo-kw" value="${esc(s.keywords || "")}" /></div>
        <div class="form-group"><label>OG Image URL</label><input type="text" id="seo-og" value="${esc(s.og_image || "")}" /></div>
        <div class="form-group"><label>Canonical Domain</label><input type="text" id="seo-dom" value="${esc(s.canonical_domain || "https://kemetrex.com")}" /></div>
        <div class="form-group"><label>Google Analytics ID</label><input type="text" id="seo-ga" value="${esc(s.google_analytics_id || "")}" /></div>
        <div class="form-group"><label>Google Site Verification</label><input type="text" id="seo-gsc" value="${esc(s.google_site_verification || "")}" /></div>
        <div class="form-group full"><button class="btn btn-primary" type="submit">${t("save")}</button></div>
      </form>
    `;
  }

  const tabs = [
    ["overview", t("overview")],
    ["products", t("manageProducts")],
    ["articles", t("manageArticles")],
    ["cms", t("manageCms")],
    ["orders", t("manageOrders")],
    ["users", t("manageUsers")],
    ["messages", t("manageMessages")],
    ["reviews", t("manageReviews")],
    ["seo", t("manageSeo")]
  ];

  root.innerHTML = `
    <section class="section">
      <div class="container dashboard-layout">
        <aside class="sidebar">
          <div class="sidebar-title">${t("adminPanel")}</div>
          ${tabs.map(([id, lbl]) => `<button class="sidebar-btn ${state.adminTab === id ? "active" : ""}" onclick="window._adminTab('${id}')">${lbl}</button>`).join("")}
          <button class="sidebar-btn" style="margin-top:16px;background:var(--red);color:#fff;" onclick="window._logout()">${t("logout")}</button>
        </aside>
        <div class="panel">${body}</div>
      </div>
    </section>
  `;

  // Bind CMS & SEO save handlers
  const cmsForm = document.getElementById("cms-form");
  if (cmsForm) {
    cmsForm.onsubmit = async (e) => {
      e.preventDefault();
      let logo_url = document.getElementById("cms-logo").value.trim();
      let hero_image_url = document.getElementById("cms-hero-img").value.trim();
      const logoFile = document.getElementById("cms-logo-file").files[0];
      const heroFile = document.getElementById("cms-hero-file").files[0];
      if (logoFile) logo_url = await uploadPublicMedia(logoFile, "logo");
      if (heroFile) hero_image_url = await uploadPublicMedia(heroFile, "hero");

      const val = {
        ...state.settings.cms,
        brand_name: document.getElementById("cms-brand").value.trim(),
        contact_email: document.getElementById("cms-email").value.trim(),
        logo_url, hero_image_url,
        announcement_ar: document.getElementById("cms-ann-ar").value.trim(),
        announcement_en: document.getElementById("cms-ann-en").value.trim(),
        hero_title_ar: document.getElementById("cms-ht-ar").value.trim(),
        hero_title_en: document.getElementById("cms-ht-en").value.trim(),
        hero_subtitle_ar: document.getElementById("cms-hs-ar").value.trim(),
        hero_subtitle_en: document.getElementById("cms-hs-en").value.trim(),
        about_title_ar: document.getElementById("cms-at-ar").value.trim(),
        about_title_en: document.getElementById("cms-at-en").value.trim(),
        about_body_ar: document.getElementById("cms-ab-ar").value.trim(),
        about_body_en: document.getElementById("cms-ab-en").value.trim(),
        footer_text_ar: document.getElementById("cms-ft-ar").value.trim(),
        footer_text_en: document.getElementById("cms-ft-en").value.trim()
      };
      const { error } = await state.supabase.from("site_settings").upsert({ key: "cms", value: val, updated_at: new Date().toISOString() });
      if (error) return toast(error.message, true);
      await loadPublicData();
      renderChrome();
      toast(state.lang === "ar" ? "تم حفظ النصوص والصور بنجاح!" : "CMS updated!");
    };
  }

  const seoForm = document.getElementById("seo-form");
  if (seoForm) {
    seoForm.onsubmit = async (e) => {
      e.preventDefault();
      const val = {
        ...state.settings.seo,
        site_title_ar: document.getElementById("seo-t-ar").value.trim(),
        site_title_en: document.getElementById("seo-t-en").value.trim(),
        meta_description_ar: document.getElementById("seo-d-ar").value.trim(),
        meta_description_en: document.getElementById("seo-d-en").value.trim(),
        keywords: document.getElementById("seo-kw").value.trim(),
        og_image: document.getElementById("seo-og").value.trim(),
        canonical_domain: document.getElementById("seo-dom").value.trim(),
        google_analytics_id: document.getElementById("seo-ga").value.trim(),
        google_site_verification: document.getElementById("seo-gsc").value.trim()
      };
      const { error } = await state.supabase.from("site_settings").upsert({ key: "seo", value: val, updated_at: new Date().toISOString() });
      if (error) return toast(error.message, true);
      await loadPublicData();
      toast(state.lang === "ar" ? "تم حفظ إعدادات SEO بنجاح!" : "SEO settings saved!");
    };
  }
}

async function uploadPublicMedia(file, prefix) {
  const path = `${prefix}-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "")}`;
  const { error } = await state.supabase.storage.from("public-media").upload(path, file, { upsert: true });
  if (error) throw error;
  const { data } = state.supabase.storage.from("public-media").getPublicUrl(path);
  return data.publicUrl;
}

async function uploadDigitalProductFile(file) {
  const path = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "")}`;
  const { error } = await state.supabase.storage.from("digital-products").upload(path, file, { upsert: true });
  if (error) throw error;
  return path;
}

window._adminTab = (tab) => { state.adminTab = tab; renderRoute(); };

window._adminEditProduct = (id) => {
  const p = id ? state.products.find((x) => x.id === id) : {};
  openModal(`
    <div class="modal-header">
      <h2>${id ? "Edit Product" : "New Digital Product"}</h2>
      <button class="close-btn" onclick="window._closeModal()">×</button>
    </div>
    <form id="prod-form" class="form-grid">
      <div class="form-group"><label>Slug</label><input type="text" id="pr-slug" required value="${esc(p.slug || "")}" /></div>
      <div class="form-group"><label>Price (USD)</label><input type="number" step="0.01" id="pr-price" required value="${esc(p.price_usd ?? 9.99)}" /></div>
      <div class="form-group"><label>Title (AR)</label><input type="text" id="pr-tar" required value="${esc(p.title_ar || "")}" /></div>
      <div class="form-group"><label>Title (EN)</label><input type="text" id="pr-ten" required value="${esc(p.title_en || "")}" /></div>
      <div class="form-group"><label>Description (AR)</label><textarea id="pr-dar" rows="3">${esc(p.description_ar || "")}</textarea></div>
      <div class="form-group"><label>Description (EN)</label><textarea id="pr-den" rows="3">${esc(p.description_en || "")}</textarea></div>
      <div class="form-group"><label>Cover Image URL (or Upload)</label><input type="text" id="pr-cov" value="${esc(p.cover_url || "")}" /><input type="file" id="pr-cov-file" accept="image/*" /></div>
      <div class="form-group"><label>Private PDF Path (or Upload PDF)</label><input type="text" id="pr-file" value="${esc(p.file_path || "")}" /><input type="file" id="pr-pdf-file" accept=".pdf,.zip" /></div>
      <div class="form-group"><label>Pages Count</label><input type="number" id="pr-pages" value="${esc(p.pages_count || 0)}" /></div>
      <div class="form-group"><label>Active</label><select id="pr-active"><option value="true" ${p.is_active !== false ? "selected" : ""}>Active</option><option value="false" ${p.is_active === false ? "selected" : ""}>Hidden</option></select></div>
      <div class="form-group full"><button class="btn btn-primary" type="submit">${t("save")}</button></div>
    </form>
  `);

  document.getElementById("prod-form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      let cover_url = document.getElementById("pr-cov").value.trim();
      let file_path = document.getElementById("pr-file").value.trim();
      const covF = document.getElementById("pr-cov-file").files[0];
      const pdfF = document.getElementById("pr-pdf-file").files[0];
      if (covF) cover_url = await uploadPublicMedia(covF, "cover");
      if (pdfF) file_path = await uploadDigitalProductFile(pdfF);

      const payload = {
        slug: document.getElementById("pr-slug").value.trim(),
        price_usd: Number(document.getElementById("pr-price").value),
        title_ar: document.getElementById("pr-tar").value.trim(),
        title_en: document.getElementById("pr-ten").value.trim(),
        description_ar: document.getElementById("pr-dar").value.trim(),
        description_en: document.getElementById("pr-den").value.trim(),
        cover_url, file_path,
        pages_count: Number(document.getElementById("pr-pages").value || 0),
        is_active: document.getElementById("pr-active").value === "true",
        updated_at: new Date().toISOString()
      };
      const q = id
        ? state.supabase.from("products").update(payload).eq("id", id)
        : state.supabase.from("products").insert(payload);
      const { error } = await q;
      if (error) throw error;
      closeModal();
      await loadPublicData();
      renderRoute();
      toast("Product saved!");
    } catch (err) { toast(err.message, true); }
  };
};

window._adminDeleteProduct = async (id) => {
  if (!confirm("Delete this product?")) return;
  await state.supabase.from("products").delete().eq("id", id);
  await loadPublicData();
  renderRoute();
};

window._adminEditArticle = (id) => {
  const a = id ? state.articles.find((x) => x.id === id) : {};
  openModal(`
    <div class="modal-header">
      <h2>${id ? "Edit Article" : "New Article"}</h2>
      <button class="close-btn" onclick="window._closeModal()">×</button>
    </div>
    <form id="art-form" class="form-grid">
      <div class="form-group"><label>Slug</label><input type="text" id="ar-slug" required value="${esc(a.slug || "")}" /></div>
      <div class="form-group"><label>Cover URL</label><input type="text" id="ar-cov" value="${esc(a.cover_url || "")}" /></div>
      <div class="form-group"><label>Title (AR)</label><input type="text" id="ar-tar" required value="${esc(a.title_ar || "")}" /></div>
      <div class="form-group"><label>Title (EN)</label><input type="text" id="ar-ten" required value="${esc(a.title_en || "")}" /></div>
      <div class="form-group"><label>Excerpt (AR)</label><textarea id="ar-ear" rows="2">${esc(a.excerpt_ar || "")}</textarea></div>
      <div class="form-group"><label>Excerpt (EN)</label><textarea id="ar-een" rows="2">${esc(a.excerpt_en || "")}</textarea></div>
      <div class="form-group"><label>Content (AR)</label><textarea id="ar-car" rows="5">${esc(a.content_ar || "")}</textarea></div>
      <div class="form-group"><label>Content (EN)</label><textarea id="ar-cen" rows="5">${esc(a.content_en || "")}</textarea></div>
      <div class="form-group full"><button class="btn btn-primary" type="submit">${t("save")}</button></div>
    </form>
  `);
  document.getElementById("art-form").onsubmit = async (e) => {
    e.preventDefault();
    const payload = {
      slug: document.getElementById("ar-slug").value.trim(),
      cover_url: document.getElementById("ar-cov").value.trim(),
      title_ar: document.getElementById("ar-tar").value.trim(),
      title_en: document.getElementById("ar-ten").value.trim(),
      excerpt_ar: document.getElementById("ar-ear").value.trim(),
      excerpt_en: document.getElementById("ar-een").value.trim(),
      content_ar: document.getElementById("ar-car").value.trim(),
      content_en: document.getElementById("ar-cen").value.trim(),
      is_published: true,
      updated_at: new Date().toISOString()
    };
    const q = id ? state.supabase.from("articles").update(payload).eq("id", id) : state.supabase.from("articles").insert(payload);
    const { error } = await q;
    if (error) return toast(error.message, true);
    closeModal();
    await loadPublicData();
    renderRoute();
    toast("Article saved!");
  };
};

window._adminDeleteArticle = async (id) => {
  if (!confirm("Delete this article?")) return;
  await state.supabase.from("articles").delete().eq("id", id);
  await loadPublicData();
  renderRoute();
};

window._adminOrderStatus = async (id, payment_status) => {
  const { error } = await state.supabase.from("orders").update({ payment_status, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return toast(error.message, true);
  toast("Order status updated");
};

window._adminUserPatch = async (user_id, role, is_blocked) => {
  const res = await fetch("/api/admin-users", {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${state.session.access_token}` },
    body: JSON.stringify({ user_id, role, is_blocked })
  });
  if (!res.ok) return toast("Update failed", true);
  toast("User updated");
  renderRoute();
};

window._adminReplyMsg = async (id) => {
  const admin_reply = document.getElementById(`reply-${id}`).value.trim();
  const { error } = await state.supabase.from("messages").update({ admin_reply, status: "replied", updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return toast(error.message, true);
  toast("Reply saved");
  renderRoute();
};

window._adminToggleReview = async (id, is_approved) => {
  await state.supabase.from("reviews").update({ is_approved }).eq("id", id);
  await loadPublicData();
  renderRoute();
};

window._adminDeleteReview = async (id) => {
  await state.supabase.from("reviews").delete().eq("id", id);
  await loadPublicData();
  renderRoute();
};

init();
