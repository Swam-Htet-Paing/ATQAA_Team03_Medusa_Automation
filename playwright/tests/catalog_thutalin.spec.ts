import { test, expect } from '../fixtures/catalog.fixture_thutalin';

const isNonDecreasing = (xs: number[]) => xs.every((x, i) => i === 0 || xs[i - 1] <= x);
const isNonIncreasing = (xs: number[]) => xs.every((x, i) => i === 0 || xs[i - 1] >= x);

test.describe('Assignment 3 - Catalog category filtering & price sorting', () => {
  test('TC-CAT-01 [Positive]: selecting a category routes to /categories/<handle> and filters products', async ({
    storeCatalogPage,
    catalogMeta,
  }) => {
    test.skip(!catalogMeta.activeCategory, 'No top-level category with products exists in the store.');
    const { name, handle, productTitles } = catalogMeta.activeCategory!;

    // Act
    await storeCatalogPage.openCategory(name, handle);

    // Assert: route
    await expect(storeCatalogPage.page).toHaveURL(
      new RegExp(`/${catalogMeta.countryCode}/categories/(?:[^/]+/)*${handle}`)
    );

    // Assert: every rendered card belongs to the category according to the API metadata
    await expect(storeCatalogPage.productCards.first()).toBeVisible();
    await expect
      .poll(async () => {
        const titles = await storeCatalogPage.getVisibleProductTitles();
        return titles.length > 0 && titles.every((t) => productTitles.includes(t));
      })
      .toBe(true);
  });

  test('TC-CAT-02 [Positive]: "Price: Low -> High" lists prices in non-decreasing order', async ({
    storeCatalogPage,
    catalogMeta,
  }) => {
    test.skip(catalogMeta.totalProducts < 2, 'Need at least 2 products to verify sorting.');

    await storeCatalogPage.catalogFilter.selectSort('Price: Low -> High');

    await expect
      .poll(async () => {
        const prices = await storeCatalogPage.getVisiblePrices();
        return prices.length > 1 && isNonDecreasing(prices);
      }, { timeout: 20000 })
      .toBe(true);
  });

  test('TC-CAT-03 [Positive]: "Price: High -> Low" lists prices in non-increasing order', async ({
    storeCatalogPage,
    catalogMeta,
  }) => {
    test.skip(catalogMeta.totalProducts < 2, 'Need at least 2 products to verify sorting.');

    await storeCatalogPage.catalogFilter.selectSort('Price: High -> Low');

    await expect
      .poll(async () => {
        const prices = await storeCatalogPage.getVisiblePrices();
        return prices.length > 1 && isNonIncreasing(prices);
      }, { timeout: 20000 })
      .toBe(true);
  });

  test('TC-CAT-04 [Negative]: a non-existent product handle renders a graceful 404 / not-found UI', async ({
    storeCatalogPage,
    catalogMeta,
  }) => {
    // Act
    await storeCatalogPage.gotoProductHandle(`does-not-exist-${Date.now()}`, catalogMeta.countryCode);

    // Assert: friendly not-found UI, and no product detail was rendered
    await expect(storeCatalogPage.notFoundHeading).toBeVisible({ timeout: 20000 });
    await expect(storeCatalogPage.addToCartButton).toBeHidden();
  });
});