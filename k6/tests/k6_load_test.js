import { check, sleep } from 'k6';
import { htmlReport } from "https://raw.githubusercontent.com/benc-uk/k6-reporter / main / dist / bundle.js";
const BASE_URL = 'https://atqaa-medusa-store.onrender.com/store';
export default function () {
    // Pick random synthetic customer
    const customer = customerData[Math.floor(Math.random() *
        customerData.length)];
    // 1. Create a New Cart
    const cartRes = http.post(`${BASE_URL}/carts`, JSON.stringify({}), {
        headers: { 'Content-Type': 'application/json' },
    });
    const cartCreated = check(cartRes, {
        'cart created (200/201)': (r) => r.status === 200 || r.status === 201,
    });
    // 2. Add Item to Cart using Synthetic Data
    if (cartCreated && cartRes.json('cart.id')) {
        const cartId = cartRes.json('cart.id');
        const payload = JSON.stringify({
            variant_id: 'variant_01H...XYZ', // Provide actual staging variant ID
            quantity: customer.quantity > 0 ? customer.quantity : 1,
        }); const itemRes = http.post(`${BASE_URL}/carts/${cartId}/line-items`, payload,
            {
                headers: { 'Content-Type': 'application/json' },
            });
        check(itemRes, {
            'item added successfully': (r) => r.status === 200,
        });
    }
    // Realistic randomized think-time (1s to 3s)
    sleep(Math.random() * 2 + 1);
}
// 3. Export HTML Performance Report
export function handleSummary(data) {
    return {
        "k6_performance_report.html": htmlReport(data),
    };
}