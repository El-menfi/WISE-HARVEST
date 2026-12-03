const express = require('express');
const Order   = require('../models/Order');
const auth    = require('../middleware/auth');
const router  = express.Router();

/* ============================================================
   Recalculate each line item on the server.
   Prevents a customer from tampering with prices in localStorage.
   ============================================================ */
function sanitizeItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) return [];

  return rawItems.map(it => {
    const price = Number(it.price);
    const kg    = Math.max(1, Math.floor(Number(it.kg)));
    const qty   = Math.max(1, Math.floor(Number(it.qty)));

    if (!it.name || !Number.isFinite(price) || price < 0) {
      throw new Error('Invalid item');
    }

    return {
      name:  String(it.name).trim(),
      price,
      kg,
      qty,
      total: price * kg * qty
    };
  });
}

/* ============================================================
   Validate and clean the incoming location
   ============================================================ */
function sanitizeLocation(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const lat = Number(raw.lat);
  const lng = Number(raw.lng);

  if (
    !Number.isFinite(lat) || lat < -90  || lat > 90  ||
    !Number.isFinite(lng) || lng < -180 || lng > 180
  ) {
    return null;
  }

  const accuracy = Number(raw.accuracy);

  return {
    lat,
    lng,
    accuracy: Number.isFinite(accuracy) ? accuracy : null,
    capturedAt: new Date()
  };
}

/* ============================================================
   POST /api/orders — public
   ============================================================ */
router.post('/', async (req, res) => {
  try {
    const {
      customerName,
      phone,
      address,
      notes = '',
      items,
      location
    } = req.body || {};

    if (!customerName || !phone || !address) {
      return res.status(400).json({ error: 'Name, phone, and address are required' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Cart is empty' });
    }

    const sanitizedItems = sanitizeItems(items);
    const cleanLocation  = sanitizeLocation(location);
    const grandTotal     = sanitizedItems.reduce((sum, it) => sum + it.total, 0);

    const order = await Order.create({
      customerName: String(customerName).trim(),
      phone:        String(phone).trim(),
      address:      String(address).trim(),
      notes:        String(notes).trim(),
      items:        sanitizedItems,
      grandTotal,
      location:     cleanLocation
    });

    res.status(201).json(order);
  } catch (err) {
    console.error('Order create failed:', err.message);
    res.status(400).json({ error: err.message || 'Could not place order' });
  }
});

/* ============================================================
   GET /api/orders — protected (admin page)
   ============================================================ */
router.get('/', auth, async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    console.error('Order list failed:', err.message);
    res.status(500).json({ error: 'Could not load orders' });
  }
});

/* ============================================================
   PATCH /api/orders/:id/status — protected
   Body: { status: "pending" | "paid" | "out_for_delivery" | "delivered" | "cancelled" }
   ============================================================ */
router.patch('/:id/status', auth, async (req, res) => {
  try {
    const { status } = req.body || {};
    const allowed = ['pending', 'paid', 'out_for_delivery', 'delivered', 'cancelled'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );

    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json(order);
  } catch (err) {
    console.error('Status update failed:', err.message);
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;