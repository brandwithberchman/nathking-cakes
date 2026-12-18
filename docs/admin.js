const store = window.NathkingStore;
const pageNames = {
  overview: "Overview",
  orders: "Orders",
  products: "Products",
  categories: "Categories",
  "photos-reviews": "Photos & reviews",
  storefront: "Storefront",
  settings: "Settings"
};
const orderStatuses = ["pending", "preparing", "delivered", "cancelled"];
const cakeApprovalStatuses = ["pending", "approved", "declined"];
const formatPrice = amount => amount === null || amount === undefined
  ? "—"
  : `₦${new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 }).format(Number(amount) || 0)}`;
let adminData = { categories: [], products: [], orders: [], settings: {}, summary: {}, gallery: [], reviews: [] };
let activePanel = "overview";
let activeOrderStatus = "all";
let orderPage = 1;
const orderPageSize = 7;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function showError(message) {
  const error = document.querySelector("[data-admin-error]");
  error.textContent = message;
  error.hidden = !message;
}

function showToast(message) {
  const toast = document.querySelector("[data-admin-toast]");
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("is-visible"), 2800);
}

function showSetup(message) {
  document.querySelector("[data-admin-gate]").hidden = false;
  document.querySelector("[data-admin-shell]").hidden = true;
  document.querySelector("[data-admin-login]").hidden = false;
  document.querySelector("[data-admin-setup]").hidden = false;
  document.querySelector("[data-setup-message]").textContent = message;
}

function showLogin() {
  document.querySelector("[data-admin-gate]").hidden = false;
  document.querySelector("[data-admin-shell]").hidden = true;
  document.querySelector("[data-admin-setup]").hidden = true;
  document.querySelector("[data-admin-login]").hidden = false;
}

function showWorkspace(user) {
  document.querySelector("[data-admin-gate]").hidden = true;
  document.querySelector("[data-admin-shell]").hidden = false;
  document.querySelector("[data-admin-email]").textContent = user.email || "Store owner";
}

function setPage(name) {
  activePanel = pageNames[name] ? name : "overview";
  document.querySelectorAll("[data-admin-page]").forEach(button => {
    const active = button.dataset.adminPage === activePanel;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });
  document.querySelectorAll("[data-panel]").forEach(panel => {
    panel.hidden = panel.dataset.panel !== activePanel;
  });
  document.querySelector("[data-breadcrumb]").textContent = pageNames[activePanel];
  showError("");
}

function renderSummary() {
  const summary = adminData.summary || {};
  const revenue = Number(summary.total_revenue) || 0;
  const average = Number(summary.average_order) || 0;
  document.querySelector("[data-summary-cards]").innerHTML = `
    <article class="stat-card"><span>Total revenue</span><strong>${formatPrice(revenue)}</strong><small>Orders marked delivered</small></article>
    <article class="stat-card"><span>Orders</span><strong>${Number(summary.order_count) || 0}</strong><small>${Number(summary.pending_count) || 0} awaiting fulfillment</small></article>
    <article class="stat-card"><span>Products</span><strong>${Number(summary.product_count) || 0}</strong><small>Published in your menu</small></article>
    <article class="stat-card"><span>Average order</span><strong>${formatPrice(average)}</strong><small>Delivered orders</small></article>`;
  const revenueRows = Array.isArray(summary.weekly_revenue) ? summary.weekly_revenue : [];
  const maxRevenue = Math.max(1, ...revenueRows.map(day => Number(day.revenue) || 0));
  const today = new Date().toISOString().slice(0, 10);
  document.querySelector("[data-revenue-chart]").innerHTML = revenueRows.map(day => {
    const value = Number(day.revenue) || 0;
    const date = new Date(`${day.day}T12:00:00`);
    const label = Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en", { weekday: "short" });
    const height = Math.max(6, Math.round(value / maxRevenue * 130));
    return `<div class="revenue-day ${day.day === today ? "is-today" : ""}" title="${formatPrice(value)}"><div class="revenue-bar" style="height:${height}px"></div><span>${escapeHtml(label)}</span></div>`;
  }).join("");
  const favorites = Array.isArray(summary.favorites) ? summary.favorites : [];
  document.querySelector("[data-favorites]").innerHTML = favorites.length
    ? favorites.map((item, index) => `<div class="favorite-row"><b>${String(index + 1).padStart(2, "0")}</b><span>${escapeHtml(item.name)}</span><span>${Number(item.orders) || 0} orders</span></div>`).join("")
    : '<p class="table-empty">Your customer favorites will show here as orders come in.</p>';
  if (revenueRows.length) {
    const first = new Date(`${revenueRows[0].day}T12:00:00`);
    const last = new Date(`${revenueRows[revenueRows.length - 1].day}T12:00:00`);
    document.querySelector("[data-week-dates]").textContent = `${first.toLocaleDateString("en", { day: "2-digit", month: "short" })} – ${last.toLocaleDateString("en", { day: "2-digit", month: "short", year: "numeric" })}`;
  }
  document.querySelector("[data-recent-orders]").innerHTML = adminData.orders.slice(0, 3).map(order => orderRow(order, false)).join("")
    || '<tr><td colspan="6">No orders yet.</td></tr>';
}

