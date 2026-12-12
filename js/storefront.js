import { DEFAULT_SHOP_SETTINGS } from "./config.js";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase-client.js";
import {
  CATEGORIES,
  DEMO_JERSEYS,
  buildTelUrl,
  buildWhatsAppUrl,
  escapeHtml,
  formatPrice,
  getCategoryMeta,
  getPlaceholderArtwork,
} from "./catalog-utils.js";

const state = {
  jerseys: [],
  settings: { ...DEFAULT_SHOP_SETTINGS },
  selectedCategory: "all",
  searchQuery: "",
  availableOnly: false,
  activeJersey: null,
};

const els = {
  demoBanner: document.getElementById("demo-banner"),
  brandMark: document.getElementById("brand-mark"),
  shopName: document.getElementById("shop-name"),
  shopTagline: document.getElementById("shop-tagline"),
  deliveryNote: document.getElementById("delivery-note"),
  ownerName: document.getElementById("owner-name"),
  ownerPhoneLink: document.getElementById("owner-phone-link"),
  headerWhatsapp: document.getElementById("header-whatsapp"),
  cardWhatsapp: document.getElementById("card-whatsapp"),
  footerInfo: document.getElementById("footer-shop-info"),
  catalogRoot: document.getElementById("catalog-root"),
  searchInput: document.getElementById("search-input"),
  availableOnly: document.getElementById("available-only"),
  tabButtons: Array.from(document.querySelectorAll(".tab-btn")),
  modal: document.getElementById("order-modal"),
  closeModalBtn: document.getElementById("close-modal-btn"),
  modalCategoryBadge: document.getElementById("modal-category-badge"),
  modalJerseyTitle: document.getElementById("modal-jersey-title"),
  modalJerseyPrice: document.getElementById("modal-jersey-price"),
  orderForm: document.getElementById("order-form"),
  orderSize: document.getElementById("order-size"),
  orderQty: document.getElementById("order-qty"),
  customerName: document.getElementById("customer-name"),
  customerPhone: document.getElementById("customer-phone"),
  deliveryAddress: document.getElementById("delivery-address"),
  orderNotes: document.getElementById("order-notes"),
  orderFeedback: document.getElementById("order-feedback"),
  whatsappOrderBtn: document.getElementById("whatsapp-order-btn"),
  submitInquiryBtn: document.getElementById("submit-inquiry-btn"),
  callOwnerBtn: document.getElementById("call-owner-btn"),
};

function applyShopSettings(settings) {
  state.settings = { ...DEFAULT_SHOP_SETTINGS, ...settings };
  const s = state.settings;
  const initials = s.shop_name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "JS";

  document.title = `${s.shop_name} — Football, Cricket & Jackets`;
  els.brandMark.textContent = initials;
  els.shopName.textContent = s.shop_name;
  els.shopTagline.textContent = s.tagline;
  els.deliveryNote.textContent = s.delivery_note;
  if (els.ownerName) els.ownerName.textContent = s.owner_name || "Kinshuk Rakshit";
  els.ownerPhoneLink.textContent = s.phone_display;
  els.ownerPhoneLink.href = buildTelUrl(s.phone_display);
  els.callOwnerBtn.href = buildTelUrl(s.phone_display);
  const directWhatsappUrl = buildWhatsAppUrl(
    s.whatsapp_number,
    `Hi ${s.owner_name || "Owner"}! I visited ${s.shop_name} and want to inquire about a jersey.`
  );
  els.headerWhatsapp.href = directWhatsappUrl;
  if (els.cardWhatsapp) els.cardWhatsapp.href = directWhatsappUrl;
  els.footerInfo.textContent = `${s.shop_name} — Direct Owner Delivery (${s.owner_name || "Kinshuk Rakshit"})`;
}

function getFilteredJerseys(categoryId) {
  const query = state.searchQuery.trim().toLowerCase();
  return state.jerseys.filter((item) => {
    if (item.category !== categoryId) return false;
    if (state.availableOnly && !item.is_available) return false;
    if (!query) return true;
    return (
      item.name.toLowerCase().includes(query) ||
      (item.edition || "").toLowerCase().includes(query) ||
      (item.description || "").toLowerCase().includes(query)
    );
  });
}

