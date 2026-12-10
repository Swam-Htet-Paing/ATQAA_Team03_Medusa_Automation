// Authentication flow utilities for k6 performance testing against Medusa email/password endpoints.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import papaparse from './papaparse.js';

// Preload customer CSV once per test run so VUs share memory without repeated file I/O.
const customers = new SharedArray('group3_customers', () => {
  try {
    const rawCsv = open('../../data/medusa_synthetic_customers_1k.csv');
    const result = papaparse.parse(rawCsv, { header: true, skipEmptyLines: true });
    if (result.errors && result.errors.length > 0) {
      console.error(`[CSV_WARN] group3_customers had parse issues: ${JSON.stringify(result.errors)}`);
    }
    return result.data || [];
  } catch (error) {
    console.error(`[CSV_ERR] Unable to read medusa_synthetic_customers_1k.csv: ${error.message || error}`);
    return [];
  }
});

// Strip `/store` if present because auth routes 
// in Medusa are mounted at the root server path.
function getServerUrl() {
  const configured = (__ENV.MEDUSA_BACKEND_URL || 'https://atqaa-medusa-store.onrender.com').replace(/\/+$/, '');
  return configured.endsWith('/store') ? configured.slice(0, -6) : configured;
}

// Assemble JSON headers and attach optional publishable key and Bearer JWT token.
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

// Emit structured failure logs whenever a check fails or HTTP status is 4xx/5xx.
function logAuthError(phase, response, passed, contextNote = '') {
  if (!passed || (response && response.status >= 400)) {
    const notePart = contextNote ? ` | note=${contextNote}` : '';
    console.error(
      `[AUTH_ERR][VU:${__VU}][ITER:${__ITER}][${phase}] status=${response ? response.status : 'none'} ` +
      `url=${response ? response.url : 'none'}${notePart} body=${response ? response.body : 'none'}`
    );
  }
}

// Runs one iteration of user registration followed by email/password login.
export function authFlow(vuId, iterId) {
  const serverUrl = getServerUrl();
  const authBase = `${serverUrl}/auth/user/emailpass`;

  // Unique address per VU, iteration, and timestamp prevents collision errors during concurrent runs.
  const uniqueEmail = `perf_${vuId}_${iterId}_${Date.now()}@example.com`;
  const password = __ENV.TEST_USER_PASSWORD || 'PerfTest#2026!';

  // 1) Register account
  const registerRes = http.post(
    `${authBase}/register`,
    JSON.stringify({ email: uniqueEmail, password }),
    {
      headers: getHeaders(),
      tags: { name: 'POST /auth/user/emailpass/register', op_type: 'auth_cpu' },
    }
  );

  const registerOk = check(registerRes, {
    'auth register status is 200 or 201': (r) => r.status === 200 || r.status === 201,
  });
  logAuthError('register', registerRes, registerOk, `email=${uniqueEmail}`);

  sleep(1);

  // 2) Log in with registered credentials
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
  } catch (parseErr) {
    logAuthError('login_parse', loginRes, false, `jsonError=${parseErr.message || parseErr}`);
  }

  const loginOk = check(loginRes, {
    'login status is 200': (r) => r.status === 200,
    'login returns token': () => typeof token === 'string' && token.length > 0,
  });

  if (!token && loginRes.status === 200) {
    logAuthError('login_token', loginRes, false, 'empty or missing token in 200 response');
  } else {
    logAuthError('login', loginRes, loginOk, `email=${uniqueEmail}`);
  }

  sleep(1);
}