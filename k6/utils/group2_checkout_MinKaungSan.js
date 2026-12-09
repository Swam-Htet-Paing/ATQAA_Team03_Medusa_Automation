// Storefront checkout flow helper: fetches variants, creates cart, adds items, sets address, and checks shipping.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import papaparse from './papaparse.js';

// Load synthetic customer dataset once into shared memory across all VUs.
const customers = new SharedArray('group2_customers', () => {
  try {
    const csvContent = open('../../data/medusa_synthetic_customers_1k.csv');
    const parsed = papaparse.parse(csvContent, { header: true, skipEmptyLines: true });
    if (parsed.errors && parsed.errors.length > 0) {
      console.error(`[CSV_WARN] group2_customers parse issues: ${JSON.stringify(parsed.errors)}`);
    }
    return parsed.data || [];
  } catch (err) {
    console.error(`[CSV_ERR] Failed loading medusa_synthetic_customers_1k.csv: ${err.message || err}`);
    return [];
  }
});

// Ensure base URL ends with `/store` for Medusa Store API calls.
function getBaseUrl() {
  const trimmed = (__ENV.MEDUSA_BACKEND_URL || 'https://atqaa-medusa-store.onrender.com').replace(/\/+$/, '');
  return trimmed.endsWith('/store') ? trimmed : `${trimmed}/store`;
}

// Build headers for Store API calls, attaching publishable API key if configured.
function getHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  if (__ENV.MEDUSA_PUBLISHABLE_KEY) {
    headers['x-publishable-api-key'] = __ENV.MEDUSA_PUBLISHABLE_KEY;
  }
  return headers;
}

// Pick a random integer between `min` and `max` inclusive.
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Log checkout step failures with VU/iteration context, URL, status, and response payload.
function logCheckoutError(step, res, ok, extraInfo = '') {
  if (!ok || (res && res.status >= 400) || extraInfo) {
    const extra = extraInfo ? ` (${extraInfo})` : '';
    console.error(
      `[CHECKOUT_ERR][VU:${__VU}][ITER:${__ITER}][${step}] status=${res ? res.status : 'none'} ` +
      `url=${res ? res.url : 'none'}${extra} body=${res ? res.body : 'none'}`
    );
  }
}

// Executes one full storefront cart & shipping-options preparation flow.
export function checkoutFlow(vuId, iterId) {
  const baseUrl = getBaseUrl();
  const headers = getHeaders();
  const customer = customers.length > 0
    ? customers[(vuId + iterId) % customers.length]
    : { email: `shopper_${vuId}_${iterId}@example.com`, first_name: 'Test', last_name: 'Shopper' };

  // Step 1: Retrieve products with nested variants
  const productsRes = http.get(`${baseUrl}/products?fields=*variants`, {
    headers,
    tags: { name: 'GET /store/products', op_type: 'read' },
  });

  const productsOk = check(productsRes, {
    'products status is 200': (r) => r.status === 200,
  });
  if (!productsOk) {
    logCheckoutError('get_products', productsRes, false);
    sleep(1);
    return;
  }

  let products = [];
  try {
    const payload = productsRes.json();
    products = (payload && Array.isArray(payload.products)) ? payload.products : [];
  } catch (err) {
    logCheckoutError('parse_products', productsRes, false, `jsonError=${err.message || err}`);
    sleep(1);
    return;
  }

  // Collect all valid variant IDs available across returned products
  const variants = [];
  for (const p of products) {
    if (p && Array.isArray(p.variants)) {
      for (const v of p.variants) {
        if (v && v.id) variants.push(v.id);
      }
    }
  }

  if (variants.length === 0) {
    logCheckoutError('no_variants', productsRes, false, `products=${products.length}`);
    sleep(1);
    return;
  }

  // Step 2: Create a new shopping cart associated with customer email
  const createCartRes = http.post(
    `${baseUrl}/carts`,
    JSON.stringify({ email: customer.email }),
    {
      headers,
      tags: { name: 'POST /store/carts', op_type: 'write' },
    }
  );

  const cartOk = check(createCartRes, {
    'create cart status is 200 or 201': (r) => r.status === 200 || r.status === 201,
  });
  if (!cartOk) {
    logCheckoutError('create_cart', createCartRes, false, `email=${customer.email}`);
    sleep(1);
    return;
  }

  let cartId = '';
  try {
    cartId = createCartRes.json('cart.id') || createCartRes.json('id') || '';
  } catch (err) {
    logCheckoutError('parse_cart_id', createCartRes, false, `jsonError=${err.message || err}`);
    sleep(1);
    return;
  }

  if (!cartId) {
    logCheckoutError('missing_cart_id', createCartRes, false, 'cart id missing in response');
    sleep(1);
    return;
  }

  // Step 3: Add 1-2 random variants with random quantities (1-3)
  const itemCount = randomInt(1, Math.min(2, variants.length));
  for (let i = 0; i < itemCount; i++) {
    const variantId = variants[randomInt(0, variants.length - 1)];
    const quantity = randomInt(1, 3);
    const addItemRes = http.post(
      `${baseUrl}/carts/${cartId}/line-items`,
      JSON.stringify({ variant_id: variantId, quantity }),
      {
        headers,
        tags: { name: 'POST /store/carts/:id/line-items', op_type: 'write' },
      }
    );
    const addItemOk = check(addItemRes, {
      'add line item status is 200 or 201': (r) => r.status === 200 || r.status === 201,
    });
    logCheckoutError(`add_line_item_${i + 1}`, addItemRes, addItemOk, `cart=${cartId}, variant=${variantId}, qty=${quantity}`);
  }

  // Step 4: Set customer email and shipping address on the cart
  const updateCartRes = http.post(
    `${baseUrl}/carts/${cartId}`,
    JSON.stringify({
      email: customer.email,
      shipping_address: {
        first_name: customer.first_name || 'Alex',
        last_name: customer.last_name || 'Nguyen',
        address_1: '123 Nguyen Hue',
        city: 'Ho Chi Minh City',
        country_code: 'vn',
        postal_code: '700000',
      },
    }),
    {
      headers,
      tags: { name: 'POST /store/carts/:id', op_type: 'write' },
    }
  );
  const updateCartOk = check(updateCartRes, {
    'update cart status is 200': (r) => r.status === 200,
  });
  logCheckoutError('update_cart', updateCartRes, updateCartOk, `cart=${cartId}`);

  // Step 5: Query shipping options eligible for this cart
  const shippingRes = http.get(`${baseUrl}/shipping-options?cart_id=${cartId}`, {
    headers,
    tags: { name: 'GET /store/shipping-options', op_type: 'read' },
  });
  const shippingOk = check(shippingRes, {
    'shipping options status is 200': (r) => r.status === 200,
  });
  logCheckoutError('get_shipping_options', shippingRes, shippingOk, `cart=${cartId}`);

  sleep(1);
}