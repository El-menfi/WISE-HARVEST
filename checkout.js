document.addEventListener('DOMContentLoaded', () => {

  /* ---------- Config ---------- */
  const CART_KEY  = 'wiseHarvestCart';
  const API_BASE  = 'http://localhost:5000';   // ← change when you deploy

  /* ---------- Element references ---------- */
  const listEl     = document.getElementById('checkout-list');
  const totalEl    = document.getElementById('checkout-total');
  const subtotalEl = document.getElementById('checkout-subtotal');
  const form       = document.getElementById('checkout-form');
  const errorEl    = document.getElementById('checkout-error');
  const submitBtn  = document.getElementById('place-order-btn');

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ============================================================
     CART HELPERS
     ============================================================ */
  function getCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  /* ============================================================
     RENDER ORDER SUMMARY
     ============================================================ */
  function renderSummary() {
    const cart = getCart();

    if (!cart || cart.length === 0) {
      if (listEl) {
        listEl.innerHTML = `
          <li class="cart-empty">
            <div class="empty-icon" aria-hidden="true">🛒</div>
            <p>Your cart is empty.</p>
            <a href="purchase.html" class="btn btn-outline btn-sm">Go add pork</a>
          </li>`;
      }
      if (subtotalEl) subtotalEl.textContent = 'GHS 0.00';
      if (totalEl)    totalEl.textContent    = 'GHS 0.00';
      if (submitBtn)  submitBtn.disabled     = true;
      return;
    }

    if (listEl) listEl.innerHTML = '';

    let grand = 0;

    cart.forEach(item => {
      grand += Number(item.total) || 0;
      if (!listEl) return;

      const li = document.createElement('li');
      li.className = 'cart-item';

      const left = document.createElement('span');
      left.innerHTML = `
        <strong>${item.name}</strong><br>
        <small class="muted">${item.kg} kg × ${item.qty}</small>`;

      const right = document.createElement('span');
      right.textContent = `GHS ${(Number(item.total) || 0).toFixed(2)}`;
      right.style.fontWeight = '600';
      right.style.whiteSpace = 'nowrap';

      li.appendChild(left);
      li.appendChild(right);
      listEl.appendChild(li);
    });

    const formatted = 'GHS ' + grand.toFixed(2);
    if (subtotalEl) subtotalEl.textContent = formatted;
    if (totalEl)    totalEl.textContent    = formatted;
    if (submitBtn)  submitBtn.disabled     = false;
  }

  renderSummary();

  /* ============================================================
     LIVE LOCATION CAPTURE
     ============================================================ */
  const getLocBtn   = document.getElementById('get-location-btn');
  const clearLocBtn = document.getElementById('clear-location-btn');
  const locStatus   = document.getElementById('location-status');
  const locPreview  = document.getElementById('location-preview');
  const locMap      = document.getElementById('location-map');
  const latInput    = document.getElementById('location-lat');
  const lngInput    = document.getElementById('location-lng');
  const accInput    = document.getElementById('location-accuracy');

  function setLocationStatus(message, isError = false) {
    if (!locStatus) return;
    locStatus.textContent = message;
    locStatus.hidden = false;
    locStatus.classList.toggle('error', isError);
  }

  function clearLocation() {
    if (latInput)   latInput.value = '';
    if (lngInput)   lngInput.value = '';
    if (accInput)   accInput.value = '';
    if (locPreview) locPreview.hidden = true;
    if (locStatus)  locStatus.hidden = true;
    if (locMap)     locMap.src = '';
  }

  if (getLocBtn) {
    getLocBtn.addEventListener('click', () => {
      if (!navigator.geolocation) {
        setLocationStatus('Your browser does not support location sharing.', true);
        return;
      }

      setLocationStatus('Getting your location… (allow the browser prompt)');
      getLocBtn.disabled = true;

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude, accuracy } = pos.coords;

          if (latInput) latInput.value = latitude;
          if (lngInput) lngInput.value = longitude;
          if (accInput) accInput.value = accuracy;

          const d = 0.005;
          const bbox = [
            longitude - d,
            latitude  - d,
            longitude + d,
            latitude  + d
          ].join('%2C');
          const marker = `${latitude}%2C${longitude}`;

          if (locMap) {
            locMap.src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${marker}`;
          }

          if (locPreview) locPreview.hidden = false;
          setLocationStatus(`Location captured (±${Math.round(accuracy)} m). Looks right?`);
          getLocBtn.disabled = false;
        },
        (err) => {
          const messages = {
            1: 'Permission denied. Enable location in your browser settings and try again.',
            2: 'Location unavailable. Make sure GPS is on and you have signal.',
            3: 'Timed out. Try again, ideally outdoors.'
          };
          setLocationStatus(messages[err.code] || 'Could not get location.', true);
          getLocBtn.disabled = false;
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
      );
    });
  }

  if (clearLocBtn) clearLocBtn.addEventListener('click', clearLocation);

  /* ============================================================
     SUBMIT ORDER
     ============================================================ */
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (errorEl) errorEl.hidden = true;

      const cart = getCart();
      if (!cart || cart.length === 0) {
        if (errorEl) {
          errorEl.textContent = 'Your cart is empty. Please add pork first.';
          errorEl.hidden = false;
        }
        return;
      }

      const fd = new FormData(form);
      const payload = {
        customerName: (fd.get('customerName') || '').toString().trim(),
        phone:        (fd.get('phone')        || '').toString().trim(),
        address:      (fd.get('address')      || '').toString().trim(),
        notes:        (fd.get('notes')        || '').toString().trim(),
        items:        cart
      };

      /* Attach location if captured */
      if (latInput && lngInput && latInput.value && lngInput.value) {
        payload.location = {
          lat:      Number(latInput.value),
          lng:      Number(lngInput.value),
          accuracy: accInput && accInput.value ? Number(accInput.value) : null
        };
      }

      if (!payload.customerName || !payload.phone || !payload.address) {
        if (errorEl) {
          errorEl.textContent = 'Please fill in your name, phone, and delivery address.';
          errorEl.hidden = false;
        }
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending…';
      }

      try {
        const res = await fetch(`${API_BASE}/api/orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          let message = 'Could not place order';
          try {
            const err = await res.json();
            if (err && err.error) message = err.error;
          } catch { /* non-JSON */ }
          throw new Error(message);
        }

        localStorage.removeItem(CART_KEY);
        window.location.href = 'thanks.html';

      } catch (err) {
        if (errorEl) {
          errorEl.textContent =
            err.message || 'Network error. Please check your connection and try again.';
          errorEl.hidden = false;
          errorEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Place Order';
        }
      }
    });
  }
});