function orderItemsSummary(order) {
  if (order.order_type === "custom_cake") return "Custom celebration cake";
  if (order.order_type === "contact") return "Contact enquiry";
  const items = Array.isArray(order.items) ? order.items : [];
  return items.map(item => `${Number(item.quantity) || 1} × ${item.name || "Treat"}`).join(", ") || "Order";
}

function orderRow(order, editable = true) {
  const customer = order.customer || {};
  const created = new Date(order.created_at);
  const date = Number.isNaN(created.getTime()) ? "Date unavailable" : created.toLocaleDateString("en-NG", { day: "2-digit", month: "short", year: "numeric" });
  const status = orderStatuses.includes(order.status) ? order.status : "pending";
  const isCakeEnquiry = order.order_type === "custom_cake";
  const approval = cakeApprovalStatuses.includes(order.approval_status) ? order.approval_status : "pending";
  const statusControl = isCakeEnquiry
    ? editable
      ? `<select class="status-select approval-select" data-cake-approval="${escapeHtml(order.id)}" aria-label="Approval for cake enquiry ${escapeHtml(order.order_number)}">${cakeApprovalStatuses.map(item => `<option value="${item}" ${item === approval ? "selected" : ""}>${item[0].toUpperCase()}${item.slice(1)}</option>`).join("")}</select>`
      : `<span class="status-pill ${approval}">${approval[0].toUpperCase()}${approval.slice(1)}</span>`
    : editable
      ? `<select class="status-select" data-order-status="${escapeHtml(order.id)}" aria-label="Status for ${escapeHtml(order.order_number)}">${orderStatuses.map(item => `<option value="${item}" ${item === status ? "selected" : ""}>${item[0].toUpperCase()}${item.slice(1)}</option>`).join("")}</select>`
      : `<span class="status-pill ${status}">${status[0].toUpperCase()}${status.slice(1)}</span>`;
  return `<tr>
    <td>${escapeHtml(order.order_number)}</td>
    <td>${escapeHtml(customer.name || "Name unavailable")}</td>
    <td title="${escapeHtml(order.details || orderItemsSummary(order))}">${escapeHtml(orderItemsSummary(order))}</td>
    <td>${formatPrice(order.total)}</td>
    <td>${statusControl}</td>
    <td>${escapeHtml(date)}</td>
  </tr>`;
}

function filterOrders() {
  const query = document.querySelector("[data-order-search]").value.trim().toLowerCase();
  const range = document.querySelector("[data-order-range]").value;
  const since = range === "all" ? 0 : Date.now() - Number(range) * 86400000;
  return adminData.orders.filter(order => {
    const customer = order.customer || {};
    const matchesStatus = activeOrderStatus === "all" || order.status === activeOrderStatus;
    const matchesText = `${order.order_number} ${customer.name || ""} ${customer.phone || ""}`.toLowerCase().includes(query);
    const matchesDate = new Date(order.created_at).getTime() >= since;
    return matchesStatus && matchesText && matchesDate;
  });
}

