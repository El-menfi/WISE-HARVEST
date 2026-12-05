document.addEventListener('DOMContentLoaded', () => {

  const API_BASE = 'https://wise-harvest.onrender.com';
  const TOKEN_KEY = 'wiseHarvestAdminToken';

  const loginView  = document.getElementById('login-view');
  const ordersView = document.getElementById('orders-view');
  const loginForm  = document.getElementById('login-form');
  const loginError = document.getElementById('login-error');
  const ordersList = document.getElementById('orders-list');
  const logoutBtn  = document.getElementById('logout-btn');

  function token() { return sessionStorage.getItem(TOKEN_KEY); }

  function showOrdersView() {
    loginView.hidden = true;
    ordersView.hidden = false;
    loadOrders();
  }

  function showLoginView() {
    sessionStorage.removeItem(TOKEN_KEY);
    loginView.hidden = false;
    ordersView.hidden = true;
  }

  /* ---------- Login ---------- */
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.hidden = true;

    const password = new FormData(loginForm).get('password');

    try {
      const res = await fetch(`${API_BASE}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });

      if (!res.ok) throw new Error('Wrong password');

      const data = await res.json();
      sessionStorage.setItem(TOKEN_KEY, data.token);
      showOrdersView();
    } catch (err) {
        loginError.textContent = err.message;
        loginError.hidden = false;
      }
  });

  logoutBtn.addEventListener('click', showLoginView);

  /* ---------- Load orders ---------- */
  async function loadOrders() {
    // Only show "Loading..." if the list is currently empty (prevents screen flashing on auto-refresh)
    if (ordersList.innerHTML.trim() === '' || ordersList.innerHTML === '<p>No orders yet.</p>') {
      ordersList.innerHTML = '<p>Loading…</p>';
    }

    try {
      const res = await fetch(`${API_BASE}/api/orders`, {
        headers: { Authorization: `Bearer ${token()}` }
      });

      if (res.status === 401) { showLoginView(); return; }
      if (!res.ok) throw new Error('Could not load orders');

      const orders = await res.json();
      renderOrders(orders);
    } catch (err) {
      // If it's just a network hiccup during a background refresh, don't wipe the screen
      if (ordersList.innerHTML === '<p>Loading…</p>') {
        ordersList.innerHTML = `<p class="checkout-error">${err.message}</p>`;
      }
    }
  }

  /* ---------- Helper: Render GPS Location ---------- */
  function renderLocation(location) {
    // If the order was placed before we added GPS, or the customer denied it
    if (!location || !location.lat || !location.lng) {
      return '<p class="order-location muted" style="color: #b00020; font-weight: bold; margin-top: 10px;">⚠️ No GPS location shared. Call customer for directions.</p>';
    }

    const { lat, lng } = location;
    // This URL opens Google Maps directly in Navigation mode
    const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

    return `
      <div class="order-location" style="margin-top: 16px; padding: 12px; background: #f9f9f9; border: 1px solid #e5ddd8; border-radius: 8px;">
        <p style="margin: 0 0 12px 0;"><strong>Live GPS Attached</strong></p>
        <a href="${mapsUrl}" target="_blank" rel="noopener" style="display: inline-flex; align-items: center; justify-content: center; width: 100%; padding: 12px; background: #1a73e8; color: #ffffff; text-decoration: none; font-weight: 700; border-radius: 6px; font-size: 1rem;">
          📍 START NAVIGATION IN GOOGLE MAPS
        </a>
      </div>
    `;
  }

  /* ---------- Render orders ---------- */
  function renderOrders(orders) {
    if (orders.length === 0) {
      ordersList.innerHTML = '<p>No orders yet.</p>';
      return;
    }

    ordersList.innerHTML = '';

    orders.forEach(order => {
      const card = document.createElement('article');
      card.className = 'order-card';

      const date = new Date(order.createdAt).toLocaleString();

      // Header (Name and Date)
      const header = document.createElement('div');
      header.className = 'order-card-header';
      header.innerHTML = `
        <strong>${order.customerName}</strong>
        <span>${date}</span>
      `;

      // Body (Items and Details)
      const body = document.createElement('div');
      body.className = 'order-card-body';

      const itemList = document.createElement('ul');
      order.items.forEach(item => {
        const li = document.createElement('li');
        li.textContent = `${item.name} — ${item.kg} kg × ${item.qty} = GHS ${item.total.toFixed(2)}`;
        itemList.appendChild(li);
      });

      const details = document.createElement('div');
      details.innerHTML = `
        <p>
          <strong>Phone:</strong> <a href="tel:${order.phone}">${order.phone}</a><br>
          <strong>Address:</strong> ${order.address}<br>
          <strong>Notes:</strong> ${order.notes || '—'}<br>
          <strong>Total:</strong> GHS ${order.grandTotal.toFixed(2)}
        </p>
        ${renderLocation(order.location)}
      `;

      // Status Dropdown
      const statusWrapper = document.createElement('div');
      statusWrapper.style.marginTop = '16px';
      statusWrapper.innerHTML = '<label style="font-size:0.9rem; font-weight:600; margin-right:8px;">Update Status:</label>';

      const status = document.createElement('select');
      const statuses = ['pending', 'out_for_delivery', 'delivered', 'cancelled'];
      
      statuses.forEach(s => {
        const opt = document.createElement('option');
        opt.value = s;
        opt.textContent = s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()); 
        if (s === order.status) opt.selected = true;
        status.appendChild(opt);
      });

      status.addEventListener('change', async () => {
        try {
          const res = await fetch(`${API_BASE}/api/orders/${order._id}/status`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token()}`
            },
            body: JSON.stringify({ status: status.value })
          });
          if (!res.ok) throw new Error('Could not update status');
          status.blur();
        } catch (err) {
          alert(err.message);
          status.value = order.status; 
        }
      });

      statusWrapper.appendChild(status);

      body.appendChild(itemList);
      body.appendChild(details);
      body.appendChild(statusWrapper);

      card.appendChild(header);
      card.appendChild(body);
      ordersList.appendChild(card);
    });
  }

  /* ---------- Init & Auto-Refresh ---------- */
  if (token()) {
    showOrdersView();
    
    // Automatically fetch new orders every 10 seconds
    setInterval(() => {
      // Only refresh if the orders screen is actually visible
      if (ordersView && !ordersView.hidden) {
        loadOrders();
      }
    }, 10000); // 10 seconds

  } else {
    showLoginView();
  }

});