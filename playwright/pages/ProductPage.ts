import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { HeaderComponent } from './components/HeaderComponent';

export class ProductPage extends BasePage {
  readonly header: HeaderComponent;
  readonly productTitle: Locator;
  readonly priceTag: Locator;
  /** Stable handle for the main CTA: its label flips between Add to cart / Out of stock. */
  readonly purchaseButton: Locator;
  readonly addToCartButton: Locator;
  readonly outOfStockButton: Locator;
  readonly selectVariantPrompt: Locator;
  private readonly productCards: Locator;
  private readonly productOptions: Locator;
  private selection: { size?: string; color?: string } = {};

  constructor(page: Page) {
    super(page);
    this.header = new HeaderComponent(page);
    // Scoped to the product container: the "related products" cards reuse the same test ids
    const container = page.getByTestId('product-container');
    this.productTitle = container.getByTestId('product-title');
    this.priceTag = container.getByTestId('product-price').first();
    this.purchaseButton = page.getByTestId('add-product-button');
    this.addToCartButton = page.getByRole('button', { name: /add to cart/i });
    this.outOfStockButton = page.getByRole('button', { name: /out of stock/i });
    this.selectVariantPrompt = page.getByRole('button', { name: /select variant/i });
    this.productCards = page.getByTestId('product-wrapper');
    this.productOptions = page.getByTestId('product-options');
  }

  /** Goes through /vn/store (initialises the region cookie and wakes the Render backend). */
  async openProductFromStore(productName: string): Promise<void> {
    await this.navigateTo('store');
    await this.productCards.filter({ hasText: productName }).first().click();
    await expect(this.productTitle).toHaveText(productName);
  }

  private optionButton(value: string): Locator {
    return this.productOptions.getByRole('button', { name: value, exact: true });
  }

  /** The storefront mirrors the selected variant into the URL as ?v_id=... */
  private variantId(): string | null {
    return new URL(this.page.url()).searchParams.get('v_id');
  }

  /**
   * Clicks an option. Once size AND color are chosen, the page re-renders on the server
   * (?v_id=... round trip, 2-5 s on the cloud backend). Wait for it to finish: otherwise rapid
   * switching queues several of them and the Add to cart request sits behind the queue.
   */
  private async chooseOption(kind: 'size' | 'color', value: string): Promise<void> {
    const changed = this.selection[kind] !== value;
    this.selection[kind] = value;
    const before = this.variantId();
    await this.optionButton(value).click();
    if (changed && this.selection.size && this.selection.color) {
      await expect.poll(() => this.variantId(), { timeout: 30 * 1000 }).not.toBe(before);
    }
  }

  async selectSize(size: string): Promise<void> {
    await this.chooseOption('size', size);
  }

  async selectColor(color: string): Promise<void> {
    await this.chooseOption('color', color);
  }

  /** Waits for the CTA to read "Add to cart" (a valid, in-stock variant is selected). */
  async expectPurchasable(): Promise<void> {
    await expect(this.purchaseButton).toBeEnabled();
    await expect(this.purchaseButton).toHaveText(/add to cart/i);
  }

  /**
   * Clicks "Add to cart" once and waits until the header counter moves.
   * Deliberately no in-page click retry: the button is enabled again as soon as the server action
   * returns, but the header counter refreshes a moment later, so a retry would add the item twice.
   * Dropped requests on the cold backend are covered by Playwright's retries: 1.
   */
  async addToCart(): Promise<void> {
    await this.expectPurchasable();
    await this.purchaseButton.click();
    await expect(this.header.cartLink).toContainText(/\(\s*[1-9]/, { timeout: 45 * 1000 });
  }

  /** Unstocked combination (e.g. L + Burgundy): CTA is disabled and says "Out of stock". */
  async expectVariantUnavailable(): Promise<void> {
    await expect(this.purchaseButton).toBeDisabled();
    await expect(this.outOfStockButton).toBeVisible();
  }

  /** Incomplete selection (e.g. size without color): CTA stays disabled, never "Add to cart". */
  async expectSelectionIncomplete(): Promise<void> {
    await expect(this.purchaseButton).toBeDisabled();
    await expect(this.purchaseButton).not.toHaveText(/add to cart/i);
  }
}