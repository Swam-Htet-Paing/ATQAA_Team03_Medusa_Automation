import { test, expect } from '../fixtures/adminProduct.fixture_thutalin';

test.describe('Assignment 4 - Medusa Admin: product catalog & inventory audit', () => {
  test('TC-ADP-01 [Positive]: search the cached product, open it, title & status match API metadata', async ({
    adminProductPage,
    workerContext,
  }) => {
    const { id, title, statusLabel } = workerContext.product;

    // Act
    await adminProductPage.search(title);
    await expect(adminProductPage.getProductRow(title)).toBeVisible({ timeout: 20000 });
    await adminProductPage.openProductFromList(title);

    // Assert
    await expect(adminProductPage.page).toHaveURL(new RegExp(`/app/products/${id}`));
    await expect(adminProductPage.detailHeading).toContainText(title);
    await expect(adminProductPage.getStatusBadge(statusLabel)).toBeVisible();
    await expect(adminProductPage.variantsHeading).toBeVisible();
  });

  test('TC-ADP-02 [Positive]: inventory audit renders stock / reserved quantities for the product', async ({
    adminProductPage,
    workerContext,
  }) => {
    const { sku, title } = workerContext.product;
    test.skip(!sku, 'The sample product has no variant SKU, so its inventory item cannot be searched.');

    // Act: navigate with the shared sidebar component
    await adminProductPage.sidebar.goToInventory();
    await adminProductPage.waitForInventoryLoaded();
    await adminProductPage.search(sku!);

    // Assert
    const row = adminProductPage.getInventoryRow(sku!);
    await expect(row).toBeVisible({ timeout: 20000 });
    await expect(adminProductPage.reservedColumnHeader).toBeVisible();
    await expect(adminProductPage.inStockColumnHeader).toBeVisible();
    // At least "reserved" and "in stock" are numeric cells on that row
    await expect
      .poll(() => adminProductPage.getNumericCells(row).count(), { message: `numeric cells for ${title}` })
      .toBeGreaterThanOrEqual(2);
  });

  test('TC-ADP-03 [Negative]: searching a non-existent keyword shows the empty table state', async ({
    adminProductPage,
  }) => {
    const keyword = `NON_EXISTENT_${Date.now()}`;

    // Act
    await adminProductPage.search(keyword);

    // Assert
    await expect(adminProductPage.emptyState).toBeVisible({ timeout: 20000 });
    await expect(adminProductPage.productRows).toHaveCount(0);
  });
});