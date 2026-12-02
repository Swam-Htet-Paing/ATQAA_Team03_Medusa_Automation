import { Page, Locator, expect } from '@playwright/test';

/** Storefront header: shared by ProductPage and CartPage so the locator lives in one place. */
export class HeaderComponent {
  readonly cartLink: Locator;

  constructor(private readonly page: Page) {
    this.cartLink = page.getByTestId('nav-cart-link');
  }

  async openCart(): Promise<void> {
    await this.cartLink.click();
    await expect(this.page).toHaveURL(/\/cart/);
  }

  /** Header reads "Cart (n)", where n is the total quantity of items. */
  async expectCartCount(count: number): Promise<void> {
    await expect(this.cartLink).toContainText(`(${count})`);
  }
}
