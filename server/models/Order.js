const mongoose = require('mongoose');

/* ---------- Sub-schema: one line item in an order ---------- */
const itemSchema = new mongoose.Schema(
  {
    name:  { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },   // price per kg
    kg:    { type: Number, required: true, min: 1 },   // kilos
    qty:   { type: Number, required: true, min: 1 },   // number of that weight
    total: { type: Number, required: true, min: 0 }    // price * kg * qty
  },
  { _id: false }
);

/* ---------- Sub-schema: delivery location ---------- */
const locationSchema = new mongoose.Schema(
  {
    lat:        { type: Number, required: true },
    lng:        { type: Number, required: true },
    accuracy:   { type: Number, default: null },   // metres, from the browser
    capturedAt: { type: Date,   default: Date.now }
  },
  { _id: false }
);

/* ---------- Main schema: an order ---------- */
const orderSchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true, trim: true },
    phone:        { type: String, required: true, trim: true },
    address:      { type: String, required: true, trim: true },
    notes:        { type: String, default: '', trim: true },

    location:     { type: locationSchema, default: null },

    items:        { type: [itemSchema], required: true },

    grandTotal:   { type: Number, required: true, min: 0 },

    status: {
      type: String,
      enum: ['pending', 'paid', 'out_for_delivery', 'delivered', 'cancelled'],
      default: 'pending'
    },

    createdAt: { type: Date, default: Date.now }
  },
  { versionKey: false }
);

/* ---------- Auto-compute grandTotal if missing ---------- */
orderSchema.pre('validate', function (next) {
  if (Array.isArray(this.items) && this.items.length > 0) {
    this.grandTotal = this.items.reduce((sum, it) => sum + (it.total || 0), 0);
  }
  next();
});

module.exports = mongoose.model('Order', orderSchema);