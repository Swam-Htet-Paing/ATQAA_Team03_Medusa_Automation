import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { ADMIN_EMAIL, ADMIN_PASSWORD } from '../utils/env';

export class AdminLoginPage extends BasePage {
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly signInButton: Locator;
  readonly dashboardHeading: Locator;
  readonly errorAlert: Locator;

  constructor(page: Page) {
    super(page);
    this.emailInput = page.getByPlaceholder(/email/i).or(page.locator('input[name="email"]'));
    this.passwordInput = page.getByPlaceholder(/password/i).or(page.locator('input[name="password"]'));
    this.signInButton = page.getByRole('button', { name: /sign in|continue|log in/i });
    this.dashboardHeading = page.getByRole('heading', { name: /orders|dashboard/i }).first();
    this.errorAlert = page.getByText(/invalid|incorrect|unauthorized/i).first();
  }

  async gotoAdmin(): Promise<void> {
    await this.navigateTo(''); // admin projects use the Admin Portal baseURL
    await expect(this.emailInput).toBeVisible({ timeout: 45 * 1000 }); // Render cold start
  }

  private async submitCredentials(email: string, password: string): Promise<void> {
    await this.fillInput(this.emailInput, email);
    await this.fillInput(this.passwordInput, password);
    await this.clickElement(this.signInButton);
  }

  async loginAsAdmin(email: string = ADMIN_EMAIL, password: string = ADMIN_PASSWORD): Promise<void> {
    await this.submitCredentials(email, password);
    await expect(this.dashboardHeading).toBeVisible({ timeout: 30 * 1000 });
  }

  async loginWithInvalidCredentials(email: string, password: string): Promise<void> {
    await this.submitCredentials(email, password);
  }

  /** Authentication error is shown and the user is still on /app/login. */
  async expectLoginErrorMessage(): Promise<void> {
    await expect(this.errorAlert).toBeVisible();
    await expect(this.page).toHaveURL(/\/login/);
  }

  /** Unauthenticated access to the orders list must bounce back to the login screen. */
  async expectOrdersBlocked(): Promise<void> {
    await this.navigateTo('orders');
    await expect(this.page).toHaveURL(/\/login/);
    await expect(this.emailInput).toBeVisible();
  }
}
