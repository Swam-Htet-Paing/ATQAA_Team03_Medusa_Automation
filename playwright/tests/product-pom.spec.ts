import { test, expect } from '@playwright/test';
import { ProductPage } from '../pages/ProductPage';
import { CartPage } from '../pages/CartPage';

const PRODUCT = 'Classic T-Shirt';
const EXPECTED_PRICE = /₫\s*500,000/;

// Each variant switch triggers a server round trip on the free-tier backend
test.describe.configure({ timeout: 120 * 1000 });

test.describe('Product Detail Page (POM)', () => {
  let product: ProductPage;

  test.beforeEach(async ({ page }) => {
    product = new ProductPage(page);
    await product.openProductFromStore(PRODUCT);
  });

  test('TC01 Product title and pricing render accurately', async () => {
    await expect(product.productTitle).toHaveText(PRODUCT);
    await expect(product.priceTag).toHaveText(EXPECTED_PRICE);
  });

  test('TC02 Select in-stock variant (M, White), add to bag and assert Cart (1)', async ({ page }) => {
    const cart = new CartPage(page);
    await product.selectSize('M');
    await product.selectColor('White');
    await product.addToCart();
    await cart.expectCartCounterOne();
  });

  test('TC03 Dynamic variant switching (S -> L -> M, Black -> White)', async () => {
    await product.selectColor('Black');
    for (const size of ['S', 'L', 'M']) {
      await product.selectSize(size);
      await product.expectPurchasable();
    }
    await product.selectColor('White');
    await product.expectPurchasable();
    await product.addToCart();
    await product.header.expectCartCount(1);
  });

  test('TC04 Added item state synchronizes with the header cart counter', async ({ page }) => {
    const cart = new CartPage(page);
    await product.selectSize('M');
    await product.selectColor('White');
    await product.addToCart();
    await cart.expectCartCounterOne();

    await page.reload(); // the counter must survive a reload (state lives in the cart, not the UI)
    await product.header.expectCartCount(1);

    await cart.openCart();
    await cart.expectItemInCart(PRODUCT);
  });

  test('TC05 Out-of-stock variant guard (L + Burgundy blocks Add to Cart)', async () => {
    // Control: an in-stock combination is purchasable, proving the option clicks register
    await product.selectSize('L');
    await product.selectColor('Black');
    await product.expectPurchasable();

    await product.selectColor('Burgundy');
    await product.expectVariantUnavailable();
    await product.header.expectCartCount(0);
  });

  test('TC06 Incomplete option selection keeps the CTA disabled', async () => {
    await product.expectSelectionIncomplete(); // nothing selected
    await product.selectSize('M'); // size only, no color
    await product.expectSelectionIncomplete();
    await product.header.expectCartCount(0);

    // Control: completing the selection enables the CTA
    await product.selectColor('White');
    await product.expectPurchasable();
  });
});