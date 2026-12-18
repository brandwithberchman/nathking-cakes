const store = window.NathkingStore;
const page = document.body.dataset.page;
const currency = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });
const formatPrice = amount => `₦${currency.format(Number(amount) || 0)}`;
let catalog = { products: [], categories: [], settings: {}, reviews: [], gallery: [] };
let cart = restoreCart();
let activeCategory = "all";
let searchTerm = "";
let toastTimer;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function restoreCart() {
  try {
    const saved = JSON.parse(localStorage.getItem("nathking-cart") || "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter(item => typeof item.id === "string" && Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 50);
  } catch (error) {
    console.warn("Could not restore the shopping bag.", error);
    return [];
  }
}

function saveCart() {
  try {
    localStorage.setItem("nathking-cart", JSON.stringify(cart));
  } catch (error) {
    console.error("Could not save the shopping bag.", error);
    showToast("Your bag could not be saved in this browser.");
  }
}

function showToast(message) {
  const toast = document.querySelector("[data-toast]");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 3200);
}

function cakeWhatsAppUrl(phone, message) {
  const number = String(phone || "").replace(/\D/g, "");
  if (!/^[1-9]\d{7,14}$/.test(number)) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

function productById(id) {
  return catalog.products.find(product => product.id === id);
}

function productLink(product) {
  return product.category === "Custom cakes"
    ? `<button class="product-link" type="button" data-open-cake>Request a cake <span>↗</span></button>`
    : `<button class="product-link" type="button" data-open-product="${escapeHtml(product.id)}">View options <span>↗</span></button>`;
}

function productCard(product) {
  const customCake = product.category === "Custom cakes";
  const price = customCake ? `From ${formatPrice(product.price)}` : formatPrice(product.price);
  return `<article class="product-card">
    <div class="product-image">
      <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" loading="lazy">
      ${product.badge ? `<span class="product-badge">${escapeHtml(product.badge)}</span>` : ""}
      ${customCake ? "" : `<button class="quick-add" type="button" data-quick-add="${escapeHtml(product.id)}" aria-label="Add ${escapeHtml(product.name)} to your bag">+</button>`}
    </div>
    <div class="product-info">
      <div class="product-title-row"><h3>${escapeHtml(product.name)}</h3><span class="product-price">${price}</span></div>
      <p>${escapeHtml(product.description)}</p>
      ${productLink(product)}
    </div>
  </article>`;
}

function updateBagCounts() {
  const count = cart.reduce((total, item) => total + item.quantity, 0);
  document.querySelectorAll(".bag-count").forEach(element => { element.textContent = count; });
}

function renderCart() {
  if (catalog.products.length) cart = cart.filter(item => productById(item.id));
  updateBagCounts();
  const lines = document.querySelector("[data-cart-lines]");
  const empty = document.querySelector("[data-cart-empty]");
  const totalNode = document.querySelector("[data-cart-total]");
  const checkout = document.querySelector("[data-open-checkout]");
  if (!lines || !empty || !totalNode || !checkout) return;
  const total = cart.reduce((sum, item) => sum + productById(item.id).price * item.quantity, 0);
  lines.innerHTML = cart.map(item => {
    const product = productById(item.id);
    return `<article class="cart-row">
      <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}">
      <div><h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.category)}</p><div class="quantity-control">
        <button type="button" data-cart-change="-1" data-id="${escapeHtml(item.id)}" aria-label="Remove one ${escapeHtml(product.name)}">−</button>
        <span>${item.quantity}</span>
        <button type="button" data-cart-change="1" data-id="${escapeHtml(item.id)}" aria-label="Add one ${escapeHtml(product.name)}">+</button>
      </div></div><strong class="cart-row-price">${formatPrice(product.price * item.quantity)}</strong>
    </article>`;
  }).join("");
  empty.hidden = cart.length > 0;
  lines.hidden = cart.length === 0;
  totalNode.textContent = formatPrice(total);
  totalNode.parentElement.hidden = cart.length === 0;
  checkout.disabled = cart.length === 0;
  saveCart();
}

function addToCart(id, quantity = 1) {
  const product = productById(id);
  if (!product || !product.active) {
    showToast("That treat is not available right now.");
    return;
  }
  if (product.category === "Custom cakes") {
    document.querySelector("[data-cake-dialog]")?.showModal();
    return;
  }
  const existing = cart.find(item => item.id === id);
  if (existing) existing.quantity = Math.min(50, existing.quantity + quantity);
  else cart.push({ id, quantity });
  renderCart();
  showToast(`${product.name} added to your bag.`);
}

function ensureProductDialog() {
  let dialog = document.querySelector("[data-product-dialog]");
  if (dialog) return dialog;
  dialog = document.createElement("dialog");
  dialog.className = "form-dialog product-dialog";
  dialog.dataset.productDialog = "";
  dialog.innerHTML = '<div class="dialog-heading"><div data-product-detail></div><button class="icon-close" type="button" data-close-product aria-label="Close product details">×</button></div><div class="product-detail-content" data-product-detail-content></div>';
  document.body.append(dialog);
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.querySelector("[data-close-product]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    const add = event.target.closest("[data-detail-add]");
    if (add) {
      addToCart(add.dataset.detailAdd);
      dialog.close();
    }
  });
  return dialog;
}

