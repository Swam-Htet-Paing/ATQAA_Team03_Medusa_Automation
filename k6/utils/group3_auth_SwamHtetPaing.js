import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import papaparse from './papaparse.js';

const customers = new SharedArray('group3_customers', () => {
  const csvText = open('../../data/medusa_synthetic_customers_1k.csv');
  const parsed = papaparse.parse(csvText, { header: true, skipEmptyLines: true });
  return parsed.data || [];
});

function getServerUrl() {
  const raw = (__ENV.MEDUSA_BACKEND_URL || 'https://atqaa-medusa-store.onrender.com').replace(/\/+$/, '');
  return raw.endsWith('/store') ? raw.slice(0, -6) : raw;
}

function getHeaders(token) {
  const headers = { 'Content-Type': 'application/json' };
  if (__ENV.MEDUSA_PUBLISHABLE_KEY) {
    headers['x-publishable-api-key'] = __ENV.MEDUSA_PUBLISHABLE_KEY;
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

function logFailure(step, res, ok) {
  if (!ok || res.status >= 400) {
    console.log(`[VU ${__VU} | ITER ${__ITER}] ${step} failed -> status=${res.status} url=${res.url} body=${res.body}`);
  }
}

export function authFlow(vuId, iterId) {
  const serverUrl = getServerUrl();
  const authBase = `${serverUrl}/auth/user/emailpass`;

  const uniqueEmail = `perf_${vuId}_${iterId}_${Date.now()}@example.com`;
  const password = __ENV.TEST_USER_PASSWORD || 'PerfTest#2026!';

  const authRegisterRes = http.post(
    `${authBase}/register`,
    JSON.stringify({ email: uniqueEmail, password }),
    {
      headers: getHeaders(),
      // supposed to be /store/auth/customer/emailpass/register but it didn't work
      tags: { name: 'POST /auth/user/emailpass/register', op_type: 'auth_cpu' },
    }
  );

  const registerAuthOk = check(authRegisterRes, {
    'auth register status is 200 or 201': (r) => r.status === 200 || r.status === 201,
  });
  logFailure('register', authRegisterRes, registerAuthOk);

  sleep(1);

  const loginRes = http.post(
    authBase,
    JSON.stringify({ email: uniqueEmail, password }),
    {
      headers: getHeaders(),
      tags: { name: 'POST /auth/user/emailpass', op_type: 'auth_cpu' },
    }
  );

  let token = '';
  try {
    token = loginRes.json('token') || '';
  } catch (_) {
    token = '';
  }

  const loginOk = check(loginRes, {
    'login status is 200': (r) => r.status === 200,
    'login returns token': () => typeof token === 'string' && token.length > 0,
  });
  logFailure('login', loginRes, loginOk);

  sleep(1);
}