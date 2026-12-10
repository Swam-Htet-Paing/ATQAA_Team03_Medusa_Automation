// k6 load test scenario definition for Group 2 checkout workflow.
import { checkoutFlow } from '../utils/group2_checkout_MinKaungSan.js';
import { htmlReport } from '../utils/k6-reporter.js';

// Load profile: 30s ramp to 15 VUs, 90s steady state at 15 VUs, 
// 30s ramp down.
export const options = {
  stages: [
    { duration: '30s', target: 15 },
    { duration: '1m30s', target: 15 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'],
    http_req_failed: ['rate<0.02'],
  },
};

// Default VU entrypoint with top-level error catching so one bad iteration doesn't crash reporting.
export default function () {
  try {
    checkoutFlow(__VU, __ITER);
  } catch (err) {
    console.error(`[RUNNER_ERR][Group2][VU:${__VU}][ITER:${__ITER}] ${err.stack || err.message || err}`);
  }
}

// Writes summary metrics to an HTML report at test completion.
export function handleSummary(data) {
  const outputFile = 'k6/reports/6_group2_checkout_MinKaungSan.html';
  try {
    return {
      [outputFile]: htmlReport(data),
    };
  } catch (err) {
    console.error(`[REPORT_ERR] Could not build ${outputFile}: ${err.message || err}`);
    return {};
  }
}
