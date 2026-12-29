'use strict';

/* ══════════════════════════════════════════
   SETTINGS AND DATA
══════════════════════════════════════════ */
const FIXED = new URLSearchParams(location.search).has('fixed');
if (FIXED) document.title = 'TestShop - Online Store';

const TAX_RATE = 0.08;

const USERS = {
  demo_user: { password: 'demo_pass', locked: false },
  locked_user: { password: 'demo_pass', locked: true }
};

const PRODUCTS = [
  { id: 1, name: 'Trail Backpack', desc: 'Roomy 25 litre backpack with a padded laptop sleeve and rain cover.', price: 29.99, emoji: '🎒', color: '#0f766e' },
  { id: 2, name: 'Bike Light', desc: 'Rechargeable LED light with three modes. Fits any handlebar.', price: 9.99, emoji: '🔦', color: '#b45309' },
  { id: 3, name: 'Cotton T-Shirt', desc: 'Soft 100% cotton t-shirt with a small printed logo on the chest.', price: 15.99, emoji: '👕', color: '#1d4ed8' },
  { id: 4, name: 'Fleece Jacket', desc: 'Warm half-zip fleece jacket for cool evenings and autumn hikes.', price: 49.99, emoji: '🧥', color: '#7c3aed' }
];

/* ══════════════════════════════════════════
   STATE
══════════════════════════════════════════ */
function freshState() {
  return { user: null, cart: [], badge: 0, sort: 'az', info: { first: '', last: '', zip: '' } };
}

function loadState() {
  try {
    return Object.assign(freshState(), JSON.parse(sessionStorage.getItem('testshop')));
  } catch (e) {
    return freshState();
  }
}

function saveState() {
  try {
    sessionStorage.setItem('testshop', JSON.stringify(state));
  } catch (e) { /* storage not available */ }
}

const state = loadState();

