import { test, expect } from '../fixtures/cart.fixture_minkaungsan';

test.describe('Assignment 2 - Cart management with hybrid API state seeding', () => {
  test('TC-CART-01 [Positive]: changing quantity 1 -> 2 updates header badge and subtotal', async ({
    seededCartPage,
    seededCart,
  }) => {
    const row = seededCartPage.itemRow(0);

    // Arrange: seeded state is visible in the UI
    await expect(row.title).toContainText(seededCart.productTitle);
    await expect(seededCartPage.header.navCartLink).toContainText('(1)');
    await expect(row.quantitySelect).toHaveValue('1');
    const subtotalBefore = await seededCartPage.getSubtotalValue();
    expect(subtotalBefore).toBeGreaterThan(0);

    // Act
    await row.setQuantity(2);

    // Assert: web-first assertions retry until the server action re-renders the cart
    await expect(row.quantitySelect).toHaveValue('2');
    await expect(seededCartPage.header.navCartLink).toContainText('(2)');
    await expect.poll(() => seededCartPage.getSubtotalValue(), { timeout: 15000 }).toBeCloseTo(subtotalBefore * 2, 2);
  });

  test('TC-CART-02 [Positive]: removing the only item shows the empty cart and Cart (0)', async ({
    seededCartPage,
  }) => {
    // Act
    await seededCartPage.itemRow(0).remove();

    // Assert
    await expect(seededCartPage.emptyCartMessage).toBeVisible({ timeout: 15000 });
    await expect(seededCartPage.itemRows).toHaveCount(0);
    await expect(seededCartPage.header.navCartLink).toContainText('(0)');
  });

  test('TC-CART-03 [Positive]: Checkout hand-off navigates to /checkout?step=address', async ({
    seededCartPage,
    seededCart,
  }) => {
    // Act
    await seededCartPage.proceedToCheckout();

    // Assert
    await expect(seededCartPage.page).toHaveURL(
      new RegExp(`/${seededCart.countryCode}/checkout\\?step=address`),
      { timeout: 20000 }
    );
  });

  test('TC-CART-04 [Boundary]: quantity dropdown starts at 1 and never offers 0', async ({ seededCartPage }) => {
    const options = await seededCartPage.itemRow(0).getQuantityOptions();

    expect(options.length).toBeGreaterThan(1);
    expect(options[0]).toBe('1');
    expect(options).not.toContain('0');
  });
});