import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js';

const BASE_URL = 'https://atqaa-medusa-store.onrender.com/store';
const PUBLISHABLE_KEY = __ENV.PUBLISHABLE_KEY || 'pk_c6c27bfcd5b891a5cc2f4aec1e85a48a414a1368f4acec3ff7ee4b60dbd1910a';

// =========================================================================
// STEP 2.2: Load 1,000 CSV rows into a shared array
// =========================================================================
const customerData = new SharedArray('customers', function () {
  const rawLines = open('../../data/medusa_loadtest_customers_1000.csv').split('\n');
  rawLines.shift(); // Xóa dòng tiêu đề

  return rawLines
    .filter((line) => line.trim().length > 0)
    .map((line) => {
      const cols = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/);
      return {
        email: (cols[0] || '').trim(),
        firstName: (cols[1] || '').trim(),
        lastName: (cols[2] || '').trim(),
        address: (cols[3] || '').replace(/^"|"$/g, '').trim(),
        postalCode: (cols[4] || '').trim(),
        quantity: parseInt(cols[5], 10) || 1,
        discountCode: (cols[6] || '').trim(),
      };
    });
});

// =========================================================================
// STEP 3.1: Load increase/decrease scenario (8 minutes) and SLA threshold
// =========================================================================
export const options = {
  stages: [
    { duration: '2m', target: 20 }, // Giai đoạn 1: Tăng dần lên 20 VUs
    { duration: '5m', target: 50 }, // Giai đoạn 2: Duy trì tải đỉnh 50 VUs
    { duration: '1m', target: 0 },  // Giai đoạn 3: Giảm dần về 0 VUs
  ],
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    http_req_failed: ['rate<0.01'],
  },
};

// =========================================================================
// STEP 3.2: Automatically retrieve the actual variant_id and run the Shopping Cart API chain
// =========================================================================
export function setup() {
  const params = {
    headers: {
      'x-publishable-api-key': PUBLISHABLE_KEY,
      'Content-Type': 'application/json',
    },
  };

  const res = http.get(`${BASE_URL}/products`, params);
  const products = res.json('products') || [];
  let validVariantId = '';

  for (const product of products) {
    if (product.variants && product.variants.length > 0) {
      validVariantId = product.variants[0].id;
      break;
    }
  }
  return { variantId: validVariantId };
}

export default function (data) {
  const customer = customerData[Math.floor(Math.random() * customerData.length)];

  const params = {
    headers: {
      'x-publishable-api-key': PUBLISHABLE_KEY,
      'Content-Type': 'application/json',
    },
    tags: { name: 'POST /store/carts' },
  };

  // 1. Create new cart (POST /store/carts)
  const cartRes = http.post(`${BASE_URL}/carts`, JSON.stringify({}), params);
  const cartCreated = check(cartRes, {
    'cart created (200/201)': (r) => r.status === 200 || r.status === 201,
  });

  if (!cartCreated) {
    console.error(`[CREATE_CART_FAIL] status=${cartRes.status} | body=${cartRes.body}`);
  }

  // 2. Add item into created cart (POST /store/carts/{id}/line-items)
  if (cartCreated && cartRes.json('cart.id') && data.variantId) {
    const cartId = cartRes.json('cart.id');
    const qty = customer.quantity > 0 ? customer.quantity : 1;

    const payload = JSON.stringify({
      variant_id: data.variantId,
      quantity: qty,
    });

    const itemParams = {
      headers: {
        'x-publishable-api-key': PUBLISHABLE_KEY,
        'Content-Type': 'application/json',
      },
      tags: { name: 'POST /store/carts/:id/line-items' },
    };

    const itemRes = http.post(`${BASE_URL}/carts/${cartId}/line-items`, payload, itemParams);

    const itemAdded = check(itemRes, {
      'item added successfully (200)': (r) => r.status === 200 || r.status === 201,
    });

    // Print the detailed reason to the Terminal immediately when the request fails
    if (!itemAdded) {
      console.error(
        `[ADD_ITEM_FAIL] status=${itemRes.status} | variant=${data.variantId} | qty=${qty} | body=${itemRes.body}`
      );
    }
  }

  // Random pause time: 1-3 seconds
  sleep(Math.random() * 2 + 1);
}

// 3. Export the HTML graph report to the k6/ folder
export function handleSummary(data) {
  return {
    'k6_performance_report.html': htmlReport(data),
  };
}