function renderOrders() {
  const counts = orderStatuses.reduce((result, status) => {
    result[status] = adminData.orders.filter(order => order.status === status).length;
    return result;
  }, {});
  const total = Number(adminData.summary?.order_count) || adminData.orders.length;
  document.querySelector("[data-order-stats]").innerHTML = `
    <article class="stat-card"><span>All orders</span><strong>${total}</strong></article>
    <article class="stat-card"><span>Pending</span><strong>${counts.pending || 0}</strong></article>
    <article class="stat-card"><span>Preparing</span><strong>${counts.preparing || 0}</strong></article>
    <article class="stat-card"><span>Delivered</span><strong>${counts.delivered || 0}</strong></article>`;
  document.querySelectorAll("[data-status-filter]").forEach(button => {
    button.classList.toggle("is-active", button.dataset.statusFilter === activeOrderStatus);
  });
  const filtered = filterOrders();
  const pages = Math.max(1, Math.ceil(filtered.length / orderPageSize));
  orderPage = Math.min(orderPage, pages);
  const start = (orderPage - 1) * orderPageSize;
  const visible = filtered.slice(start, start + orderPageSize);
  document.querySelector("[data-orders-table]").innerHTML = visible.map(orderRow).join("");
  document.querySelector("[data-orders-empty]").hidden = filtered.length > 0;
  document.querySelector("[data-order-count]").textContent = filtered.length
    ? `Showing ${start + 1}–${Math.min(start + orderPageSize, filtered.length)} of ${filtered.length} orders`
    : "0 orders";
  const pagination = document.querySelector("[data-order-pagination]");
  pagination.innerHTML = `<span>Showing ${filtered.length ? start + 1 : 0}–${Math.min(start + orderPageSize, filtered.length)} of ${filtered.length} orders</span><div><button type="button" data-page-step="-1" ${orderPage <= 1 ? "disabled" : ""}>Previous</button><span>${orderPage} / ${pages}</span><button type="button" data-page-step="1" ${orderPage >= pages ? "disabled" : ""}>Next</button></div>`;
}

function renderProducts() {
  const categorySelect = document.querySelector("[data-product-category]");
  const selectedCategory = categorySelect.value || "all";
  categorySelect.innerHTML = `<option value="all">All categories</option>${adminData.categories.map(category => `<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`).join("")}`;
  categorySelect.value = selectedCategory;
  document.querySelectorAll('[data-product-form] select[name="category_id"]').forEach(select => {
    const value = select.value;
    select.innerHTML = adminData.categories.map(category => `<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`).join("");
    if (adminData.categories.some(category => category.id === value)) select.value = value;
  });
  const query = document.querySelector("[data-product-search]").value.trim().toLowerCase();
  const category = categorySelect.value;
  const visible = adminData.products.filter(product => {
    return (category === "all" || product.category_id === category)
      && `${product.name} ${product.category}`.toLowerCase().includes(query);
  });
  document.querySelector("[data-product-count]").textContent = `${visible.length} product${visible.length === 1 ? "" : "s"}`;
  document.querySelector("[data-admin-products]").innerHTML = visible.map(product => `
    <article class="admin-product-card">
      <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}">
      <div class="admin-product-name"><h3>${escapeHtml(product.name)}</h3><span class="product-active">${product.active ? "Active" : "Hidden"}</span></div>
      <p>${escapeHtml(product.category)} · ${escapeHtml(product.badge || "No label")}</p>
      <div class="admin-product-footer"><strong>${product.category === "Custom cakes" ? "From " : ""}${formatPrice(product.price)}</strong><div class="admin-product-actions"><button type="button" data-edit-product="${escapeHtml(product.id)}">Edit</button><button type="button" class="remove-product" data-remove-product="${escapeHtml(product.id)}">Remove</button></div></div>
    </article>`).join("") || '<p class="table-empty">No products match your search.</p>';
}

function categoryImage(categoryId) {
  return adminData.products.find(product => product.category_id === categoryId)?.image || "assets/logo.png";
}

function renderCategories() {
  document.querySelector("[data-category-count]").textContent = `${adminData.categories.length} categories`;
  document.querySelector("[data-admin-categories]").innerHTML = adminData.categories.map(category => {
    const count = adminData.products.filter(product => product.category_id === category.id).length;
    return `<article class="category-admin-row"><img src="${escapeHtml(categoryImage(category.id))}" alt=""><div><strong>${escapeHtml(category.name)}</strong><small>${escapeHtml(category.description)}</small></div><span>${count} product${count === 1 ? "" : "s"}</span><span class="category-visible">${category.active ? "Visible on storefront" : "Hidden"}</span><button type="button" data-edit-category="${escapeHtml(category.id)}">Edit category</button></article>`;
  }).join("") || '<p class="table-empty">Add your first category to organize the menu.</p>';
}

