import { DEFAULT_SHOP_SETTINGS } from "./config.js";
import { requireOwnerAuth, signOutOwner } from "./auth.js";
import {
  ALL_SIZES,
  buildWhatsAppUrl,
  escapeHtml,
  formatPrice,
  getCategoryMeta,
  getPlaceholderArtwork,
} from "./catalog-utils.js";

const state = {
  supabase: null,
  user: null,
  jerseys: [],
  inquiries: [],
  settings: { ...DEFAULT_SHOP_SETTINGS },
  editingId: null,
  filterCategory: "all",
};

const els = {
  adminUserEmail: document.getElementById("admin-user-email"),
  logoutBtn: document.getElementById("logout-btn"),
  authGateBox: document.getElementById("auth-gate-box"),
  adminMain: document.getElementById("admin-main"),
  formHeading: document.getElementById("form-heading"),
  cancelEditBtn: document.getElementById("cancel-edit-btn"),
  jerseyForm: document.getElementById("jersey-form"),
  jerseyName: document.getElementById("jersey-name"),
  jerseyCategory: document.getElementById("jersey-category"),
  jerseyPrice: document.getElementById("jersey-price"),
  jerseyEdition: document.getElementById("jersey-edition"),
  jerseyAvailable: document.getElementById("jersey-available"),
  jerseyImageFile: document.getElementById("jersey-image-file"),
  jerseyImageUrl: document.getElementById("jersey-image-url"),
  sizePicker: document.getElementById("size-picker"),
  jerseyDescription: document.getElementById("jersey-description"),
  jerseyFormStatus: document.getElementById("jersey-form-status"),
  saveJerseyBtn: document.getElementById("save-jersey-btn"),
  inventoryCount: document.getElementById("inventory-count"),
  adminFilterCategory: document.getElementById("admin-filter-category"),
  inventoryList: document.getElementById("inventory-list"),
  inquiriesCount: document.getElementById("inquiries-count"),
  inquiriesList: document.getElementById("inquiries-list"),
  settingsForm: document.getElementById("settings-form"),
  settingShopName: document.getElementById("setting-shop-name"),
  settingOwnerName: document.getElementById("setting-owner-name"),
  settingCurrency: document.getElementById("setting-currency"),
  settingWhatsapp: document.getElementById("setting-whatsapp"),
  settingPhone: document.getElementById("setting-phone"),
  settingTagline: document.getElementById("setting-tagline"),
  settingDeliveryNote: document.getElementById("setting-delivery-note"),
  settingsStatus: document.getElementById("settings-status"),
  saveSettingsBtn: document.getElementById("save-settings-btn"),
};

function renderSizePicker(selectedSizes = ["S", "M", "L", "XL"]) {
  const selectedSet = new Set(selectedSizes);
  els.sizePicker.innerHTML = ALL_SIZES.map(
    (sz) => `
      <label class="size-toggle">
        <input type="checkbox" name="jersey-size" value="${sz}" ${selectedSet.has(sz) ? "checked" : ""} />
        <span>${sz}</span>
      </label>
    `
  ).join("");
}

function getSelectedSizes() {
  const checked = Array.from(els.sizePicker.querySelectorAll('input[name="jersey-size"]:checked'))
    .map((el) => el.value);
  return checked.length ? checked : ["M", "L"];
}

function showStatus(el, type, text) {
  el.className = `status-msg ${type}`;
  el.textContent = text;
  el.hidden = false;
}

function resetJerseyForm() {
  state.editingId = null;
  els.jerseyForm.reset();
  els.jerseyAvailable.value = "true";
  renderSizePicker(["S", "M", "L", "XL"]);
  els.formHeading.textContent = "Add New Jersey / Jacket";
  els.saveJerseyBtn.textContent = "Add Jersey to Shop";
  els.cancelEditBtn.hidden = true;
}

async function uploadImageIfSelected(file) {
  if (!file) return null;
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const path = `${state.user.id}/${safeName}`;

  const { error: uploadError } = await state.supabase.storage
    .from("jersey-images")
    .upload(path, file, { cacheControl: "3600", upsert: false });

  if (uploadError) {
    throw new Error(`Image upload failed: ${uploadError.message}`);
  }

  const { data } = state.supabase.storage.from("jersey-images").getPublicUrl(path);
  return data.publicUrl;
}

