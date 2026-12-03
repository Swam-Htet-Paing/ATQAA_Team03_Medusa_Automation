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
