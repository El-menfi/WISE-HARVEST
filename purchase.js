document.addEventListener('DOMContentLoaded', () => {

  /* ---------- 1. Live total per product card ---------- */
  document.querySelectorAll('.product-card').forEach(card => {
    const price    = Number(card.dataset.price);
    const kgInput  = card.querySelector('.kg-input');
    const qtyInput = card.querySelector('.quantity-input');  // <--- CHANGED
    const totalEl  = card.querySelector('.total strong');      // <--- CHANGED
    const addBtn   = card.querySelector('.add-to-cart');

    function readInt(input) {
      const n = parseInt(input.value, 10);
      return Number.isFinite(n) && n > 0 ? n : 0;
    }

    function updateLineTotal() {
      const kg  = readInt(kgInput);
      const qty = readInt(qtyInput);
      totalEl.textContent = 'GHS ' + (price * kg * qty).toFixed(2);
    }

    [kgInput, qtyInput].forEach(inp => {
      inp.addEventListener('input', updateLineTotal);
      inp.addEventListener('change', updateLineTotal);
    });
    updateLineTotal();

    /* ---------- 2. Add to cart ---------- */
    addBtn.addEventListener('click', () => {
      const kg  = readInt(kgInput);
      const qty = readInt(qtyInput);

      if (kg < 1 || qty < 1) {
        const bad = kg < 1 ? kgInput : qtyInput;
        bad.focus();
        bad.classList.add('input-error');
        setTimeout(() => {
          kgInput.classList.remove('input-error');
          qtyInput.classList.remove('input-error');
        }, 1200);
        return;
      }

      const name  = card.dataset.name;
      const total = price * kg * qty;

      addToCart({ name, price, kg, qty, total });

      addBtn.textContent = 'Added ✓';
      setTimeout(() => { addBtn.textContent = 'Add to Cart'; }, 1200);
    });
  });

  /* ---------- 3. Cart storage ---------- */
  const CART_KEY = 'wiseHarvestCart';

  function getCart() {
    try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; }
    catch { return []; }
  }

  function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }

  function addToCart(item) {
    const cart = getCart();
    const match = cart.find(x => x.name === item.name && x.kg === item.kg);

    if (match) {
      match.qty   += item.qty;
      match.total  = match.price * match.kg * match.qty;
    } else {
      cart.push(item);
    }

    saveCart(cart);
    renderCart();
  }
  
  /* ---------- 4. Render cart summary ---------- */
  function renderCart() {
    const listEl  = document.getElementById('cart-list');
    const totalEl = document.getElementById('cart-total');
    const cart    = getCart();

    if (cart.length === 0) {
      listEl.innerHTML = '<li class="cart-empty">Your cart is empty.</li>';
      totalEl.textContent = 'GHS 0.00';
      return;
    }

    listEl.innerHTML = '';
    let grand = 0;

    cart.forEach((item, index) => {
      grand += item.total;

      const li = document.createElement('li');
      li.className = 'cart-item';

      const span = document.createElement('span');
      span.textContent =
        `${item.name} — ${item.kg} kg × ${item.qty} = GHS ${item.total.toFixed(2)}`;

      const btn = document.createElement('button');
      btn.className = 'cart-remove';
      btn.type = 'button';
      btn.textContent = '✕';
      btn.setAttribute('aria-label', 'Remove ' + item.name);
      btn.dataset.index = index;

      li.appendChild(span);
      li.appendChild(btn);
      listEl.appendChild(li);
    });  

    totalEl.textContent = 'GHS ' + grand.toFixed(2);
  }

  /* ---------- 5. Remove via event delegation ---------- */
  document.getElementById('cart-list').addEventListener('click', (e) => {
    const btn = e.target.closest('.cart-remove');
    if (!btn) return;

    const cart = getCart();
    const idx  = Number(btn.dataset.index);
    if (!Number.isInteger(idx) || idx < 0 || idx >= cart.length) return;

    cart.splice(idx, 1);
    saveCart(cart);
    renderCart();
  });

  renderCart();
});