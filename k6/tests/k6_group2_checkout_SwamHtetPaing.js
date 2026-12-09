import { checkoutFlow } from '../utils/group2_checkout_SwamHtetPaing.js';
import { htmlReport } from '../utils/k6-reporter.js';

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

export default function () {
  checkoutFlow(__VU, __ITER);
}

export function handleSummary(data) {
  return {
    'k6/reports/6_group2_checkout_SwamHtetPaing.html': htmlReport(data),
  };
}