function renderPhotosAndReviews() {
  const gallery = adminData.gallery || [];
  document.querySelector("[data-gallery-count]").textContent = `${gallery.length} photo${gallery.length === 1 ? "" : "s"}`;
  document.querySelector("[data-gallery-admin]").innerHTML = gallery.map(photo => `
    <article class="admin-gallery-card">
      <img src="${escapeHtml(photo.image_url)}" alt="${escapeHtml(photo.alt_text)}">
      <div><strong>${escapeHtml(photo.caption)}</strong><small>${photo.active ? "Visible on website" : "Hidden from website"}</small></div>
      <div class="admin-gallery-actions"><button type="button" data-gallery-active="${escapeHtml(photo.id)}" data-next-active="${!photo.active}">${photo.active ? "Hide" : "Show"}</button><button type="button" data-delete-gallery-photo="${escapeHtml(photo.id)}">Delete</button></div>
    </article>`).join("") || '<p class="table-empty">No gallery photos yet.</p>';

  const reviews = adminData.reviews || [];
  document.querySelector("[data-review-count]").textContent = `${reviews.length} review${reviews.length === 1 ? "" : "s"}`;
  document.querySelector("[data-admin-reviews]").innerHTML = reviews.map(review => `
    <article class="admin-review-card">
      <div class="admin-review-heading"><div><strong>${escapeHtml(review.customer_name)}</strong><small>${review.approved ? "Visible on website" : "Hidden from website"}</small></div>
        <span class="review-stars" aria-label="${Number(review.rating)} out of 5 stars">${"★".repeat(Math.max(0, Math.min(5, Number(review.rating))))}</span>
      </div>
      <p>${escapeHtml(review.body)}</p>
      <div class="admin-review-actions"><button type="button" data-review-approved="${escapeHtml(review.id)}" data-next-approved="${!review.approved}">${review.approved ? "Hide" : "Show"}</button><button type="button" data-delete-review="${escapeHtml(review.id)}">Delete</button></div>
    </article>`).join("") || '<p class="table-empty">No customer reviews yet.</p>';
}

function renderSettings() {
  const settings = adminData.settings;
  document.querySelector("[data-business-name]").value = settings.business_name || "";
  document.querySelector("[data-business-description]").value = settings.description || "";
  document.querySelector("[data-business-email]").value = settings.email || "";
  document.querySelector("[data-business-phone]").value = settings.phone || "";
  document.querySelector("[data-business-logo]").src = settings.logo_url || "assets/logo.png";
  document.querySelector("[data-preview-name]").textContent = settings.business_name || "nathking cakes and snacks";
  document.querySelector("[data-secondary-color]").value = settings.secondary_color || "#37251f";
  document.querySelector("[data-tertiary-color]").value = settings.tertiary_color || "#faf6ef";
  renderStorefrontPreview();
}

function renderStorefrontPreview() {
  const preview = document.querySelector("[data-storefront-preview]");
  preview.style.setProperty("--preview-secondary", document.querySelector("[data-secondary-color]").value);
  preview.style.setProperty("--preview-tertiary", document.querySelector("[data-tertiary-color]").value);
}

function renderAll() {
  renderSummary();
  renderOrders();
  renderProducts();
  renderCategories();
  renderPhotosAndReviews();
  renderSettings();
}

async function reloadData() {
  adminData = await store.getAdminData();
  renderAll();
}

