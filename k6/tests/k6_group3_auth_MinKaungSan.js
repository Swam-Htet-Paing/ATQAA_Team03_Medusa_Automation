// k6 load test scenario definition for Group 3 authentication workflow.
import { authFlow } from '../utils/group3_auth_MinKaungSan.js';
import { htmlReport } from '../utils/k6-reporter.js';

// Load profile: 30s ramp to 10 VUs, 90s hold at 10 VUs, 30s ramp down.
export const options = {
  stages: [
    { duration: '30s', target: 10 },
    { duration: '1m30s', target: 10 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<2500'],
    http_req_failed: ['rate<0.05'],
  },
};

// Default VU entrypoint wrapped to capture unexpected runtime exceptions per iteration.
export default function () {
  try {
    authFlow(__VU, __ITER);
  } catch (err) {
    console.error(`[RUNNER_ERR][Group3][VU:${__VU}][ITER:${__ITER}] ${err.stack || err.message || err}`);
  }
}

// Generates the HTML summary report upon scenario completion.
export function handleSummary(data) {
  const targetReport = 'k6/reports/7_group3_auth_MinKaungSan.html';
  try {
    return {
      [targetReport]: htmlReport(data),
    };
  } catch (err) {
    console.error(`[REPORT_ERR] Failed generating ${targetReport}: ${err.message || err}`);
    return {};
  }
}