/* ══════════════════════════════════════════
   HELPERS
══════════════════════════════════════════ */
const $ = (sel) => document.querySelector(sel);
const money = (n) => '$' + n.toFixed(2);
const byId = (id) => PRODUCTS.find((p) => p.id === id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function productImg(p) {
  if (!FIXED && p.id === 2) return 'img/bike-light.png';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="${p.color}"/><text x="150" y="190" font-size="120" text-anchor="middle">${p.emoji}</text></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

function totals() {
  const cents = state.cart.reduce((sum, id) => sum + Math.round(byId(id).price * 100), 0);
  const tax = Math.round(cents * TAX_RATE);
  return { item: cents / 100, tax: tax / 100, total: (FIXED ? cents + tax : cents) / 100 };
}

function showError(sel, msg) {
  const el = $(sel);
  el.textContent = msg;
  el.classList.remove('hidden');
}

/* ══════════════════════════════════════════
   VIEWS
══════════════════════════════════════════ */
function viewLogin() {
  return `
    <section class="login">
      <h1 class="login-logo">Test<span>Shop</span></h1>
      <form id="login-form" class="card" novalidate>
        <input id="username" data-test="username" type="text" placeholder="Username" autocomplete="off" autocapitalize="off">
        <input id="password" data-test="password" type="${FIXED ? 'password' : 'text'}" placeholder="Password" autocomplete="off">
        <div id="login-error" class="error hidden" data-test="error" role="alert"></div>
        <button class="btn btn-primary" type="submit" data-test="login-button">Login</button>
      </form>
      <div class="card hints">
        <h2>Accepted usernames</h2>
        <p>demo_user<br>locked_user</p>
        <h2>Password for all users</h2>
        <p>demo_pass</p>
      </div>
    </section>`;
}

function sortedProducts() {
  const list = PRODUCTS.slice();
  if (state.sort === 'az' || state.sort === 'za') {
    list.sort((a, b) => a.name.localeCompare(b.name));
    if (state.sort === 'za' && FIXED) list.reverse();
  } else {
    list.sort((a, b) => (FIXED ? a.price - b.price : String(a.price).localeCompare(String(b.price))));
    if (state.sort === 'hilo') list.reverse();
  }
  return list;
}

function viewInventory() {
  const options = [['az', 'Name (A to Z)'], ['za', 'Name (Z to A)'], ['lohi', 'Price (low to high)'], ['hilo', 'Price (high to low)']];
  const items = sortedProducts().map((p) => {
    const inCart = state.cart.includes(p.id);
    return `
      <article class="item" data-test="inventory-item">
        <img class="item-img" src="${productImg(p)}" alt="${FIXED ? esc(p.name) : ''}">
        <div class="item-body">
          <h3 class="item-name" data-test="item-name">${esc(p.name)}</h3>
          <p class="item-desc">${esc(p.desc)}</p>
          <div class="item-foot">
            <span class="price" data-test="item-price">${money(p.price)}</span>
            <button class="btn ${inCart ? 'btn-outline' : 'btn-primary'}" data-action="${inCart ? 'remove' : 'add'}" data-id="${p.id}" data-test="${inCart ? 'remove' : 'add-to-cart'}-${p.id}">${inCart ? 'Remove' : 'Add to cart'}</button>
          </div>
        </div>
      </article>`;
  }).join('');

  return `
    <section class="page">
      <div class="page-head">
        <h1>Products</h1>
        <label class="sort">Sort by
          <select id="sort" data-test="sort">
            ${options.map(([v, label]) => `<option value="${v}"${state.sort === v ? ' selected' : ''}>${label}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="grid" data-test="inventory-list">${items}</div>
    </section>`;
}

function viewCart() {
  const rows = state.cart.map((id) => {
    const p = byId(id);
    return `
      <div class="row" data-test="cart-item">
        <div class="row-main">
          <div class="item-name">${esc(p.name)}</div>
          <div class="item-desc">${esc(p.desc)}</div>
        </div>
        <div class="row-side">
          <span class="price">${money(p.price)}</span>
          <button class="btn btn-outline" data-action="remove" data-from="cart" data-id="${p.id}" data-test="remove-${p.id}">Remove</button>
        </div>
      </div>`;
  }).join('');

  return `
    <section class="page">
      <h1>Your Cart</h1>
      <div class="card list" data-test="cart-list">${rows || '<p class="empty">Your cart is empty.</p>'}</div>
      <div class="actions">
        <button class="btn btn-outline" data-action="go" data-to="inventory" data-test="continue-shopping">Continue Shopping</button>
        <button class="btn btn-primary" data-action="go" data-to="checkout-1" data-test="checkout"${state.cart.length ? '' : ' disabled'}>Checkout</button>
      </div>
    </section>`;
}

function viewInfo() {
  return `
    <section class="page narrow">
      <h1>Checkout: Your Information</h1>
      <form id="info-form" class="card" novalidate>
        <input id="first" data-test="first-name" type="text" placeholder="First Name" autocomplete="off" value="${esc(state.info.first)}">
        <input id="last" data-test="last-name" type="text" placeholder="Last Name" autocomplete="off" value="${esc(state.info.last)}">
        <input id="zip" data-test="postal-code" type="text" placeholder="Zip/Postal Code" autocomplete="off" value="${esc(state.info.zip)}">
        <div id="info-error" class="error hidden" data-test="error" role="alert"></div>
        <div class="actions">
          <button class="btn btn-outline" type="button" data-action="go" data-to="cart" data-test="cancel">Cancel</button>
          <button class="btn btn-primary" type="submit" data-test="continue">Continue</button>
        </div>
      </form>
    </section>`;
}

function viewOverview() {
  const t = totals();
  const rows = state.cart.map((id) => {
    const p = byId(id);
    return `
      <div class="row" data-test="overview-item">
        <div class="row-main"><div class="item-name">${esc(p.name)}</div></div>
        <div class="row-side"><span class="price">${money(p.price)}</span></div>
      </div>`;
  }).join('');
  const who = [state.info.first, state.info.last].filter(Boolean).join(' ') || '-';

  return `
    <section class="page narrow">
      <h1>Checkout: Overview</h1>
      <div class="card list">${rows}</div>
      <div class="card summary">
        <div class="sum-row"><span>Payment</span><span>Test card ending 4242</span></div>
        <div class="sum-row"><span>Shipping to</span><span data-test="ship-to">${esc(who)}</span></div>
        <div class="sum-row"><span>Delivery</span><span>Standard (free)</span></div>
        <hr>
        <div class="sum-row"><span>Item total</span><span data-test="subtotal">${money(t.item)}</span></div>
        <div class="sum-row"><span>Tax</span><span data-test="tax">${money(t.tax)}</span></div>
        <div class="sum-row total"><span>Total</span><span data-test="total">${money(t.total)}</span></div>
      </div>
      <div class="actions">
        <button class="btn btn-outline" data-action="go" data-to="inventory" data-test="cancel">Cancel</button>
        <button class="btn btn-primary" data-action="finish" data-test="finish">Finish</button>
      </div>
    </section>`;
}

function viewComplete() {
  return `
    <section class="page narrow center">
      <div class="card">
        <div class="done">✅</div>
        <h1>Thank you for your order!</h1>
        <p>Your order has been placed. It will arrive in 3 to 5 business days.</p>
        <button class="btn btn-primary" data-action="go" data-to="inventory" data-test="back-home">Back Home</button>
      </div>
    </section>`;
}

const VIEWS = {
  login: viewLogin,
  inventory: viewInventory,
  cart: viewCart,
  'checkout-1': viewInfo,
  'checkout-2': viewOverview,
  complete: viewComplete
};

/* ══════════════════════════════════════════
   ROUTING AND RENDERING
══════════════════════════════════════════ */
function go(name) {
  if (location.hash === '#' + name) render();
  else location.hash = name;
}

function render() {
  let name = location.hash.slice(1) || (state.user ? 'inventory' : 'login');
  if (!VIEWS[name]) name = 'login';
  if (FIXED && name !== 'login' && !state.user) name = 'login';
  if ((name === 'checkout-1' || name === 'checkout-2') && !state.cart.length) name = 'cart';
  if (location.hash !== '#' + name) {
    try { history.replaceState(null, '', '#' + name); } catch (e) { location.hash = name; }
  }

  $('#topbar').classList.toggle('hidden', FIXED && name === 'login');
  closeMenu();
  $('#app').innerHTML = VIEWS[name]();
  updateBadge();
  window.scrollTo(0, 0);
}

function updateBadge() {
  const n = FIXED ? state.cart.length : state.badge;
  const el = $('#cart-badge');
  el.textContent = n;
  el.classList.toggle('hidden', n < 1);
}

function toggleMenu() {
  $('#menu').classList.toggle('hidden');
  $('#backdrop').classList.toggle('hidden');
}

function closeMenu() {
  $('#menu').classList.add('hidden');
  $('#backdrop').classList.add('hidden');
}

/* ══════════════════════════════════════════
   ACTIONS
══════════════════════════════════════════ */
function submitLogin() {
  const user = $('#username').value.trim();
  const pass = $('#password').value;
  let error = '';
  if (FIXED) {
    if (!user) error = 'Username is required';
    else if (!pass) error = 'Password is required';
    else if (!USERS[user] || USERS[user].password !== pass) error = 'Username and password do not match any user in this service';
    else if (USERS[user].locked) error = 'Sorry, this user has been locked out.';
  }
  if (error) {
    showError('#login-error', error);
    return;
  }
  state.user = user || 'guest';
  saveState();
  go('inventory');
}

function addToCart(id) {
  if (!state.cart.includes(id)) {
    state.cart.push(id);
    state.badge += 1;
  }
  saveState();
  render();
}

function removeFromCart(id, fromCart) {
  const target = !FIXED && fromCart ? state.cart[0] : id;
  state.cart = state.cart.filter((x) => x !== target);
  saveState();
  render();
}

function submitInfo() {
  const info = { first: $('#first').value.trim(), last: $('#last').value.trim(), zip: $('#zip').value.trim() };
  let error = '';
  if (FIXED) {
    if (!info.first) error = 'First Name is required';
    else if (!info.last) error = 'Last Name is required';
    else if (!info.zip) error = 'Postal Code is required';
  }
  if (error) {
    showError('#info-error', error);
    return;
  }
  state.info = info;
  saveState();
  go('checkout-2');
}

function finishOrder() {
  if (FIXED) {
    state.cart = [];
    state.badge = 0;
  }
  saveState();
  go('complete');
}

function logout() {
  Object.assign(state, freshState());
  saveState();
  go('login');
}

function resetApp() {
  state.cart = [];
  state.badge = 0;
  state.sort = 'az';
  saveState();
  render();
}

/* ══════════════════════════════════════════
   EVENTS
══════════════════════════════════════════ */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const id = Number(el.dataset.id);
  switch (el.dataset.action) {
    case 'add': addToCart(id); break;
    case 'remove': removeFromCart(id, el.dataset.from === 'cart'); break;
    case 'go': go(el.dataset.to); break;
    case 'menu': toggleMenu(); break;
    case 'logout': logout(); break;
    case 'reset': resetApp(); break;
    case 'finish': finishOrder(); break;
  }
});

document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'login-form') submitLogin();
  if (e.target.id === 'info-form') submitInfo();
});

document.addEventListener('change', (e) => {
  if (e.target.id === 'sort') {
    state.sort = e.target.value;
    saveState();
    render();
  }
});

function start(data) {
  if (data && Array.isArray(data.cart)) Object.assign(state, data);
  window.addEventListener('hashchange', render);
  render();
}

const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => state);
if (hot && hot.ready) hot.ready(start);
else start(hot && hot.data);
