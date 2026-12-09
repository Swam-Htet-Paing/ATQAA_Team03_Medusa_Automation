import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import papaparse from './papaparse.js';

const customers = new SharedArray('group2_customers', () => {
  const csvText = open('../../data/medusa_synthetic_customers_1k.csv');
  const parsed = papaparse.parse(csvText, { header: true, skipEmptyLines: true });
  return parsed.data || [];
});

function getBaseUrl() {
  const raw = (__ENV.MEDUSA_BACKEND_URL || 'https://atqaa-medusa-store.onrender.com').replace(/\/+$/, '');
  return raw.endsWith('/store') ? raw : `${raw}/store`;
}

function getHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  if (__ENV.MEDUSA_PUBLISHABLE_KEY) {
    headers['x-publishable-api-key'] = __ENV.MEDUSA_PUBLISHABLE_KEY;
  }
  return headers;
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function checkoutFlow(vuId, iterId) {
  const baseUrl = getBaseUrl();
  const headers = getHeaders();
  const customer = customers.length > 0
    ? customers[(vuId + iterId) % customers.length]
    : { email: `shopper_${vuId}_${iterId}@example.com`, first_name: 'Test', last_name: 'Shopper' };

  // 1. Fetch product variants
  const productsRes = http.get(`${baseUrl}/products?fields=*variants`, {
    headers,
    tags: { name: 'GET /store/products', op_type: 'read' },
  });

  const productsOk = check(productsRes, {
    'products status is 200': (r) => r.status === 200,
  });
  if (!productsOk) {
    sleep(1);
    return;
  }

  let products = [];
  try {
    const body = productsRes.json();
    products = body.products || [];
  } catch (_) {
    products = [];
  }

  const variants = [];
  for (const p of products) {
    if (Array.isArray(p.variants)) {
      for (const v of p.variants) {
        if (v && v.id) variants.push(v.id);
      }
    }
  }

  if (variants.length === 0) {
    sleep(1);
    return;
  }

  // 2. Create cart with customer email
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
    sleep(1);
    return;
  }

  const cartId = createCartRes.json('cart.id') || createCartRes.json('id');
  if (!cartId) {
    sleep(1);
    return;
  }

  // 3. Add multiple items with randomized quantities (1-3)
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
    check(addItemRes, {
      'add line item status is 200 or 201': (r) => r.status === 200 || r.status === 201,
    });
  }

  // 4. Update cart shipping address & email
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
  check(updateCartRes, {
    'update cart status is 200': (r) => r.status === 200,
  });

  // 5. Fetch available shipping options
  const shippingRes = http.get(`${baseUrl}/shipping-options?cart_id=${cartId}`, {
    headers,
    tags: { name: 'GET /store/shipping-options', op_type: 'read' },
  });
  check(shippingRes, {
    'shipping options status is 200': (r) => r.status === 200,
  });

  sleep(1);
}