function renderCatalog() {
  const visibleCategories =
    state.selectedCategory === "all"
      ? CATEGORIES
      : CATEGORIES.filter((c) => c.id === state.selectedCategory);

  const html = visibleCategories
    .map((cat) => {
      const items = getFilteredJerseys(cat.id);
      const cardsHtml = items.length
        ? `<div class="jersey-grid">${items.map(renderJerseyCard).join("")}</div>`
        : `<div class="empty-state">No ${escapeHtml(cat.label.toLowerCase())} match your current filter.</div>`;

      return `
        <section class="catalog-section" id="section-${cat.id}">
          <div class="section-header">
            <div class="section-title-wrap">
              <h2 class="section-title">${escapeHtml(cat.label)}</h2>
              <span class="section-badge">${escapeHtml(cat.badge)}</span>
            </div>
            <span class="section-count">${items.length} ${items.length === 1 ? "item" : "items"}</span>
          </div>
          ${cardsHtml}
        </section>
      `;
    })
    .join("");

  els.catalogRoot.innerHTML = html;
}

function renderJerseyCard(item) {
  const imgSrc = item.image_url?.trim() || getPlaceholderArtwork(item.category, item.name);
  const sizes = Array.isArray(item.sizes) && item.sizes.length ? item.sizes : ["M", "L", "XL"];
  const priceText = formatPrice(item.price, state.settings.currency_symbol);
  const stockBadge = item.is_available
    ? `<span class="stock-badge in-stock">Available</span>`
    : `<span class="stock-badge out-stock">Out of Stock</span>`;

  const actionButton = item.is_available
    ? `<button type="button" class="btn btn-primary btn-sm" data-order-id="${escapeHtml(item.id)}">Order / Contact</button>`
    : `<button type="button" class="btn btn-sm" data-restock-id="${escapeHtml(item.id)}">Ask Restock</button>`;

  return `
    <article class="jersey-card">
      <div class="jersey-media">
        <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(item.name)}" loading="lazy" />
        ${stockBadge}
        ${item.edition ? `<span class="edition-badge">${escapeHtml(item.edition)}</span>` : ""}
      </div>
      <div class="jersey-body">
        <h3 class="jersey-title">${escapeHtml(item.name)}</h3>
        <p class="jersey-desc">${escapeHtml(item.description || "Premium quality fabric ready for direct owner delivery.")}</p>
        <div class="sizes-row" aria-label="Available sizes">
          ${sizes.map((sz) => `<span class="size-chip">${escapeHtml(sz)}</span>`).join("")}
        </div>
        <div class="jersey-footer">
          <span class="price-tag">${escapeHtml(priceText)}</span>
          ${actionButton}
        </div>
      </div>
    </article>
  `;
}