function openProduct(id) {
  const product = productById(id);
  if (!product) return;
  const dialog = ensureProductDialog();
  dialog.querySelector("[data-product-detail]").innerHTML = `<p class="eyebrow">${escapeHtml(product.badge || product.category)}</p><h2>${escapeHtml(product.name)}</h2>`;
  dialog.querySelector("[data-product-detail-content]").innerHTML = `
    <img class="detail-image" src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}">
    <p>${escapeHtml(product.description)}</p>
    <strong class="detail-price">${product.category === "Custom cakes" ? "From " : ""}${formatPrice(product.price)}</strong>
    ${product.category === "Custom cakes"
      ? '<button class="button button-primary" type="button" data-open-cake>Enquire about a custom cake <span>↗</span></button>'
      : `<button class="button button-primary" type="button" data-detail-add="${escapeHtml(product.id)}">Add to bag <span>↗</span></button>`}`;
  const cakeButton = dialog.querySelector("[data-open-cake]");
  if (cakeButton) cakeButton.addEventListener("click", () => {
    dialog.close();
    document.querySelector("[data-cake-dialog]")?.showModal();
  });
  dialog.showModal();
}

function categoryMatches(product, slug) {
  if (slug === "all" || !slug) return true;
  if (slug === "sweet-treats") return catalog.categories.some(category => category.id === product.category_id && category.description.toLowerCase() === "sweet treats");
  if (slug === "crunchy-snacks") return catalog.categories.some(category => category.id === product.category_id && category.description.toLowerCase() === "crunchy snacks");
  const category = catalog.categories.find(item => item.id === product.category_id);
  return category?.slug === slug;
}

function renderCategoryList() {
  const container = document.querySelector("[data-category-list]");
  if (!container) return;
  const items = [{ slug: "all", name: "All treats" }, ...catalog.categories.map(category => ({ slug: category.slug, name: category.name }))];
  container.innerHTML = items.map(item => {
    const count = item.slug === "all"
      ? catalog.products.length
      : catalog.products.filter(product => categoryMatches(product, item.slug)).length;
    const active = activeCategory === item.slug;
    return `<button type="button" class="${active ? "is-active" : ""}" data-category="${escapeHtml(item.slug)}" aria-pressed="${active}">${escapeHtml(item.name)}<span>${String(count).padStart(2, "0")}</span></button>`;
  }).join("");
}

