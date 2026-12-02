import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { HeaderComponent } from './components/HeaderComponent';

export class CartPage extends BasePage {
  readonly header: HeaderComponent;
  /** Mini-cart popover in the header (opens on hover and briefly after an item is added). */
  readonly cartDrawer: Locator;
  /** Header counter when exactly one item is in the cart: "Cart (1)". */
  readonly cartCounterOne: Locator;
  /** "Go to cart" button inside the mini-cart popover. */
  readonly goToCartButton: Locator;
  /** Line items on the /vn/cart page. */
  readonly itemRows: Locator;
  readonly firstItemQuantitySelect: Locator;
  readonly checkoutButton: Locator;

  constructor(page: Page) {
    super(page);
    this.header = new HeaderComponent(page);
    this.cartDrawer = page.getByTestId('nav-cart-dropdown');
    this.cartCounterOne = page.getByText(/Cart\s*\(1\)/i).first();
    this.goToCartButton = page.getByTestId('go-to-cart-button');
    this.itemRows = page.getByTestId('product-row');
    this.firstItemQuantitySelect = this.itemRows.first().getByTestId('product-select-button');
    this.checkoutButton = page.getByTestId('checkout-button');
  }

  /** Opens /vn/cart through the header link. */
  async openCart(): Promise<void> {
    await this.header.openCart();
  }

  /** Alternative route: hover the header cart, then use the mini-cart's "Go to cart" button. */
  async openCartFromDropdown(): Promise<void> {
    await this.header.cartLink.hover();
    await expect(this.cartDrawer).toBeVisible();
    await this.goToCartButton.click();
    await expect(this.page).toHaveURL(/\/cart/);
  }

  async expectCartCounterOne(): Promise<void> {
    await expect(this.cartCounterOne).toBeVisible();
  }

  async expectItemInCart(productName: string): Promise<void> {
    await expect(this.itemRows.filter({ hasText: productName })).toBeVisible();
  }

  /** Changes the quantity of the first line item and waits for the header counter to follow. */
  async updateItemQuantity(quantity: number): Promise<void> {
    await this.firstItemQuantitySelect.selectOption(String(quantity));
    await this.header.expectCartCount(quantity);
  }

  async proceedToCheckout(): Promise<void> {
    await this.checkoutButton.click();
    await expect(this.page).toHaveURL(/\/checkout/);
  }
}
