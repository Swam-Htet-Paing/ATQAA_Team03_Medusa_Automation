import http from "k6/http";
import { check, sleep } from "k6";
// 1. SIMPLE CONFIGURATION: 5 Virtual Users for 20 seconds
export const options = {
  vus: 5,
  duration: "20s",
  thresholds: {
    http_req_duration: ["p(95)<800"], // 95% of requests must respond under 800ms
    http_req_failed: ["rate<0.02"], // Errors must stay below 2%
  },
  stages: [
    { duration: "2m", target: 20 }, // Stage 1: Ramp-up to 20 VUs
    { duration: "5m", target: 50 }, // Stage 2: Sustained peak load at 50 VUs
    { duration: "1m", target: 0 }, // Stage 3: Graceful ramp-down to 0 VUs
  ],
  thresholds: {
    // 95% of requests must complete under 500ms, 99% under 1000ms
    http_req_duration: ["p(95)<500", "p(99)<1000"],
    // Overall HTTP failure rate must remain strictly below 1%
    http_req_failed: ["rate<0.01"],
  },
};
// 2. DEFAULT FUNCTION: Run by each VU in a continuous loop
export default function () {
  const res = http.get(
    "https://atqaa-medusa-store.onrender.com/store/products",
  );
  // Verify HTTP status is 200
  check(res, {
    "status is 200": (r) => r.status === 200,
  });
  // 1-second think-time to simulate human behavior
  sleep(1);
}
