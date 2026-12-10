import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import papaparse from './papaparse.js';

// load customer info
const customers = new SharedArray('group2_customers', () => {
  try {
    const csvContent = open('../../data/medusa_synthetic_customers_1k.csv');
    const parsed = papaparse.parse(csvContent, { header: true, skipEmptyLines: true });
    return parsed.data || [];
  } catch (err) {
    console.error(`[CSV_ERR] Failed loading medusa_synthetic_customers_1k.csv: ${err.message || err}`);
    return [];
  }
});

function getBaseUrl() {
  const trimmed = (__ENV.MEDUSA_BACKEND_URL || 'https://atqaa-medusa-store.onrender.com').replace(/\/+$/, '');
  return trimmed.endsWith('/store') ? trimmed : `${trimmed}/store`;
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

function logCheckoutError(step, res, ok, extraInfo = '') {
  if (!ok || (res && res.status >= 400)) {
    const extra = extraInfo ? ` (${extraInfo})` : '';
    console.error(
      `[CHECKOUT_ERR][VU:${__VU}][ITER:${__ITER}][${step}] status=${res ? res.status : 'none'} ` +
      `url=${res ? res.url : 'none'}${extra} body=${res ? res.body : 'none'}`
    );
  }
}

export function checkoutFlow(vuId, iterId) {
  const baseUrl = getBaseUrl();
  const headers = getHeaders();
  const customer = customers.length > 0
    ? customers[(vuId + iterId) % customers.length]
    : { email: `shopper_${vuId}_${iterId}@example.com`, first_name: 'Test', last_name: 'Shopper' };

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

  const shippingRes = http.get(`${baseUrl}/shipping-options?cart_id=${cartId}`, {
    headers,
    tags: { name: 'GET /store/shipping-options', op_type: 'read' },
  });
  const shippingOk = check(shippingRes, {
    'shipping options status is 200': (r) => r.status === 200,
  });
  if (!shippingOk) {
    logCheckoutError('get_shipping_options', shippingRes, false, `cart=${cartId}`);
    sleep(1);
    return;
  }

  let shippingOptionId = '';
  try {
    const opts = shippingRes.json('shipping_options');
    if (Array.isArray(opts) && opts.length > 0) {
      shippingOptionId = opts[0].id;
    }
  } catch (err) {
    logCheckoutError('parse_shipping_options', shippingRes, false, `jsonError=${err.message || err}`);
    sleep(1);
    return;
  }

  if (!shippingOptionId) {
    logCheckoutError('no_shipping_options', shippingRes, false, `cart=${cartId}`);
    sleep(1);
    return;
  }

  const addShipRes = http.post(
    `${baseUrl}/carts/${cartId}/shipping-methods`,
    JSON.stringify({ option_id: shippingOptionId }),
    {
      headers,
      tags: { name: 'POST /store/carts/:id/shipping-methods', op_type: 'write' },
    }
  );
  const addShipOk = check(addShipRes, {
    'add shipping method status is 200': (r) => r.status === 200,
  });
  if (!addShipOk) {
    logCheckoutError('add_shipping_method', addShipRes, false, `cart=${cartId}`);
    sleep(1);
    return;
  }

  const payColRes = http.post(
    `${baseUrl}/payment-collections`,
    JSON.stringify({ cart_id: cartId }),
    {
      headers,
      tags: { name: 'POST /store/payment-collections', op_type: 'write' },
    }
  );
  const payColOk = check(payColRes, {
    'create payment collection status is 200 or 201': (r) => r.status === 200 || r.status === 201,
  });
  if (!payColOk) {
    logCheckoutError('create_payment_collection', payColRes, false, `cart=${cartId}`);
    sleep(1);
    return;
  }

  let paymentCollectionId = '';
  try {
    paymentCollectionId = payColRes.json('payment_collection.id') || '';
  } catch (err) {
    logCheckoutError('parse_payment_collection', payColRes, false, `jsonError=${err.message || err}`);
    sleep(1);
    return;
  }

  if (!paymentCollectionId) {
    logCheckoutError('missing_payment_collection_id', payColRes, false, `cart=${cartId}`);
    sleep(1);
    return;
  }

  const providerId = __ENV.PAYMENT_PROVIDER_ID || 'pp_system_default';
  const paySessRes = http.post(
    `${baseUrl}/payment-collections/${paymentCollectionId}/payment-sessions`,
    JSON.stringify({ provider_id: providerId }),
    {
      headers,
      tags: { name: 'POST /store/payment-collections/:id/payment-sessions', op_type: 'write' },
    }
  );
  const paySessOk = check(paySessRes, {
    'init payment session status is 200 or 201': (r) => r.status === 200 || r.status === 201,
  });
  if (!paySessOk) {
    logCheckoutError('init_payment_session', paySessRes, false, `cart=${cartId}, provider=${providerId}`);
    sleep(1);
    return;
  }

  const completeRes = http.post(
    `${baseUrl}/carts/${cartId}/complete`,
    null,
    {
      headers,
      tags: { name: 'POST /store/carts/:id/complete', op_type: 'write' },
    }
  );
  const completeOk = check(completeRes, {
    'complete cart status is 200': (r) => r.status === 200,
    'order created': (r) => {
      try {
        return r.json('type') === 'order' && Boolean(r.json('order.id'));
      } catch (_) {
        return false;
      }
    },
  });
  logCheckoutError('complete_cart', completeRes, completeOk, `cart=${cartId}`);

  sleep(1);
}