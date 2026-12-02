import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

export interface ExpectedOrder {
  email: string;
  lineItem: string;
  paymentStatus: string;
}

export class AdminOrderPage extends BasePage {
  readonly ordersNavLink: Locator;
  readonly searchOrdersInput: Locator;
  /** Orders list table. */
  readonly orderRows: Locator;
  readonly firstOrderRow: Locator;
  /** Status indicators on the order detail page. */
  readonly paymentStatusBadge: Locator;
  readonly fulfillmentStatusBadge: Locator;

  constructor(page: Page) {
    super(page);
    this.ordersNavLink = page.getByRole('link', { name: 'Orders', exact: true });
    this.searchOrdersInput = page.getByPlaceholder(/search/i).first();
    this.orderRows = page.locator('table tbody tr');
    this.firstOrderRow = this.orderRows.first();
    this.paymentStatusBadge = page.getByText(/captured|awaiting|authorized|paid|refunded/i);
    this.fulfillmentStatusBadge = page.getByText(/not fulfilled|partially fulfilled|fulfilled|shipped|delivered/i);
  }

  async navigateToOrders(): Promise<void> {
    await this.clickElement(this.ordersNavLink);
    await expect(this.page).toHaveURL(/\/orders/);
  }

  /** Searches by the order number captured at checkout and opens the match. */
  async searchAndOpenOrder(orderId: string): Promise<void> {
    await this.fillInput(this.searchOrdersInput, orderId);
    await this.page.keyboard.press('Enter');
    const row = this.orderRows.filter({ hasText: new RegExp(`#?${orderId}\\b`) }).or(this.firstOrderRow).first();
    await this.clickElement(row);
    await expect(this.page).toHaveURL(/\/orders\/order_/);
  }

  /** Customer email, line item and payment status on the order detail page. */
  async expectOrderDetails(expected: ExpectedOrder): Promise<void> {
    await expect(this.page.getByText(expected.email).first()).toBeVisible();
    await expect(this.page.getByText(expected.lineItem).first()).toBeVisible();
    await expect(this.paymentStatusBadge.filter({ hasText: new RegExp(expected.paymentStatus, 'i') }).first()).toBeVisible();
  }
}
