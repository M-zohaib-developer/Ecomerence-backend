/**
 * Checkout options (shipping + payment methods), read from store settings.
 * The server is the source of truth: the checkout page shows these, and
 * placeOrder recomputes the price from them so a client cannot change it.
 *
 * Store-setting keys (all editable in Admin → Store Settings → Checkout):
 *   shippingStandardRate   flat rate for Standard (default 12); free over freeShippingThreshold
 *   shippingStandardNote   optional text under "Standard", e.g. "3–5 business days"
 *   shippingExpressRate    rate for Express; empty or 0 = Express not offered
 *   shippingExpressNote    optional text under "Express"
 *   paymentCodEnabled      Cash on Delivery on/off (default on)
 *   paymentCodNote         text shown when COD is selected
 *   paymentBankEnabled     Bank Transfer on/off (default off)
 *   paymentBankDetails     account details shown to the customer; required for Bank Transfer
 */
const { StoreSetting } = require('../models');

const DEFAULT_STANDARD_RATE = 12;
const DEFAULT_COD_NOTE = 'Pay with cash when your order is delivered.';

const num = (v, fallback) => {
  const n = parseFloat(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};
const bool = (v, fallback) => (v === undefined || v === null || v === '' ? fallback : v === true || v === 'true' || v === '1');

async function getCheckoutOptions() {
  const rows = await StoreSetting.findAll();
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));

  const threshold = num(s.freeShippingThreshold, 100);
  const shippingMethods = [{
    id: 'standard',
    label: 'Standard',
    note: s.shippingStandardNote || '',
    rate: num(s.shippingStandardRate, DEFAULT_STANDARD_RATE),
    freeOver: threshold > 0 ? threshold : null,
  }];
  const expressRate = num(s.shippingExpressRate, 0);
  if (expressRate > 0) {
    shippingMethods.push({
      id: 'express', label: 'Express', note: s.shippingExpressNote || '', rate: expressRate, freeOver: null,
    });
  }

  const paymentMethods = [];
  if (bool(s.paymentCodEnabled, true)) {
    paymentMethods.push({ id: 'cod', label: 'Cash on Delivery (COD)', instructions: s.paymentCodNote || DEFAULT_COD_NOTE });
  }
  if (bool(s.paymentBankEnabled, false) && (s.paymentBankDetails || '').trim()) {
    paymentMethods.push({ id: 'bank_transfer', label: 'Bank Transfer', instructions: s.paymentBankDetails.trim() });
  }

  return { currency: s.storeCurrency || 'USD', shippingMethods, paymentMethods };
}

/** Shipping price of a method for a given subtotal. */
function shippingCost(method, subtotal) {
  return method.freeOver !== null && subtotal >= method.freeOver ? 0 : method.rate;
}

module.exports = { getCheckoutOptions, shippingCost };
