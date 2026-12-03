document.addEventListener('DOMContentLoaded', () => {

    const API_BASE = 'http://localhost:5000';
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
      ordersList.innerHTML = '<p>Loading…</p>';
      try {
        const res = await fetch(`${API_BASE}/api/orders`, {
          headers: { Authorization: `Bearer ${token()}` }
        });
  
        if (res.status === 401) { showLoginView(); return; }
        if (!res.ok) throw new Error('Could not load orders');
  
        const orders = await res.json();
        renderOrders(orders);
      } catch (err) {
        ordersList.innerHTML = `<p class="checkout-error">${err.message}</p>`;
      }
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
  
        const header = document.createElement('div');
        header.className = 'order-card-header';
        header.innerHTML = `
          <strong>${order.customerName}</strong>
          <span>${date}</span>
        `;
  
        const body = document.createElement('div');
        body.className = 'order-card-body';
  
        const itemList = document.createElement('ul');
        order.items.forEach(item => {
          const li = document.createElement('li');
          li.textContent = `${item.name} — ${item.kg} kg × ${item.qty} = GHS ${item.total.toFixed(2)}`;
          itemList.appendChild(li);
        });
  
        const details = document.createElement('p');
        details.innerHTML = `
          <strong>Phone:</strong> ${order.phone}<br>
          <strong>Address:</strong> ${order.address}<br>
          <strong>Notes:</strong> ${order.notes || '—'}<br>
          <strong>Total:</strong> GHS ${order.grandTotal.toFixed(2)}
        `;
  
        const status = document.createElement('select');
        ['pending', 'paid', 'delivered', 'cancelled'].forEach(s => {
          const opt = document.createElement('option');
          opt.value = s;
          opt.textContent = s;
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
          }
        });
  
        body.appendChild(itemList);
        body.appendChild(details);
        body.appendChild(status);
  
        card.appendChild(header);
        card.appendChild(body);
        ordersList.appendChild(card);
      });
    }
  
    /* ---------- Init ---------- */
    if (token()) showOrdersView();
    else showLoginView();
  });