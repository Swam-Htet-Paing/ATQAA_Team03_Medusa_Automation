import { Locator, Page } from '@playwright/test';
import { CartPage } from './CartPage';
import { CartItemRowComponent_studentb } from '../components/CartItemRowComponent_minkaungsan';

/** "₫1,200,000" / "$12.50" / "1.200.000 ₫" -> a comparable number. */
export function parseMoney(text: string): number {
  const cleaned = text.replace(/[^\d.,]/g, '');
  // Treat a trailing ".dd" / ",dd" as decimals; everything else is a thousands separator.
  const m = cleaned.match(/^(.*)[.,](\d{2})$/);
  const digits = m ? `${m[1].replace(/[.,]/g, '')}.${m[2]}` : cleaned.replace(/[.,]/g, '');
  return Number(digits);
}

/**
 * Assignment 2 - extends the starter CartPage (keeps proceedToCheckout()),
 * composes CartItemRowComponent_studentb and exposes summary locators.
 * Zero-assertion POM.
 */
export class CartExtendedPage_studentb extends CartPage {
  readonly itemRows: Locator;
  readonly subtotal: Locator;
  readonly total: Locator;
  readonly emptyCartMessage: Locator;

  constructor(page: Page) {
    super(page);
    this.itemRows = page.getByTestId('product-row');
    this.subtotal = page.getByTestId('cart-subtotal');
    this.total = page.getByTestId('cart-total');
    this.emptyCartMessage = page.getByTestId('empty-cart-message');
  }

  /** Open /{cc}/cart and wait for either the item table or the empty state. */
  async openCart(countryCode = 'vn'): Promise<void> {
    await this.navigateTo(`/${countryCode}/cart`);
    await this.itemRows.first().or(this.emptyCartMessage).first().waitFor({ state: 'visible', timeout: 30000 });
  }

  /** Row N as a reusable component. */
  itemRow(index = 0): CartItemRowComponent_studentb {
    return new CartItemRowComponent_studentb(this.page, this.itemRows.nth(index));
  }

  /** Row whose text contains the given product title. */
  itemRowByTitle(title: string): CartItemRowComponent_studentb {
    return new CartItemRowComponent_studentb(this.page, this.itemRows.filter({ hasText: title }).first());
  }

  async getSubtotalText(): Promise<string> {
    return ((await this.subtotal.textContent()) ?? '').trim();
  }

  async getSubtotalValue(): Promise<number> {
    return parseMoney(await this.getSubtotalText());
  }

  async getTotalText(): Promise<string> {
    return ((await this.total.textContent()) ?? '').trim();
  }
}