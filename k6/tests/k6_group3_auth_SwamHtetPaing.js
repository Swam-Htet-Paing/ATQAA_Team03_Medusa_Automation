import { authFlow } from '../utils/group3_auth_SwamHtetPaing.js';
import { htmlReport } from '../utils/k6-reporter.js';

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

export default function () {
  authFlow(__VU, __ITER);
}

export function handleSummary(data) {
  return {
    'k6/reports/7_group3_auth_SwamHtetPaing.html': htmlReport(data),
  };
}