function openOrderModal(jersey) {
  state.activeJersey = jersey;
  const meta = getCategoryMeta(jersey.category);
  const sizes = Array.isArray(jersey.sizes) && jersey.sizes.length ? jersey.sizes : ["M", "L", "XL"];

  els.modalCategoryBadge.textContent = meta.label;
  els.modalJerseyTitle.textContent = jersey.name;
  els.modalJerseyPrice.textContent = formatPrice(jersey.price, state.settings.currency_symbol);
  els.orderSize.innerHTML = sizes
    .map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`)
    .join("");
  els.orderQty.value = "1";
  els.orderFeedback.hidden = true;
  els.submitInquiryBtn.disabled = !isSupabaseConfigured();
  els.submitInquiryBtn.title = isSupabaseConfigured()
    ? ""
    : "Connect Supabase in js/config.js to save web delivery requests; WhatsApp order works right now.";
  els.modal.hidden = false;
}

function closeOrderModal() {
  els.modal.hidden = true;
  state.activeJersey = null;
}

function buildOrderMessage() {
  const item = state.activeJersey;
  const meta = getCategoryMeta(item.category);
  const priceText = formatPrice(item.price, state.settings.currency_symbol);
  const size = els.orderSize.value || "M";
  const qty = els.orderQty.value || "1";
  const name = els.customerName.value.trim() || "Customer";
  const phone = els.customerPhone.value.trim() || "Not provided";
  const addr = els.deliveryAddress.value.trim() || "Not provided";
  const notes = els.orderNotes.value.trim();

  return [
    `Hi! I want to order from ${state.settings.shop_name}:`,
    `Item: ${item.name} (${meta.label})`,
    `Price: ${priceText} x ${qty}`,
    `Size: ${size}`,
    `Name: ${name}`,
    `Phone: ${phone}`,
    `Delivery Address: ${addr}`,
    notes ? `Note: ${notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function showOrderFeedback(type, message) {
  els.orderFeedback.className = `status-msg ${type}`;
  els.orderFeedback.textContent = message;
  els.orderFeedback.hidden = false;
}

async function handleInquirySubmit(event) {
  event.preventDefault();
  if (!state.activeJersey) return;

  const supabase = getSupabaseClient();
  if (!supabase) {
    showOrderFeedback(
      "error",
      "Website delivery requests require Supabase setup. Please use 'Send Order on WhatsApp' or call the owner."
    );
    return;
  }

  els.submitInquiryBtn.disabled = true;
  els.submitInquiryBtn.textContent = "Sending...";

  const payload = {
    jersey_id: state.activeJersey.id,
    jersey_name: state.activeJersey.name,
    jersey_category: state.activeJersey.category,
    jersey_price: Number(state.activeJersey.price),
    selected_size: els.orderSize.value,
    quantity: Number(els.orderQty.value) || 1,
    customer_name: els.customerName.value.trim(),
    customer_phone: els.customerPhone.value.trim(),
    delivery_address: els.deliveryAddress.value.trim(),
    notes: els.orderNotes.value.trim() || null,
  };

  const { error } = await supabase.from("delivery_inquiries").insert(payload);

  els.submitInquiryBtn.disabled = false;
  els.submitInquiryBtn.textContent = "Send Delivery Request on Website";

  if (error) {
    showOrderFeedback("error", `Could not send request: ${error.message}`);
    return;
  }

  showOrderFeedback(
    "success",
    "Delivery request sent! The owner will contact you shortly to arrange hand delivery."
  );
  els.orderForm.reset();
}

async function loadStorefrontData() {
  const supabase = getSupabaseClient();
  if (!supabase) {
    if (els.demoBanner) els.demoBanner.hidden = false;
    state.jerseys = DEMO_JERSEYS;
    applyShopSettings(DEFAULT_SHOP_SETTINGS);
    renderCatalog();
    return;
  }

  if (els.demoBanner) els.demoBanner.hidden = true;
  const [{ data: settingsData }, { data: jerseysData, error: jerseysError }] = await Promise.all([
    supabase.from("shop_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("jerseys").select("*").order("created_at", { ascending: false }),
  ]);

  if (settingsData) {
    applyShopSettings(settingsData);
  } else {
    applyShopSettings(DEFAULT_SHOP_SETTINGS);
  }

  if (jerseysError) {
    els.catalogRoot.innerHTML = `<div class="status-msg error">Failed to load jerseys: ${escapeHtml(jerseysError.message)}</div>`;
    return;
  }

  state.jerseys = jerseysData || [];
  renderCatalog();
}

function bindEvents() {
  els.tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      els.tabButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.selectedCategory = btn.dataset.category || "all";
      renderCatalog();
    });
  });

  els.searchInput.addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    renderCatalog();
  });

  els.availableOnly.addEventListener("change", (e) => {
    state.availableOnly = e.target.checked;
    renderCatalog();
  });

  els.catalogRoot.addEventListener("click", (e) => {
    const orderBtn = e.target.closest("[data-order-id]");
    if (orderBtn) {
      const jersey = state.jerseys.find((j) => j.id === orderBtn.dataset.orderId);
      if (jersey) openOrderModal(jersey);
      return;
    }

    const restockBtn = e.target.closest("[data-restock-id]");
    if (restockBtn) {
      const jersey = state.jerseys.find((j) => j.id === restockBtn.dataset.restockId);
      if (jersey) {
        const msg = `Hi! Is "${jersey.name}" (${getCategoryMeta(jersey.category).label}) coming back in stock soon?`;
        window.open(buildWhatsAppUrl(state.settings.whatsapp_number, msg), "_blank", "noopener,noreferrer");
      }
    }
  });

  els.closeModalBtn.addEventListener("click", closeOrderModal);
  els.modal.addEventListener("click", (e) => {
    if (e.target === els.modal) closeOrderModal();
  });

  els.whatsappOrderBtn.addEventListener("click", () => {
    if (!state.activeJersey) return;
    const url = buildWhatsAppUrl(state.settings.whatsapp_number, buildOrderMessage());
    window.open(url, "_blank", "noopener,noreferrer");
  });

  els.orderForm.addEventListener("submit", handleInquirySubmit);
}

bindEvents();
loadStorefrontData();