function slugify(value) {
  return value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function setFormError(selector, message) {
  const node = document.querySelector(selector);
  node.textContent = message;
  node.style.color = "#a63d35";
}

function openProductForm(product = null) {
  const form = document.querySelector("[data-product-form]");
  form.reset();
  form.elements.id.value = product?.id || "";
  form.elements.name.value = product?.name || "";
  form.elements.description.value = product?.description || "";
  form.elements.price.value = product?.price || "";
  form.elements.image.value = product?.image || "";
  form.elements.badge.value = product?.badge || "";
  form.elements.featured.checked = product?.featured ?? true;
  form.elements.active.checked = product?.active ?? true;
  document.querySelector("[data-product-dialog-title]").textContent = product ? "Edit product" : "Add product";
  document.querySelector("[data-product-error]").textContent = "";
  renderProducts();
  if (product) form.elements.category_id.value = product.category_id;
  document.querySelector("[data-product-dialog]").showModal();
}

function openCategoryForm(category = null) {
  const form = document.querySelector("[data-category-form]");
  form.reset();
  form.elements.id.value = category?.id || "";
  form.elements.name.value = category?.name || "";
  form.elements.description.value = category?.description || "";
  form.elements.active.checked = category?.active ?? true;
  document.querySelector("[data-category-dialog-title]").textContent = category ? "Edit category" : "Add category";
  document.querySelector("[data-category-error]").textContent = "";
  document.querySelector("[data-category-dialog]").showModal();
}

function bindAdminEvents() {
  document.querySelector("[data-login-form]").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('button[type="submit"]');
    const values = new FormData(form);
    submit.disabled = true;
    document.querySelector("[data-login-error]").textContent = "";
    try {
      const user = await store.signIn(String(values.get("email")).trim(), values.get("password"));
      await reloadData();
      showWorkspace(user);
      setPage("overview");
    } catch (error) {
      console.error("Could not sign in to the bakery admin.", error);
      document.querySelector("[data-login-error]").textContent = error.message || "Sign-in failed. Check your credentials and try again.";
    } finally {
      submit.disabled = false;
    }
  });
  document.querySelector("[data-forgot-password]").addEventListener("click", async event => {
    const email = String(new FormData(document.querySelector("[data-login-form]")).get("email") || "").trim();
    const message = document.querySelector("[data-login-error]");
    message.textContent = "";
    if (!email) {
      message.textContent = "Enter your email address first, then choose Forgot password.";
      document.querySelector('[data-login-form] input[name="email"]').focus();
      return;
    }
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const redirectTo = new URL("admin.html", window.location.href).href;
      await store.sendPasswordReset(email, redirectTo);
      message.textContent = "If an administrator account exists for that email, a password reset link has been sent.";
    } catch (error) {
      console.error("Could not send an admin password reset email.", error);
      message.textContent = error.message || "Could not send a password reset email. Please try again.";
    } finally {
      button.disabled = false;
    }
  });
  document.querySelectorAll("[data-admin-page], [data-go-page]").forEach(button => button.addEventListener("click", () => {
    const name = button.dataset.adminPage || button.dataset.goPage;
    setPage(name);
  }));
  document.querySelector("[data-sign-out]").addEventListener("click", async () => {
    try {
      await store.signOut();
      showLogin();
    } catch (error) {
      console.error("Could not sign out.", error);
      showError("Could not sign out. Please try again.");
    }
  });
  document.querySelector("[data-order-filters]").addEventListener("click", event => {
    const button = event.target.closest("[data-status-filter]");
    if (!button) return;
    activeOrderStatus = button.dataset.statusFilter;
    orderPage = 1;
    renderOrders();
  });
  document.querySelector("[data-order-search]").addEventListener("input", () => { orderPage = 1; renderOrders(); });
  document.querySelector("[data-order-range]").addEventListener("change", () => { orderPage = 1; renderOrders(); });
  document.querySelector("[data-order-pagination]").addEventListener("click", event => {
    const button = event.target.closest("[data-page-step]");
    if (!button || button.disabled) return;
    orderPage += Number(button.dataset.pageStep);
    renderOrders();
  });
  document.querySelector("[data-orders-table]").addEventListener("change", async event => {
    const approvalSelect = event.target.closest("[data-cake-approval]");
    if (approvalSelect) {
      const order = adminData.orders.find(item => item.id === approvalSelect.dataset.cakeApproval);
      if (!order) return;
      const previousApproval = order.approval_status || "pending";
      approvalSelect.disabled = true;
      try {
        await store.updateCakeApproval(order.id, approvalSelect.value);
        order.approval_status = approvalSelect.value;
        await reloadData();
        showToast(`Cake enquiry ${order.order_number} ${approvalSelect.value}.`);
      } catch (error) {
        console.error("Could not update cake enquiry approval.", error);
        approvalSelect.value = previousApproval;
        showError(error.message || "Could not update this cake enquiry.");
      } finally {
        approvalSelect.disabled = false;
      }
      return;
    }
    const select = event.target.closest("[data-order-status]");
    if (!select) return;
    const order = adminData.orders.find(item => item.id === select.dataset.orderStatus);
    if (!order) return;
    const oldStatus = order.status;
    select.disabled = true;
    try {
      await store.updateOrderStatus(order.id, select.value);
      order.status = select.value;
      await reloadData();
      showToast(`Order ${order.order_number} updated.`);
    } catch (error) {
      console.error("Could not update order status.", error);
      select.value = oldStatus;
      showError(error.message || "Could not update this order. Please try again.");
    } finally {
      select.disabled = false;
    }
  });
  document.querySelector("[data-product-search]").addEventListener("input", renderProducts);
  document.querySelector("[data-product-category]").addEventListener("change", renderProducts);
  document.querySelector("[data-add-product]").addEventListener("click", () => openProductForm());
  document.querySelector("[data-admin-products]").addEventListener("click", async event => {
    const edit = event.target.closest("[data-edit-product]");
    if (edit) {
      openProductForm(adminData.products.find(product => product.id === edit.dataset.editProduct));
      return;
    }
    const remove = event.target.closest("[data-remove-product]");
    if (!remove) return;
    const product = adminData.products.find(item => item.id === remove.dataset.removeProduct);
    if (!product || !window.confirm(`Remove ${product.name} from the storefront?`)) return;
    try {
      await store.deleteProduct(product.id);
      await reloadData();
      showToast(`${product.name} removed.`);
    } catch (error) {
      console.error("Could not remove product.", error);
      showError(error.message || "Could not remove this product.");
    }
  });
  document.querySelector("[data-close-product]").addEventListener("click", () => document.querySelector("[data-product-dialog]").close());
  document.querySelector("[data-cancel-product]").addEventListener("click", () => document.querySelector("[data-product-dialog]").close());
  document.querySelector("[data-product-form]").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const imageFile = values.get("image_file");
    const hasImageFile = Boolean(imageFile && imageFile.size);
    const image = String(values.get("image")).trim();
    const validImage = hasImageFile
      ? ["image/jpeg", "image/png", "image/webp"].includes(imageFile.type) && imageFile.size <= 5 * 1024 * 1024
      : ((/^assets\/[A-Za-z0-9._/-]+$/.test(image) && !image.includes("..")) || /^https:\/\/\S+$/i.test(image));
    if (!validImage) {
      setFormError("[data-product-error]", hasImageFile
        ? "Choose a JPEG, PNG or WebP image smaller than 5 MB."
        : "Choose an image from your device, an image inside assets/, or a secure HTTPS image URL.");
      return;
    }
    const price = Number(values.get("price"));
    if (!Number.isSafeInteger(price) || price < 1) {
      setFormError("[data-product-error]", "Enter a whole-number price greater than zero.");
      return;
    }
    const currentProduct = adminData.products.find(item => item.id === values.get("id"));
    const product = {
      ...(values.get("id") ? { id: values.get("id") } : {}),
      name: String(values.get("name")).trim(),
      description: String(values.get("description")).trim(),
      price,
      image: hasImageFile ? "" : image,
      badge: String(values.get("badge")).trim(),
      category_id: values.get("category_id"),
      featured: form.elements.featured.checked,
      active: form.elements.active.checked,
      sort_order: currentProduct?.sort_order ?? adminData.products.length + 1
    };
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    let uploadedImage = null;
    try {
      if (hasImageFile) {
        uploadedImage = await store.uploadProductImage(imageFile);
        product.image = uploadedImage.url;
      }
      try {
        await store.saveProduct(product);
      } catch (error) {
        if (uploadedImage) {
          try {
            await store.removeUploadedAsset(uploadedImage.storagePath);
          } catch (cleanupError) {
            console.error("Could not remove an unlinked product image.", cleanupError);
          }
        }
        throw error;
      }
      await reloadData();
      document.querySelector("[data-product-dialog]").close();
      showToast("Product saved.");
    } catch (error) {
      console.error("Could not save product.", error);
      setFormError("[data-product-error]", error.message || "Could not save this product.");
    } finally {
      submit.disabled = false;
    }
  });
  document.querySelector("[data-add-category]").addEventListener("click", () => openCategoryForm());
  document.querySelector("[data-admin-categories]").addEventListener("click", event => {
    const button = event.target.closest("[data-edit-category]");
    if (button) openCategoryForm(adminData.categories.find(category => category.id === button.dataset.editCategory));
  });
  document.querySelector("[data-close-category]").addEventListener("click", () => document.querySelector("[data-category-dialog]").close());
  document.querySelector("[data-cancel-category]").addEventListener("click", () => document.querySelector("[data-category-dialog]").close());
  document.querySelector("[data-category-form]").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const name = String(values.get("name")).trim();
    const slug = slugify(name);
    if (!slug) {
      setFormError("[data-category-error]", "Enter a category name.");
      return;
    }
    const category = {
      ...(values.get("id") ? { id: values.get("id") } : {}),
      name,
      description: String(values.get("description")).trim(),
      slug,
      active: form.elements.active.checked,
      sort_order: values.get("id")
        ? adminData.categories.findIndex(item => item.id === values.get("id")) + 1
        : adminData.categories.length + 1
    };
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      await store.saveCategory(category);
      await reloadData();
      document.querySelector("[data-category-dialog]").close();
      showToast("Category saved.");
    } catch (error) {
      console.error("Could not save category.", error);
      setFormError("[data-category-error]", error.message || "Could not save this category.");
    } finally {
      submit.disabled = false;
    }
  });
  document.querySelector("[data-gallery-form]").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const file = values.get("photo");
    const errorNode = document.querySelector("[data-gallery-error]");
    errorNode.textContent = "";
    if (!file || !file.size) {
      setFormError("[data-gallery-error]", "Choose a photo to upload.");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setFormError("[data-gallery-error]", "Choose a JPEG, PNG or WebP photo smaller than 5 MB.");
      return;
    }
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      await store.createGalleryPhoto(
        file,
        String(values.get("caption")).trim(),
        String(values.get("alt_text")).trim()
      );
      await reloadData();
      form.reset();
      showToast("Photo added to the storefront gallery.");
    } catch (error) {
      console.error("Could not add a gallery photo.", error);
      setFormError("[data-gallery-error]", error.message || "Could not add this photo.");
    } finally {
      submit.disabled = false;
    }
  });
  document.querySelector("[data-gallery-admin]").addEventListener("click", async event => {
    const deleteButton = event.target.closest("[data-delete-gallery-photo]");
    if (deleteButton) {
      const photo = adminData.gallery.find(item => item.id === deleteButton.dataset.deleteGalleryPhoto);
      if (!photo || !window.confirm(`Permanently delete "${photo.caption}" from the gallery?`)) return;
      deleteButton.disabled = true;
      try {
        const cleanupError = await store.deleteGalleryPhoto(photo);
        await reloadData();
        if (cleanupError) {
          showError(`Photo removed from the gallery, but its uploaded image could not be deleted: ${cleanupError}`);
        } else {
          showToast("Photo permanently deleted.");
        }
      } catch (error) {
        console.error("Could not delete gallery photo.", error);
        showError(error.message || "Could not delete this photo.");
        deleteButton.disabled = false;
      }
      return;
    }
    const button = event.target.closest("[data-gallery-active]");
    if (!button) return;
    button.disabled = true;
    try {
      await store.setGalleryPhotoActive(button.dataset.galleryActive, button.dataset.nextActive === "true");
      await reloadData();
      showToast(button.dataset.nextActive === "true" ? "Photo shown on the website." : "Photo hidden from the website.");
    } catch (error) {
      console.error("Could not update gallery photo visibility.", error);
      showError(error.message || "Could not update this photo.");
      button.disabled = false;
    }
  });
  document.querySelector("[data-review-form]").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    document.querySelector("[data-review-error]").textContent = "";
    try {
      await store.createReview({
        customer_name: String(values.get("customer_name")).trim(),
        body: String(values.get("body")).trim(),
        rating: Number(values.get("rating")),
        approved: form.elements.approved.checked
      });
      await reloadData();
      form.reset();
      form.elements.approved.checked = true;
      showToast("Customer review added.");
    } catch (error) {
      console.error("Could not add a customer review.", error);
      setFormError("[data-review-error]", error.message || "Could not add this review.");
    } finally {
      submit.disabled = false;
    }
  });
  document.querySelector("[data-admin-reviews]").addEventListener("click", async event => {
    const visibilityButton = event.target.closest("[data-review-approved]");
    const deleteButton = event.target.closest("[data-delete-review]");
    if (visibilityButton) {
      visibilityButton.disabled = true;
      try {
        await store.setReviewApproved(visibilityButton.dataset.reviewApproved, visibilityButton.dataset.nextApproved === "true");
        await reloadData();
        showToast(visibilityButton.dataset.nextApproved === "true" ? "Review shown on the website." : "Review hidden from the website.");
      } catch (error) {
        console.error("Could not update customer review visibility.", error);
        showError(error.message || "Could not update this review.");
        visibilityButton.disabled = false;
      }
      return;
    }
    if (!deleteButton || !window.confirm("Delete this customer review permanently?")) return;
    deleteButton.disabled = true;
    try {
      await store.deleteReview(deleteButton.dataset.deleteReview);
      await reloadData();
      showToast("Customer review deleted.");
    } catch (error) {
      console.error("Could not delete customer review.", error);
      showError(error.message || "Could not delete this review.");
      deleteButton.disabled = false;
    }
  });
  document.querySelectorAll("[data-secondary-color], [data-tertiary-color]").forEach(input => input.addEventListener("input", renderStorefrontPreview));
  document.querySelector("[data-reset-colors]").addEventListener("click", () => {
    document.querySelector("[data-secondary-color]").value = "#37251f";
    document.querySelector("[data-tertiary-color]").value = "#faf6ef";
    renderStorefrontPreview();
  });
  document.querySelector("[data-save-storefront]").addEventListener("click", async () => {
    try {
      await store.saveSettings({
        secondary_color: document.querySelector("[data-secondary-color]").value,
        tertiary_color: document.querySelector("[data-tertiary-color]").value
      });
      adminData.settings.secondary_color = document.querySelector("[data-secondary-color]").value;
      adminData.settings.tertiary_color = document.querySelector("[data-tertiary-color]").value;
      showToast("Storefront colors saved.");
    } catch (error) {
      console.error("Could not save storefront colors.", error);
      showError(error.message || "Could not save storefront colors.");
    }
  });
  document.querySelector("[data-logo-upload]").addEventListener("change", event => {
    const file = event.target.files[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 3 * 1024 * 1024) {
      event.target.value = "";
      showError("Choose a PNG, JPEG or WebP logo smaller than 3 MB.");
      return;
    }
    document.querySelector("[data-business-logo]").src = URL.createObjectURL(file);
    showError("");
  });
  document.querySelector("[data-save-settings]").addEventListener("click", async () => {
    const logoInput = document.querySelector("[data-logo-upload]");
    const settings = {
      business_name: document.querySelector("[data-business-name]").value.trim(),
      description: document.querySelector("[data-business-description]").value.trim(),
      email: document.querySelector("[data-business-email]").value.trim(),
      phone: document.querySelector("[data-business-phone]").value.trim()
    };
    if (!settings.business_name) {
      showError("Business name cannot be empty.");
      return;
    }
    const button = document.querySelector("[data-save-settings]");
    button.disabled = true;
    try {
      if (logoInput.files[0]) settings.logo_url = await store.uploadLogo(logoInput.files[0]);
      else settings.logo_url = adminData.settings.logo_url || "assets/logo.png";
      await store.saveSettings(settings);
      adminData.settings = { ...adminData.settings, ...settings };
      logoInput.value = "";
      renderSettings();
      showToast("Business settings saved.");
    } catch (error) {
      console.error("Could not save business settings.", error);
      showError(error.message || "Could not save business settings.");
    } finally {
      button.disabled = false;
    }
  });
  document.querySelector("[data-change-password]").addEventListener("click", () => {
    document.querySelector("[data-password-form]").reset();
    document.querySelector("[data-password-title]").textContent = "Change password";
    document.querySelector("[data-password-error]").textContent = "";
    document.querySelector("[data-password-dialog]").showModal();
  });
  document.querySelectorAll("[data-close-password]").forEach(button => button.addEventListener("click", async () => {
    if (passwordRecovery) {
      try {
        await store.signOut();
        passwordRecovery = false;
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        document.querySelector("[data-password-dialog]").close();
        showLogin();
      } catch (error) {
        console.error("Could not cancel password recovery.", error);
        setFormError("[data-password-error]", error.message || "Could not cancel password recovery.");
      }
      return;
    }
    document.querySelector("[data-password-dialog]").close();
  }));
  document.querySelector("[data-password-dialog]").addEventListener("cancel", event => {
    if (!passwordRecovery) return;
    event.preventDefault();
    document.querySelector("[data-close-password]").click();
  });
  document.querySelector("[data-password-form]").addEventListener("submit", async event => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const password = String(values.get("password"));
    if (password !== values.get("confirm")) {
      setFormError("[data-password-error]", "The passwords do not match.");
      return;
    }
    try {
      await store.changePassword(password);
      if (passwordRecovery) {
        const user = await store.requireAdmin();
        await reloadData();
        showWorkspace(user);
        setPage("overview");
        passwordRecovery = false;
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
      document.querySelector("[data-password-dialog]").close();
      showToast("Password updated.");
    } catch (error) {
      console.error("Could not change password.", error);
      setFormError("[data-password-error]", error.message || "Could not update your password.");
    }
  });
  document.querySelector("[data-manage-sessions]").addEventListener("click", async () => {
    if (!window.confirm("Sign out all other active sessions for this account? This session will stay signed in.")) return;
    try {
      await store.signOut("others");
      showToast("Other sessions have been signed out.");
    } catch (error) {
      console.error("Could not close other sessions.", error);
      showError(error.message || "Could not manage other sessions.");
    }
  });
}

let passwordRecovery = false;

async function startAdmin() {
  bindAdminEvents();
  passwordRecovery = new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";
  if (store.configurationError) {
    showSetup(store.configurationError);
    return;
  }
  if (!store.isConfigured()) {
    showSetup("Supabase isn't configured yet. Add your project URL and publishable anon key to enable secure admin access.");
    return;
  }
  try {
    const user = await store.requireAdmin();
    if (passwordRecovery) {
      document.querySelector("[data-admin-gate]").hidden = false;
      document.querySelector("[data-admin-shell]").hidden = true;
      document.querySelector("[data-admin-setup]").hidden = true;
      document.querySelector("[data-admin-login]").hidden = true;
      document.querySelector("[data-password-title]").textContent = "Reset your password";
      document.querySelector("[data-password-error]").textContent = "";
      document.querySelector("[data-password-dialog]").showModal();
      return;
    }
    if (!user) {
      showLogin();
      return;
    }
    await reloadData();
    showWorkspace(user);
    setPage("overview");
  } catch (error) {
    console.error("Could not open the admin workspace.", error);
    showLogin();
    document.querySelector("[data-login-error]").textContent = error.message || "Could not load bakery data.";
  }
}

startAdmin();
