import { Locator, Page } from '@playwright/test';

/**
 * Assignment 2 - Child component: ONE line item row on /{cc}/cart.
 * Scoped to a parent row Locator (never to the whole page), so it can be
 * instantiated once per row. Zero-assertion POM.
 */
export class CartItemRowComponent_studentb {
  readonly page: Page;
  readonly row: Locator;
  readonly title: Locator;
  readonly unitPrice: Locator;
  readonly lineTotal: Locator;
  readonly quantitySelect: Locator;
  readonly deleteButton: Locator;

  constructor(page: Page, row: Locator) {
    this.page = page;
    this.row = row;

    this.title = row.getByTestId('product-title');
    this.unitPrice = row.getByTestId('product-unit-price');
    this.lineTotal = row.getByTestId('product-price');
    // Medusa starter renders quantity as a native <select data-testid="product-select-button">
    this.quantitySelect = row.getByTestId('product-select-button').or(row.getByRole('combobox')).first();
    this.deleteButton = row
      .getByTestId('product-delete-button')
      .or(
        row
          .getByRole('cell')
          .filter({ has: page.getByRole('combobox') }) // evaluated relative to each cell
          .getByRole('button')
      )
      .first();
  }

  async getTitle(): Promise<string> {
    return ((await this.title.textContent()) ?? '').trim();
  }

  async getUnitPriceText(): Promise<string> {
    return ((await this.unitPrice.first().textContent()) ?? '').trim();
  }

  /**
   * Pick a quantity in the dropdown. No waiting for the cart to re-render here:
   * the spec synchronises with web-first assertions (they auto-retry).
   */
  async setQuantity(quantity: number): Promise<void> {
    await this.quantitySelect.waitFor({ state: 'visible' });
    await this.quantitySelect.selectOption(String(quantity));
  }

  /** All selectable quantities, e.g. ['1','2',...,'10']. */
  /** Selectable quantities only, e.g. ['1','2',...,'10'] (skips the "Select..." placeholder). */
  async getQuantityOptions(): Promise<string[]> {
    const texts = await this.quantitySelect.locator('option').allTextContents();
    return texts.map((t) => t.trim()).filter((t) => /^\d+$/.test(t));
  }

  async remove(): Promise<void> {
    await this.deleteButton.waitFor({ state: 'visible' });
    await this.deleteButton.click();
  }
}