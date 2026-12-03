import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { htmlReport } from "https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js";

const BASE_URL = 'https://atqaa-medusa-store.onrender.com/store';
const PUBLISHABLE_KEY = 'pk_c6c27bfcd5b891a5cc2f4aec1e85a48a414a1368f4acec3ff7ee4b60dbd1910a';
const VARIANT_ID = 'variant_01M4CX92CRHTENEF0SNNWNR6EF';

const HEADERS = {
  'Content-Type': 'application/json',
  'x-publishable-api-key': PUBLISHABLE_KEY,
};

// Quote-aware CSV line parser (edge-case rows may contain commas or quotes)
function parseLine(line) {
  const cols = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      cols.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur);
  return cols;
}

// Step 2.2: load CSV once, shared across all VUs
const customerData = new SharedArray('customers', function () {
  const raw = open('../data/medusa_loadtest_customers_1000.csv').split(/\r?\n/);
  raw.shift(); // remove header row
  return raw.filter((row) => row.trim().length > 0).map((row) => {
    const cols = parseLine(row);
    return {
      email: cols[0],
      firstName: cols[1],
      lastName: cols[2],
      address: cols[3],
      postalCode: cols[4],
      quantity: parseInt(cols[5]) || 1,
      discountCode: cols[6] || '',
    };
  });
});

// Step 3.1: stages and SLA gates
export const options = {
  stages: [
    { duration: '2m', target: 20 },
    { duration: '5m', target: 50 },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    http_req_failed: ['rate<0.01'],
  },
};

// Step 3.2: chained cart -> line-item flow
export default function () {
  const customer = customerData[Math.floor(Math.random() * customerData.length)];

  const cartRes = http.post(`${BASE_URL}/carts`, JSON.stringify({}), { headers: HEADERS });
  const cartCreated = check(cartRes, {
    'cart created (200/201)': (r) => r.status === 200 || r.status === 201,
  });

  if (cartCreated && cartRes.json('cart.id')) {
    const cartId = cartRes.json('cart.id');
    const payload = JSON.stringify({
      variant_id: VARIANT_ID,
      quantity: customer.quantity > 0 ? customer.quantity : 1,
    });
    const itemRes = http.post(`${BASE_URL}/carts/${cartId}/line-items`, payload, { headers: HEADERS });
    check(itemRes, {
      'item added successfully': (r) => r.status === 200,
    });
  }

  sleep(Math.random() * 2 + 1);
}

export function handleSummary(data) {
  return {
    'k6_performance_report.html': htmlReport(data),
  };
}