function renderInventory() {
  const items =
    state.filterCategory === "all"
      ? state.jerseys
      : state.jerseys.filter((j) => j.category === state.filterCategory);

  els.inventoryCount.textContent = String(items.length);

  if (!items.length) {
    els.inventoryList.innerHTML = `<div class="empty-state">No items in this section yet. Add your first jersey above!</div>`;
    return;
  }

  els.inventoryList.innerHTML = items
    .map((item) => {
      const meta = getCategoryMeta(item.category);
      const img = item.image_url?.trim() || getPlaceholderArtwork(item.category, item.name);
      const price = formatPrice(item.price, state.settings.currency_symbol);
      const toggleLabel = item.is_available ? "Mark Out of Stock" : "Mark Available";
      const statusBadge = item.is_available
        ? `<span style="color:#6ee7b7;font-weight:700;">Available</span>`
        : `<span style="color:#fca5a5;font-weight:700;">Out of Stock</span>`;

      return `
        <div class="admin-item-row">
          <img class="admin-thumb" src="${escapeHtml(img)}" alt="${escapeHtml(item.name)}" />
          <div>
            <div style="font-weight:700;">${escapeHtml(item.name)}</div>
            <div style="font-size:0.84rem;color:var(--text-muted);">
              ${escapeHtml(meta.label)} · <strong>${escapeHtml(price)}</strong> · ${statusBadge}
              ${item.sizes?.length ? ` · Sizes: ${escapeHtml(item.sizes.join(", "))}` : ""}
            </div>
          </div>
          <div class="admin-row-actions">
            <button type="button" class="btn btn-sm" data-toggle-stock="${escapeHtml(item.id)}">${toggleLabel}</button>
            <button type="button" class="btn btn-sm" data-edit-id="${escapeHtml(item.id)}">Edit</button>
            <button type="button" class="btn btn-danger btn-sm" data-delete-id="${escapeHtml(item.id)}">Delete</button>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderInquiries() {
  els.inquiriesCount.textContent = String(state.inquiries.length);

  if (!state.inquiries.length) {
    els.inquiriesList.innerHTML = `<div class="empty-state">No website delivery requests yet.</div>`;
    return;
  }

  els.inquiriesList.innerHTML = state.inquiries
    .map((inq) => {
      const price = formatPrice(inq.jersey_price, state.settings.currency_symbol);
      const dateText = new Date(inq.created_at).toLocaleString();
      const waLink = buildWhatsAppUrl(
        inq.customer_phone,
        `Hi ${inq.customer_name}, thanks for your order for ${inq.jersey_name} (Size ${inq.selected_size}) from ${state.settings.shop_name}!`
      );

      return `
        <div class="admin-item-row" style="grid-template-columns:1fr auto;">
          <div>
            <div style="font-weight:700;">
              ${escapeHtml(inq.jersey_name)} — ${escapeHtml(price)} × ${escapeHtml(inq.quantity)} (Size ${escapeHtml(inq.selected_size)})
            </div>
            <div style="font-size:0.86rem;color:var(--text-muted);margin-top:4px;">
              <strong>Customer:</strong> ${escapeHtml(inq.customer_name)} (${escapeHtml(inq.customer_phone)})<br />
              <strong>Address:</strong> ${escapeHtml(inq.delivery_address)}
              ${inq.notes ? `<br /><strong>Note:</strong> ${escapeHtml(inq.notes)}` : ""}
              <br /><span>Submitted: ${escapeHtml(dateText)}</span>
            </div>
          </div>
          <div class="admin-row-actions" style="align-items:center;">
            <select data-inquiry-status="${escapeHtml(inq.id)}" style="padding:7px 10px;border-radius:8px;border:1px solid var(--border);background:var(--bg);font-size:0.82rem;">
              ${["new", "contacted", "delivered", "cancelled"]
                .map(
                  (st) =>
                    `<option value="${st}" ${inq.status === st ? "selected" : ""}>${st.toUpperCase()}</option>`
                )
                .join("")}
            </select>
            <a href="${escapeHtml(waLink)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm">WhatsApp</a>
          </div>
        </div>
      `;
    })
    .join("");
}

function populateSettingsForm(settings) {
  state.settings = { ...DEFAULT_SHOP_SETTINGS, ...settings };
  els.settingShopName.value = state.settings.shop_name;
  els.settingOwnerName.value = state.settings.owner_name || "Kinshuk Rakshit";
  els.settingCurrency.value = state.settings.currency_symbol;
  els.settingWhatsapp.value = state.settings.whatsapp_number;
  els.settingPhone.value = state.settings.phone_display;
  els.settingTagline.value = state.settings.tagline;
  els.settingDeliveryNote.value = state.settings.delivery_note;
}

async function loadAdminData() {
  const [jerseysRes, inquiriesRes, settingsRes] = await Promise.all([
    state.supabase.from("jerseys").select("*").order("created_at", { ascending: false }),
    state.supabase.from("delivery_inquiries").select("*").order("created_at", { ascending: false }),
    state.supabase.from("shop_settings").select("*").eq("id", 1).maybeSingle(),
  ]);

  if (settingsRes.data) {
    populateSettingsForm(settingsRes.data);
  } else {
    populateSettingsForm(DEFAULT_SHOP_SETTINGS);
  }

  state.jerseys = jerseysRes.data || [];
  state.inquiries = inquiriesRes.data || [];

  renderInventory();
  renderInquiries();
}

async function handleSaveJersey(e) {
  e.preventDefault();
  els.jerseyFormStatus.hidden = true;
  els.saveJerseyBtn.disabled = true;

  try {
    const file = els.jerseyImageFile.files?.[0];
    let imageUrl = els.jerseyImageUrl.value.trim() || null;
    if (file) {
      imageUrl = await uploadImageIfSelected(file);
    }

    const payload = {
      name: els.jerseyName.value.trim(),
      category: els.jerseyCategory.value,
      price: Number(els.jerseyPrice.value),
      edition: els.jerseyEdition.value.trim() || "Standard",
      is_available: els.jerseyAvailable.value === "true",
      sizes: getSelectedSizes(),
      image_url: imageUrl,
      description: els.jerseyDescription.value.trim() || null,
    };

    if (state.editingId) {
      const { error } = await state.supabase
        .from("jerseys")
        .update(payload)
        .eq("id", state.editingId);
      if (error) throw error;
      showStatus(els.jerseyFormStatus, "success", "Jersey updated successfully.");
    } else {
      const { error } = await state.supabase.from("jerseys").insert(payload);
      if (error) throw error;
      showStatus(els.jerseyFormStatus, "success", "New jersey added to your public storefront!");
    }

    resetJerseyForm();
    await loadAdminData();
  } catch (err) {
    showStatus(els.jerseyFormStatus, "error", err.message || "Failed to save jersey.");
  } finally {
    els.saveJerseyBtn.disabled = false;
  }
}

async function handleInventoryAction(e) {
  const toggleBtn = e.target.closest("[data-toggle-stock]");
  if (toggleBtn) {
    const id = toggleBtn.dataset.toggleStock;
    const item = state.jerseys.find((j) => j.id === id);
    if (!item) return;

    const { error } = await state.supabase
      .from("jerseys")
      .update({ is_available: !item.is_available })
      .eq("id", id);

    if (error) {
      alert(`Error updating stock: ${error.message}`);
      return;
    }
    await loadAdminData();
    return;
  }

  const editBtn = e.target.closest("[data-edit-id]");
  if (editBtn) {
    const item = state.jerseys.find((j) => j.id === editBtn.dataset.editId);
    if (!item) return;
    state.editingId = item.id;
    els.jerseyName.value = item.name;
    els.jerseyCategory.value = item.category;
    els.jerseyPrice.value = String(item.price);
    els.jerseyEdition.value = item.edition || "";
    els.jerseyAvailable.value = item.is_available ? "true" : "false";
    els.jerseyImageUrl.value = item.image_url || "";
    els.jerseyDescription.value = item.description || "";
    renderSizePicker(item.sizes || ["S", "M", "L", "XL"]);
    els.formHeading.textContent = `Editing: ${item.name}`;
    els.saveJerseyBtn.textContent = "Save Changes";
    els.cancelEditBtn.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  const deleteBtn = e.target.closest("[data-delete-id]");
  if (deleteBtn) {
    const id = deleteBtn.dataset.deleteId;
    if (!confirm("Delete this jersey from your shop?")) return;
    const { error } = await state.supabase.from("jerseys").delete().eq("id", id);
    if (error) {
      alert(`Delete failed: ${error.message}`);
      return;
    }
    if (state.editingId === id) resetJerseyForm();
    await loadAdminData();
  }
}

async function handleInquiryStatusChange(e) {
  const select = e.target.closest("[data-inquiry-status]");
  if (!select) return;
  const id = select.dataset.inquiryStatus;
  const status = select.value;

  const { error } = await state.supabase
    .from("delivery_inquiries")
    .update({ status })
    .eq("id", id);

  if (error) {
    alert(`Failed to update request status: ${error.message}`);
  }
}

async function handleSaveSettings(e) {
  e.preventDefault();
  els.settingsStatus.hidden = true;
  els.saveSettingsBtn.disabled = true;

  const payload = {
    id: 1,
    shop_name: els.settingShopName.value.trim(),
    owner_name: els.settingOwnerName.value.trim() || "Kinshuk Rakshit",
    currency_symbol: els.settingCurrency.value.trim() || "₹",
    whatsapp_number: els.settingWhatsapp.value.replace(/[^\d]/g, ""),
    phone_display: els.settingPhone.value.trim(),
    tagline: els.settingTagline.value.trim(),
    delivery_note: els.settingDeliveryNote.value.trim(),
  };

  const { error } = await state.supabase
    .from("shop_settings")
    .upsert(payload, { onConflict: "id" });

  els.saveSettingsBtn.disabled = false;

  if (error) {
    showStatus(els.settingsStatus, "error", `Could not save settings: ${error.message}`);
    return;
  }

  showStatus(els.settingsStatus, "success", "Shop settings updated on storefront!");
  await loadAdminData();
}

async function init() {
  renderSizePicker();

  const auth = await requireOwnerAuth({
    onSignOut: () => {
      els.adminMain.hidden = true;
    },
  });

  if (auth.status === "unconfigured") {
    els.adminUserEmail.textContent = "Supabase not configured";
    els.authGateBox.innerHTML = `
      <h2>Supabase Setup Required</h2>
      <p style="color:var(--text-muted);">
        Add your Supabase Project URL and Publishable Key in <code>js/config.js</code>, run <code>supabase/schema.sql</code> in the Supabase SQL Editor, and sign in on <a href="/login.html" style="color:var(--accent);text-decoration:underline;">login.html</a>.
      </p>
    `;
    return;
  }

  if (auth.status === "unauthenticated") {
    return; // redirected by requireOwnerAuth
  }

  if (auth.status === "forbidden") {
    els.adminUserEmail.textContent = auth.user.email || "Unauthorized user";
    els.logoutBtn.hidden = false;
    els.logoutBtn.addEventListener("click", async () => {
      await signOutOwner();
      window.location.replace("/login.html");
    });
    els.authGateBox.innerHTML = `
      <h2>Owner Access Required</h2>
      <p style="color:var(--text-muted);">
        You are signed in as <strong>${escapeHtml(auth.user.email)}</strong>, but this account is not registered as a shop owner in <code>public.shop_admins</code>.
      </p>
      <p style="color:var(--text-muted);font-size:0.88rem;">
        Run this in your Supabase SQL Editor to grant owner access to this account:
      </p>
      <pre style="background:var(--bg);padding:12px;border-radius:10px;overflow-x:auto;border:1px solid var(--border);font-size:0.84rem;">insert into public.shop_admins (user_id, email)
values ('${escapeHtml(auth.user.id)}', '${escapeHtml(auth.user.email)}')
on conflict (user_id) do nothing;</pre>
    `;
    return;
  }

  // Authorized owner
  state.supabase = auth.supabase;
  state.user = auth.user;
  els.adminUserEmail.textContent = `Signed in as ${auth.user.email}`;
  els.logoutBtn.hidden = false;
  els.authGateBox.hidden = true;
  els.adminMain.hidden = false;

  els.logoutBtn.addEventListener("click", async () => {
    await signOutOwner();
    window.location.replace("/login.html");
  });

  els.cancelEditBtn.addEventListener("click", resetJerseyForm);
  els.jerseyForm.addEventListener("submit", handleSaveJersey);
  els.adminFilterCategory.addEventListener("change", (e) => {
    state.filterCategory = e.target.value;
    renderInventory();
  });
  els.inventoryList.addEventListener("click", handleInventoryAction);
  els.inquiriesList.addEventListener("change", handleInquiryStatusChange);
  els.settingsForm.addEventListener("submit", handleSaveSettings);

  await loadAdminData();
}

init();
