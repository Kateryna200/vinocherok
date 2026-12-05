/* ===== Data ===== */
const WINES = [
  {
    id: "margaux",
    name: "Château Margaux 2015",
    region: "Bordeaux, France",
    price: 1250,
    image: "img/bottle-margaux.png",
    note: "A First Growth of rare poise — cassis, violet and cedar over a long, satin finish. The 2015 harvest is already spoken of among the great modern Margaux.",
  },
  {
    id: "sassicaia",
    name: "Tenuta San Guido Sassicaia",
    region: "Tuscany, Italy",
    price: 890,
    image: "img/bottle-sassicaia.png",
    note: "Cabernet from the Tuscan coast, raised in French oak. Blackcurrant, graphite and a cool herbal line — a bottle built to be cellared, then shared.",
  },
  {
    id: "vega",
    name: "Vega Sicilia Único",
    region: "Ribera del Duero, Spain",
    price: 1100,
    image: "img/bottle-vega.png",
    note: "The legend of Ribera del Duero, released only when the house decides it is ready. Dark cherry, tobacco and spice, immense and unhurried.",
  },
];

const STORAGE_KEY = "vinocherok-cart";

/* ===== Helpers ===== */
function formatPrice(price) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(price);
}

function findWine(id) {
  return WINES.find((w) => w.id === id);
}

function normalizeQuery(s) {
  return s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase();
}

function searchWines(query) {
  const needle = normalizeQuery(query);
  if (!needle) return WINES;
  return WINES.filter((wine) => {
    const hay = normalizeQuery(`${wine.name} ${wine.region}`);
    return hay.includes(needle);
  });
}

/* ===== State ===== */
let cart = [];
let carouselIndex = WINES.length;
let carouselVisible = 3;
let carouselBusy = false;
let activeWineId = null;

/* ===== DOM ===== */
const header = document.getElementById("header");
const burgerBtn = document.getElementById("burger-btn");
const mobilePanel = document.getElementById("mobile-panel");
const carousel = document.getElementById("carousel");
const carouselTrack = document.getElementById("carousel-track");
const bagCount = document.getElementById("bag-count");

const searchOverlay = document.getElementById("search-overlay");
const searchInput = document.getElementById("search-input");
const searchResults = document.getElementById("search-results");
const searchEmpty = document.getElementById("search-empty");

const cartOverlay = document.getElementById("cart-overlay");
const cartItems = document.getElementById("cart-items");
const cartEmpty = document.getElementById("cart-empty");
const cartFoot = document.getElementById("cart-foot");
const cartTotal = document.getElementById("cart-total");

const bottleOverlay = document.getElementById("bottle-overlay");
const bottleImage = document.getElementById("bottle-image");
const bottleRegion = document.getElementById("bottle-region");
const bottleTitle = document.getElementById("bottle-title");
const bottlePrice = document.getElementById("bottle-price");
const bottleNote = document.getElementById("bottle-note");

/* ===== Header scroll + menu ===== */
function onScroll() {
  header.classList.toggle("is-scrolled", window.scrollY > 8);
}

window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

burgerBtn.addEventListener("click", () => {
  const open = !header.classList.contains("is-open");
  header.classList.toggle("is-open", open);
  burgerBtn.classList.toggle("is-open", open);
  burgerBtn.setAttribute("aria-expanded", String(open));
  burgerBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  mobilePanel.classList.toggle("is-open", open);
});

mobilePanel.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    header.classList.remove("is-open");
    burgerBtn.classList.remove("is-open");
    burgerBtn.setAttribute("aria-expanded", "false");
    burgerBtn.setAttribute("aria-label", "Open menu");
    mobilePanel.classList.remove("is-open");
  });
});

/* ===== Overlay lock ===== */
function anyOverlayOpen() {
  return (
    !searchOverlay.hidden ||
    !cartOverlay.hidden ||
    !bottleOverlay.hidden
  );
}

function syncBodyLock() {
  document.body.classList.toggle("scroll-lock", anyOverlayOpen());
}

function closeAllOverlays() {
  searchOverlay.hidden = true;
  cartOverlay.hidden = true;
  bottleOverlay.hidden = true;
  activeWineId = null;
  syncBodyLock();
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeAllOverlays();
});

/* ===== Cart ===== */
function loadCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      cart = parsed.filter(
        (line) =>
          line &&
          typeof line.id === "string" &&
          typeof line.qty === "number" &&
          line.qty > 0 &&
          findWine(line.id)
      );
    }
  } catch {
    cart = [];
  }
}

function saveCart() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
}

function cartCount() {
  return cart.reduce((sum, line) => sum + line.qty, 0);
}

