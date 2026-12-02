import { test, expect } from '@playwright/test';
import { AdminLoginPage } from '../pages/AdminLoginPage';
import { AdminOrderPage } from '../pages/AdminOrderPage';
import { ADMIN_EMAIL } from '../utils/env';
import { loadOrderState } from '../utils/order-state';

test.describe.configure({ timeout: 120 * 1000 });

test.describe('Admin Order Verification Flow', () => {
  test('TC10 Invalid admin credentials show an error and block /app/orders', async ({ page }) => {
    const login = new AdminLoginPage(page);
    await login.gotoAdmin();
    await login.loginWithInvalidCredentials(ADMIN_EMAIL, 'wrong-password-123');
    await login.expectLoginErrorMessage();
    await login.expectOrdersBlocked();
  });

  test('TC11 Valid admin login -> verify newly placed order and payment status', async ({ page, browserName }) => {
    // Written by TC07 in checkout.spec.ts (same browser). The admin project depends on it.
    const order = loadOrderState(browserName);
    if (!order) throw new Error(`No order state for ${browserName}: TC07 (checkout.spec.ts) must pass first.`);

    const login = new AdminLoginPage(page);
    const orders = new AdminOrderPage(page);

    await login.gotoAdmin();
    await login.loginAsAdmin();
    await orders.navigateToOrders();
    await orders.searchAndOpenOrder(order.orderId);
    await orders.expectOrderDetails({ email: order.email, lineItem: 'Classic T-Shirt', paymentStatus: 'Captured' });
  });
});