function renderShop() {
  const grid = document.querySelector("[data-shop-products]");
  if (!grid) return;
  const query = document.querySelector("[data-menu-search]")?.value.trim().toLowerCase() || searchTerm;
  const sort = document.querySelector("[data-sort-products]")?.value || "featured";
  let visible = catalog.products.filter(product => {
    const categoryMatch = categoryMatches(product, activeCategory);
    const searchMatch = `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(query);
    return categoryMatch && searchMatch;
  });
  if (sort === "low") visible = visible.sort((a, b) => a.price - b.price);
  if (sort === "high") visible = visible.sort((a, b) => b.price - a.price);
  if (sort === "name") visible = visible.sort((a, b) => a.name.localeCompare(b.name));
  grid.innerHTML = visible.map(productCard).join("");
  document.querySelector("[data-empty-products]").hidden = visible.length > 0;
  document.querySelector("[data-result-count]").textContent = `${String(visible.length).padStart(2, "0")} ${visible.length === 1 ? "collection" : "collections"}`;
  const activeCategoryRecord = catalog.categories.find(category => category.slug === activeCategory);
  document.querySelector("[data-result-heading]").textContent = activeCategoryRecord?.name || (activeCategory === "sweet-treats" ? "Sweet treats" : activeCategory === "crunchy-snacks" ? "Crunchy snacks" : "All treats");
  renderCategoryList();
}

function renderReviews() {
  const containers = document.querySelectorAll("[data-customer-reviews]");
  if (!containers.length || !catalog.reviews.length) return;
  containers.forEach(container => {
    const heading = container.querySelector("h2, h3")?.outerHTML || "<h3>Customer reviews</h3>";
    container.innerHTML = `${heading}${catalog.reviews.map(review => `
      <article class="customer-review">
        <p class="review-stars" aria-label="${Number(review.rating)} out of 5 stars">${"★".repeat(Math.max(0, Math.min(5, Number(review.rating))))}</p>
        <blockquote>${escapeHtml(review.body)}</blockquote>
        <p class="review-author">${escapeHtml(review.customer_name)}</p>
      </article>`).join("")}`;
  });
}

function renderGallery() {
  document.querySelectorAll("[data-gallery-photos]").forEach(container => {
    const limit = Number(container.dataset.galleryLimit) || catalog.gallery.length;
    container.innerHTML = catalog.gallery.slice(0, limit).map(photo => `
      <figure>
        <img src="${escapeHtml(photo.image_url)}" alt="${escapeHtml(photo.alt_text)}" loading="lazy">
        <figcaption>${escapeHtml(photo.caption)}</figcaption>
      </figure>`).join("");
  });
}

function setSettings(settings) {
  document.documentElement.style.setProperty("--teal", settings.primary_color || "#087b87");
  document.documentElement.style.setProperty("--teal-dark", settings.primary_color || "#056d78");
  document.documentElement.style.setProperty("--brown", settings.secondary_color || "#37251f");
  document.documentElement.style.setProperty("--ink", settings.secondary_color || "#3c2b25");
  document.documentElement.style.setProperty("--cream", settings.tertiary_color || "#faf6ef");
  document.title = document.title.replace("nathking cakes and snacks", settings.business_name || "nathking cakes and snacks");
  document.querySelectorAll(".brand span").forEach(element => { element.textContent = settings.business_name || "nathking cakes and snacks"; });
  const logoUrl = settings.logo_url || "assets/logo.png";
  document.querySelectorAll(".brand img").forEach(element => {
    const isFooterLogo = element.closest(".footer-brand");
    element.src = isFooterLogo && logoUrl === "assets/logo.png" ? "assets/logo-footer.png" : logoUrl;
  });
}

function openCart() {
  const dialog = document.querySelector("[data-cart-dialog]");
  renderCart();
  dialog?.showModal();
}

function setFormMessage(element, message, isError = false) {
  if (!element) return;
  element.textContent = message;
  element.style.color = isError ? "#a63d35" : "";
}

function bindSiteEvents() {
  document.querySelectorAll(".bag-toggle, .mobile-bag").forEach(button => button.addEventListener("click", event => {
    event.preventDefault();
    openCart();
  }));
  document.querySelectorAll("[data-close-cart]").forEach(button => button.addEventListener("click", () => document.querySelector("[data-cart-dialog]")?.close()));
  document.querySelectorAll("[data-open-checkout]").forEach(button => button.addEventListener("click", () => {
    if (!cart.length) return;
    document.querySelector("[data-cart-dialog]")?.close();
    document.querySelector("[data-checkout-dialog]")?.showModal();
  }));
  document.querySelectorAll("[data-close-checkout]").forEach(button => button.addEventListener("click", () => document.querySelector("[data-checkout-dialog]")?.close()));
  document.querySelectorAll("[data-open-cake]").forEach(button => button.addEventListener("click", () => document.querySelector("[data-cake-dialog]")?.showModal()));
  document.querySelectorAll("[data-close-cake]").forEach(button => button.addEventListener("click", () => document.querySelector("[data-cake-dialog]")?.close()));
  document.querySelectorAll("[data-cart-lines]").forEach(container => container.addEventListener("click", event => {
    const button = event.target.closest("[data-cart-change]");
    if (!button) return;
    const item = cart.find(entry => entry.id === button.dataset.id);
    if (!item) return;
    item.quantity += Number(button.dataset.cartChange);
    if (item.quantity <= 0) cart = cart.filter(entry => entry !== item);
    renderCart();
  }));
  document.querySelectorAll("[data-home-products], [data-shop-products]").forEach(grid => grid.addEventListener("click", event => {
    const quickAdd = event.target.closest("[data-quick-add]");
    if (quickAdd) {
      addToCart(quickAdd.dataset.quickAdd);
      return;
    }
    const detail = event.target.closest("[data-open-product]");
    if (detail) openProduct(detail.dataset.openProduct);
    if (event.target.closest("[data-open-cake]")) document.querySelector("[data-cake-dialog]")?.showModal();
  }));
  document.querySelectorAll("[data-category-list]").forEach(list => list.addEventListener("click", event => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    activeCategory = button.dataset.category;
    const url = new URL(window.location.href);
    if (activeCategory === "all") url.searchParams.delete("category");
    else url.searchParams.set("category", activeCategory);
    history.replaceState(null, "", url);
    renderShop();
  }));
  document.querySelectorAll("[data-menu-search]").forEach(input => input.addEventListener("input", renderShop));
  document.querySelectorAll("[data-sort-products]").forEach(select => select.addEventListener("change", renderShop));
  document.querySelectorAll(".search-toggle").forEach(button => button.addEventListener("click", () => {
    const form = document.querySelector(".search-bar");
    if (!form) {
      window.location.href = "shop.html";
      return;
    }
    form.hidden = !form.hidden;
    if (!form.hidden) form.querySelector("input").focus();
  }));
  document.querySelectorAll(".search-close").forEach(button => button.addEventListener("click", () => {
    const form = button.closest(".search-bar");
    form.hidden = true;
    form.querySelector("input").value = "";
    searchTerm = "";
    renderShop();
  }));
  document.querySelectorAll(".search-bar").forEach(form => form.addEventListener("submit", event => {
    event.preventDefault();
    const query = form.querySelector("input").value.trim();
    if (page === "shop") {
      searchTerm = query;
      document.querySelector("[data-menu-search]").value = query;
      renderShop();
    } else {
      window.location.href = `shop.html?q=${encodeURIComponent(query)}`;
    }
  }));
  document.querySelectorAll("[data-checkout-form]").forEach(form => form.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = form.querySelector('button[type="submit"]');
    const message = form.querySelector("[data-checkout-message]");
    const values = new FormData(form);
    submit.disabled = true;
    setFormMessage(message, "Placing your order…");
    try {
      const result = await store.createOrder(
        { name: values.get("name").trim(), phone: values.get("phone").trim(), address: values.get("address").trim() },
        cart.map(item => ({ id: item.id, quantity: item.quantity }))
      );
      cart = [];
      renderCart();
      form.reset();
      document.querySelector("[data-checkout-dialog]")?.close();
      showToast(`Thank you! Order ${result.order_number} is in the bakery queue.`);
    } catch (error) {
      console.error("Could not place the order.", error);
      setFormMessage(message, error.message || "We couldn't place your order. Please try again.", true);
    } finally {
      submit.disabled = false;
    }
  }));
  document.querySelectorAll("[data-cake-form]").forEach(form => form.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = form.querySelector('button[type="submit"]');
    const message = form.querySelector("[data-cake-message]");
    const values = new FormData(form);
    submit.disabled = true;
    setFormMessage(message, "Sending your enquiry…");
    try {
      const details = [
        `Occasion: ${values.get("occasion").trim()}`,
        `Needed by: ${values.get("needed_by")}`,
        `Details: ${values.get("details").trim()}`
      ].join("\n");
      const customer = { name: values.get("name").trim(), phone: values.get("phone").trim() };
      const orderNumber = await store.createCakeInquiry(customer, details);
      const whatsappMessage = [
        `Hello ${catalog.settings.business_name || "Nathking Bakery"}, I just submitted a custom cake enquiry on your website.`,
        `Reference: ${orderNumber}`,
        `Name: ${customer.name}`,
        `Phone: ${customer.phone}`,
        details
      ].join("\n");
      const whatsappUrl = cakeWhatsAppUrl(catalog.settings.phone, whatsappMessage);
      form.reset();
      document.querySelector("[data-cake-dialog]")?.close();
      if (whatsappUrl) {
        window.location.assign(whatsappUrl);
      } else {
        showToast(`Enquiry ${orderNumber} was saved. The bakery WhatsApp number is missing or invalid; please contact the bakery directly.`);
      }
    } catch (error) {
      console.error("Could not send the cake enquiry.", error);
      setFormMessage(message, error.message || "We couldn't send your enquiry. Please try again.", true);
    } finally {
      submit.disabled = false;
    }
  }));
  document.querySelectorAll("[data-newsletter-form]").forEach(form => form.addEventListener("submit", async event => {
    event.preventDefault();
    const input = form.elements.email;
    const message = form.querySelector(".form-message");
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      await store.subscribe(input.value.trim());
      setFormMessage(message, "You're on the list. Keep an eye on your inbox!");
      form.reset();
    } catch (error) {
      console.error("Could not subscribe to the newsletter.", error);
      setFormMessage(message, error.message || "We couldn't sign you up. Please try again.", true);
    } finally {
      submit.disabled = false;
    }
  }));
  document.querySelectorAll("[data-contact-form]").forEach(form => form.addEventListener("submit", async event => {
    event.preventDefault();
    const values = new FormData(form);
    const submit = form.querySelector('button[type="submit"]');
    const message = form.querySelector(".form-message");
    submit.disabled = true;
    setFormMessage(message, "Sending your message…");
    try {
      const reference = await store.createContactInquiry(
        { name: values.get("name").trim(), phone: values.get("phone").trim() },
        values.get("message").trim()
      );
      form.reset();
      setFormMessage(message, `Your message has been sent. Reference: ${reference}`);
    } catch (error) {
      console.error("Could not send the contact message.", error);
      setFormMessage(message, error.message || "We couldn't send your message. Please try again.", true);
    } finally {
      submit.disabled = false;
    }
  }));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close());
  });
}

async function startSite() {
  document.querySelectorAll("[data-year]").forEach(element => { element.textContent = new Date().getFullYear(); });
  const params = new URLSearchParams(window.location.search);
  activeCategory = params.get("category") || "all";
  searchTerm = params.get("q") || "";
  const search = document.querySelector("[data-menu-search]");
  if (search) search.value = searchTerm;
  bindSiteEvents();
  renderCart();
  try {
    catalog = await store.loadPublicStore();
    setSettings(catalog.settings);
    renderCart();
    renderReviews();
    renderGallery();
    const homeProducts = document.querySelector("[data-home-products]");
    if (homeProducts) homeProducts.innerHTML = catalog.products.map(productCard).join("");
    renderShop();
    const productId = params.get("product");
    if (productId) openProduct(productId);
  } catch (error) {
    console.error("Could not load the bakery menu.", error);
    document.querySelectorAll("[data-catalog-error]").forEach(node => {
      node.textContent = "The live menu could not be loaded. Please try again in a moment.";
    });
  }
}

startSite();