function updateBagBadge() {
  const n = cartCount();
  if (n > 0) {
    bagCount.hidden = false;
    bagCount.textContent = String(n);
  } else {
    bagCount.hidden = true;
  }
}

function addToCart(id) {
  const existing = cart.find((line) => line.id === id);
  if (existing) existing.qty += 1;
  else cart.push({ id, qty: 1 });
  saveCart();
  updateBagBadge();
}

function setQty(id, qty) {
  if (qty <= 0) {
    cart = cart.filter((line) => line.id !== id);
  } else {
    cart = cart.map((line) => (line.id === id ? { ...line, qty } : line));
  }
  saveCart();
  updateBagBadge();
  renderCart();
}

function removeFromCart(id) {
  cart = cart.filter((line) => line.id !== id);
  saveCart();
  updateBagBadge();
  renderCart();
}

function renderCart() {
  const detailed = cart
    .map((line) => {
      const wine = findWine(line.id);
      return wine ? { ...line, wine } : null;
    })
    .filter(Boolean);

  if (detailed.length === 0) {
    cartEmpty.hidden = false;
    cartItems.hidden = true;
    cartFoot.hidden = true;
    cartItems.innerHTML = "";
    return;
  }

  cartEmpty.hidden = true;
  cartItems.hidden = false;
  cartFoot.hidden = false;

  let total = 0;
  cartItems.innerHTML = detailed
    .map((line) => {
      total += line.wine.price * line.qty;
      return `
        <article class="cart-line">
          <img src="${line.wine.image}" alt="">
          <div>
            <h3>${line.wine.name}</h3>
            <p class="meta">${line.wine.region}</p>
            <p class="card-price">${formatPrice(line.wine.price)}</p>
            <div class="qty-row">
              <button type="button" data-action="dec" data-id="${line.id}" aria-label="Decrease">−</button>
              <span>${line.qty}</span>
              <button type="button" data-action="inc" data-id="${line.id}" aria-label="Increase">+</button>
              <button class="linkish" type="button" data-action="remove" data-id="${line.id}">Remove</button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  cartTotal.textContent = formatPrice(total);
}

cartItems.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const id = btn.dataset.id;
  const action = btn.dataset.action;
  const line = cart.find((l) => l.id === id);
  if (!line) return;
  if (action === "inc") setQty(id, line.qty + 1);
  if (action === "dec") setQty(id, line.qty - 1);
  if (action === "remove") removeFromCart(id);
});

function openCart() {
  closeAllOverlays();
  renderCart();
  cartOverlay.hidden = false;
  syncBodyLock();
}

document.getElementById("cart-btn").addEventListener("click", openCart);
document.getElementById("cart-close").addEventListener("click", closeAllOverlays);
document.getElementById("cart-empty-link").addEventListener("click", closeAllOverlays);

cartOverlay.addEventListener("click", (e) => {
  if (e.target === cartOverlay) closeAllOverlays();
});

cartOverlay.querySelector(".cart-drawer").addEventListener("click", (e) => {
  e.stopPropagation();
});

/* ===== Search ===== */
function renderSearchResults(query) {
  const results = searchWines(query);
  if (results.length === 0) {
    searchResults.innerHTML = "";
    searchEmpty.hidden = false;
    return;
  }
  searchEmpty.hidden = true;
  searchResults.innerHTML = results
    .map(
      (wine) => `
      <li>
        <button class="search-result" type="button" data-id="${wine.id}">
          <img src="${wine.image}" alt="">
          <span>
            <strong>${wine.name}</strong>
            <small>${wine.region}</small>
          </span>
          <span class="price">${formatPrice(wine.price)}</span>
        </button>
      </li>
    `
    )
    .join("");
}

function openSearch() {
  closeAllOverlays();
  searchOverlay.hidden = false;
  searchInput.value = "";
  renderSearchResults("");
  syncBodyLock();
  setTimeout(() => searchInput.focus(), 50);
}

document.getElementById("search-btn").addEventListener("click", openSearch);
document.getElementById("search-close").addEventListener("click", closeAllOverlays);

searchInput.addEventListener("input", () => {
  renderSearchResults(searchInput.value);
});

searchResults.addEventListener("click", (e) => {
  const btn = e.target.closest(".search-result");
  if (!btn) return;
  openBottle(btn.dataset.id);
});

searchOverlay.addEventListener("click", (e) => {
  if (e.target === searchOverlay) closeAllOverlays();
});

searchOverlay.querySelector(".search-panel").addEventListener("click", (e) => {
  e.stopPropagation();
});

/* ===== Bottle dialog ===== */
function openBottle(id) {
  const wine = findWine(id);
  if (!wine) return;
  activeWineId = id;
  bottleImage.src = wine.image;
  bottleImage.alt = wine.name;
  bottleRegion.textContent = wine.region;
  bottleTitle.textContent = wine.name;
  bottlePrice.textContent = formatPrice(wine.price);
  bottleNote.textContent = wine.note;
  searchOverlay.hidden = true;
  cartOverlay.hidden = true;
  bottleOverlay.hidden = false;
  syncBodyLock();
}

document.getElementById("bottle-close").addEventListener("click", closeAllOverlays);
document.getElementById("bottle-add").addEventListener("click", () => {
  if (!activeWineId) return;
  addToCart(activeWineId);
  openCart();
});

bottleOverlay.addEventListener("click", (e) => {
  if (e.target === bottleOverlay) closeAllOverlays();
});

bottleOverlay.querySelector(".bottle-dialog").addEventListener("click", (e) => {
  e.stopPropagation();
});

/* ===== Carousel ===== */
function visibleCount(width) {
  if (width >= 980) return 3;
  if (width >= 700) return 2;
  return 1;
}

function normalizeIndex(index) {
  const n = WINES.length;
  let next = index;
  while (next >= n * 2) next -= n;
  while (next < n) next += n;
  return next;
}

function renderCarouselCards() {
  const loop = [...WINES, ...WINES, ...WINES];
  carouselTrack.innerHTML = loop
    .map(
      (wine, i) => `
      <article class="wine-card" data-loop-index="${i}" aria-hidden="true">
        <div class="wine-card-inner">
          <div class="card-image">
            <img src="${wine.image}" alt="">
          </div>
          <p class="card-region">${wine.region}</p>
          <h3 class="card-title">${wine.name}</h3>
          <p class="card-price">${formatPrice(wine.price)}</p>
          <button class="btn-bottle" type="button" data-id="${wine.id}">View bottle →</button>
        </div>
      </article>
    `
    )
    .join("");

  carouselTrack.querySelectorAll(".btn-bottle").forEach((btn) => {
    btn.addEventListener("click", () => openBottle(btn.dataset.id));
  });
}

function updateCarouselAria() {
  carouselTrack.querySelectorAll(".wine-card").forEach((card) => {
    const i = Number(card.dataset.loopIndex);
    const hidden = i < carouselIndex || i >= carouselIndex + carouselVisible;
    card.setAttribute("aria-hidden", String(hidden));
  });
}

function applyCarouselVars(animate) {
  carousel.style.setProperty("--visible", String(carouselVisible));
  carousel.style.setProperty("--i", String(carouselIndex));
  carouselTrack.classList.toggle("is-anim", animate);
  updateCarouselAria();
}

function shiftCarousel(delta) {
  if (carouselBusy) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) {
    carouselIndex = normalizeIndex(carouselIndex + delta);
    applyCarouselVars(false);
    return;
  }
  carouselBusy = true;
  applyCarouselVars(true);
  requestAnimationFrame(() => {
    carouselIndex += delta;
    applyCarouselVars(true);
    setTimeout(() => {
      carouselIndex = normalizeIndex(carouselIndex);
      applyCarouselVars(false);
      carouselBusy = false;
    }, 490);
  });
}

function onResize() {
  const next = visibleCount(window.innerWidth);
  if (next !== carouselVisible) {
    carouselVisible = next;
    carouselIndex = normalizeIndex(carouselIndex);
    applyCarouselVars(false);
  }
}

document.getElementById("carousel-prev").addEventListener("click", () => shiftCarousel(-1));
document.getElementById("carousel-next").addEventListener("click", () => shiftCarousel(1));

/* swipe */
let startX = null;
const viewport = document.getElementById("carousel-viewport");

if (viewport) {
  viewport.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    startX = e.clientX;
  });

  viewport.addEventListener("pointerup", (e) => {
    if (startX == null) return;
    const dx = e.clientX - startX;
    startX = null;
    if (dx > 48) shiftCarousel(-1);
    else if (dx < -48) shiftCarousel(1);
  });
}

window.addEventListener("resize", onResize);

/* ===== Subscribe ===== */
document.getElementById("subscribe-form").addEventListener("submit", (e) => {
  e.preventDefault();
  e.target.hidden = true;
  document.getElementById("subscribe-thanks").hidden = false;
});

/* ===== Init ===== */
loadCart();
updateBagBadge();
renderCarouselCards();
carouselVisible = visibleCount(window.innerWidth);
carouselIndex = WINES.length;
applyCarouselVars(false);