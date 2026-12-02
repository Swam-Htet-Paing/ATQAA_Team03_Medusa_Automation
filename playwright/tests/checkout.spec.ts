import { test, expect, Page } from '@playwright/test';
import { ProductPage } from '../pages/ProductPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage, ShippingDetails } from '../pages/CheckoutPage';
import { saveOrderState } from '../utils/order-state';

const PRODUCT = 'Classic T-Shirt';

// Checkout is the slowest flow against the cold-start Render backend
test.describe.configure({ timeout: 120 * 1000 });

const guestDetails = (): ShippingDetails => ({
  firstName: 'Minh',
  lastName: 'Nguyen',
  address: '123 Nguyen Hue Street',
  postalCode: '70000',
  city: 'Ho Chi Minh City',
  email: `e2e.customer.${Date.now()}@testmail.com`,
});

/** Classic T-Shirt, M / White -> cart -> checkout address step. */
async function reachCheckout(page: Page): Promise<CheckoutPage> {
  const product = new ProductPage(page);
  const cart = new CartPage(page);
  await product.openProductFromStore(PRODUCT);
  await product.selectSize('M');
  await product.selectColor('White');
  await product.addToCart();
  await cart.openCart();
  await cart.proceedToCheckout();
  return new CheckoutPage(page);
}

test.describe('Storefront End-to-End Checkout Suite', () => {
  test('TC07 Complete E2E guest checkout flow -> order confirmation visible', async ({ page, browserName }) => {
    const product = new ProductPage(page);
    const cart = new CartPage(page);
    const checkout = new CheckoutPage(page);
    const customer = guestDetails();

    await product.openProductFromStore(PRODUCT);
    await product.selectSize('M');
    await product.selectColor('White');
    await product.addToCart();

    await cart.openCart();
    await cart.expectItemInCart(PRODUCT);
    await cart.updateItemQuantity(2);
    await cart.proceedToCheckout();

    const orderId = await checkout.completeCheckout(customer);
    await expect(checkout.orderConfirmationHeading).toBeVisible();
    expect(orderId).toBeTruthy();

    // Hand the order over to admin-order.spec.ts (TC11)
    saveOrderState(browserName, { orderId, email: customer.email });
  });
});

test.describe('Checkout validation', () => {
  test('TC08 Missing required shipping fields blocks progression to delivery', async ({ page }) => {
    const checkout = await reachCheckout(page);
    // Email, address and city are left empty
    await checkout.fillGuestShippingAddress({ firstName: 'Minh', lastName: 'Nguyen', postalCode: '70000' });
    await checkout.submitEmptyShippingForm();
    await checkout.expectValidationErrors([checkout.emailInput, checkout.addressInput, checkout.cityInput]);
  });

  test('TC09 Malformed email format triggers a validation error at checkout', async ({ page }) => {
    const checkout = await reachCheckout(page);
    await checkout.fillGuestShippingAddress({ ...guestDetails(), email: 'student-invalid-email' });
    await checkout.continueToDelivery();
    await checkout.expectStillOnAddressStep();
    await checkout.expectFieldInvalid(checkout.emailInput, 'typeMismatch');
  });
});
