document.addEventListener('DOMContentLoaded', () => {

  const API_BASE = 'https://wise-harvest.onrender.com';
  const TOKEN_KEY = 'wiseHarvestAdminToken';

  const loginView  = document.getElementById('login-view');
  const ordersView = document.getElementById('orders-view');
  const loginForm  = document.getElementById('login-form');
  const loginError = document.getElementById('login-error');
  const ordersList = document.getElementById('orders-list');
  const logoutBtn  = document.getElementById('logout-btn');

  /* ---------- Sound Notification Variables ---------- */
  const soundBtn = document.getElementById('enable-sound-btn');
  const soundStatus = document.getElementById('sound-status');
  const orderSound = document.getElementById('order-sound');
  let soundEnabled = false;
  let previousOrderCount = 0;
  let isPlayingSound = false;

  /* ---------- NEW: Sync Indicator ---------- */
  // We will inject a small status text next to the "Orders" title
  const adminHeader = document.querySelector('.admin-header');
  const syncIndicator = document.createElement('span');
  syncIndicator.style.fontSize = '0.85rem';
  syncIndicator.style.color = '#6b6b6b';
  syncIndicator.style.marginLeft = '15px';
  syncIndicator.textContent = '🟢 Live';
  if (adminHeader) {
    // Insert it right after the <h1>
    adminHeader.querySelector('h1').appendChild(syncIndicator);
  }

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
    soundEnabled = false;
    isPlayingSound = false;
    
    if(soundBtn) soundBtn.style.display = 'inline-block';
    if(soundStatus) {
      soundStatus.textContent = 'Sound is OFF';
      soundStatus.style.color = '#b00020';
    }
  }

  /* ---------- Enable Sound Button ---------- */
  if (soundBtn) {
    soundBtn.addEventListener('click', () => {
      soundEnabled = true;
      soundBtn.style.display = 'none';
      soundStatus.textContent = '🟢 Sound is ON';
      soundStatus.style.color = 'green';
      orderSound.play().catch(e => {
        alert("Your browser blocked the audio. Please click the page and try again.");
      });
    });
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
  async function loadOrders(isManual = false) {
    if (isManual && syncIndicator) syncIndicator.textContent = '🔄 Syncing...';

    try {
      const res = await fetch(`${API_BASE}/api/orders`, {
        headers: { Authorization: `Bearer ${token()}` }
      });

      if (res.status === 401) { showLoginView(); return; }
      if (!res.ok) throw new Error('Could not load orders');

      const orders = await res.json();
      
      // --- CHECK FOR NEW ORDERS & PLAY SOUND 3 TIMES ---
      if (previousOrderCount !== 0 && orders.length > previousOrderCount && soundEnabled && !isPlayingSound) {
        isPlayingSound = true; 
        let playCount = 0;
        
        const playDing = () => {
          if (playCount < 3) {
            orderSound.currentTime = 0; 
            orderSound.play().catch(e => console.log('Audio blocked'));
            playCount++;
            setTimeout(playDing, 800);
          } else {
            setTimeout(() => { isPlayingSound = false; }, 1000);
          }
        };
        playDing();
      }
      
      previousOrderCount = orders.length;
      renderOrders(orders);
      
      if (syncIndicator) {
        syncIndicator.textContent = '🟢 Live';
        syncIndicator.style.color = '#2e7d32'; // Green
      }

    } catch (err) {
      if (syncIndicator) {
        syncIndicator.textContent = '🔴 Connection lost. Retrying...';
        syncIndicator.style.color = '#b00020'; // Red
      }
      // If it fails, it will try again in 10 seconds automatically
    }
  }

  /* ---------- Helper: Render GPS Location ---------- */
  function renderLocation(location) {
    if (!location || !location.lat || !location.lng) {
      return '<p class="order-location muted" style="color: #b00020; font-weight: bold; margin-top: 10px;">⚠️ No GPS location shared.</p>';
    }

    const { lat, lng } = location;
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

      const header = document.createElement('div');
      header.className = 'order-card-header';
      header.innerHTML = `<strong>${order.customerName}</strong><span>${date}</span>`;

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
      if (ordersView && !ordersView.hidden) {
        loadOrders(); // Run silently in the background
      }
    }, 10000); 

  } else {
    showLoginView();
  }

});



  // Manual refresh button
  const manualRefreshBtn = document.getElementById('manual-refresh-btn');
  if (manualRefreshBtn) {
    manualRefreshBtn.addEventListener('click', () => {
      loadOrders(true); // true means manual
    });
  }