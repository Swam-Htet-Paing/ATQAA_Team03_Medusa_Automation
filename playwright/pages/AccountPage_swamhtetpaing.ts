import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';

export interface RegistrationData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone?: string;
}

export interface AddressData {
  firstName: string;
  lastName: string;
  address1: string;
  postalCode: string;
  city: string;
  countryCode?: string;
  company?: string;
  phone?: string;
}

/**
 * Assignment 1 - Customer account page object (Storefront).
 * Extends BasePage, so `this.header` / `this.sideMenu` are inherited (no duplicated nav locators).
 * Zero-assertion: synchronisation uses locator.waitFor() / page.waitForURL() only.
 */
export class AccountPage_studenta extends BasePage {
  // --- Login view (/{cc}/account when logged out) ---
  readonly loginView: Locator;
  readonly loginEmailInput: Locator;
  readonly loginPasswordInput: Locator;
  readonly signInButton: Locator;
  readonly loginError: Locator;
  readonly joinUsButton: Locator;

  // --- Register view ---
  readonly registerView: Locator;
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly registerEmailInput: Locator;
  readonly phoneInput: Locator;
  readonly registerPasswordInput: Locator;
  readonly joinButton: Locator;
  readonly registerError: Locator;

  // --- Overview dashboard (/{cc}/account when logged in) ---
  readonly overviewContainer: Locator;
  readonly welcomeMessage: Locator;
  readonly customerEmail: Locator;
  readonly logoutButton: Locator;

  // --- Saved addresses (/{cc}/account/addresses) ---
  readonly addAddressButton: Locator;
  readonly addressCards: Locator;
  readonly addressDialog: Locator;
  readonly addressSaveButton: Locator;
  readonly addressError: Locator;

  constructor(page: Page) {
    super(page);

    // Login
    this.loginView = page.getByTestId('login-page');
    this.loginEmailInput = this.loginView.getByTestId('email-input').or(this.loginView.getByLabel(/^email/i));
    this.loginPasswordInput = this.loginView
      .getByTestId('password-input')
      .or(this.loginView.getByLabel(/^password/i));
    this.signInButton = this.loginView
      .getByTestId('sign-in-button')
      .or(this.loginView.getByRole('button', { name: /^sign in$/i }));
    // NB: Next.js injects an EMPTY role=alert route announcer, so only match alerts that contain text.
    this.loginError = page
      .getByTestId('login-error-message')
      .or(page.locator('[role="alert"]').filter({ hasText: /\S/ }))
      .first();
    this.joinUsButton = this.loginView
      .getByTestId('register-button')
      .or(this.loginView.getByRole('button', { name: /join us/i }));

    // Register
    this.registerView = page.getByTestId('register-page');
    this.firstNameInput = this.registerView
      .getByTestId('first-name-input')
      .or(this.registerView.getByLabel(/first name/i));
    this.lastNameInput = this.registerView
      .getByTestId('last-name-input')
      .or(this.registerView.getByLabel(/last name/i));
    this.registerEmailInput = this.registerView
      .getByTestId('email-input')
      .or(this.registerView.getByLabel(/^email/i));
    this.phoneInput = this.registerView.getByTestId('phone-input').or(this.registerView.getByLabel(/phone/i));
    this.registerPasswordInput = this.registerView
      .getByTestId('password-input')
      .or(this.registerView.getByLabel(/^password/i));
    this.joinButton = this.registerView
      .getByTestId('register-button')
      .or(this.registerView.getByRole('button', { name: /^join$/i }));
    this.registerError = page.getByTestId('register-error');

    // Overview
    this.overviewContainer = page
  .getByTestId('overview-page-wrapper')
  .or(page.getByTestId('welcome-message'))
  .first();
    this.welcomeMessage = page.getByTestId('welcome-message');
    this.customerEmail = page.getByTestId('customer-email');
    // The starter renders a mobile + a desktop nav; only the visible one is clickable.
    this.logoutButton = page.getByTestId('logout-button').locator('visible=true').first();

    // Addresses
    this.addAddressButton = page.getByTestId('add-address-button');
    this.addressCards = page.getByTestId('address-container');
    this.addressDialog = page
  .getByRole('dialog')
  .locator('[id^="headlessui-dialog-panel"]')
  .or(page.getByTestId('add-address-modal'))
  .first();
    this.addressSaveButton = this.addressDialog
      .getByTestId('save-button')
      .or(this.addressDialog.getByRole('button', { name: /^save$/i }));
    this.addressError = this.addressDialog.getByTestId('address-error');
  }

  // =========================================================================
  // NAVIGATION
  // =========================================================================

  /** Open /{cc}/account and wait until either the login form or the overview is rendered. */
  async gotoAccount(countryCode = 'vn'): Promise<void> {
    await this.navigateTo(`/${countryCode}/account`);
    await this.loginView.or(this.overviewContainer).first().waitFor({ state: 'visible', timeout: 30000 });
  }

  /** Reuses the inherited HeaderComponent instead of re-declaring the account link. */
  async openAccountViaHeader(): Promise<void> {
    await this.header.navigateToAccount();
    await this.loginView.or(this.overviewContainer).first().waitFor({ state: 'visible', timeout: 30000 });
  }

  async gotoAddresses(countryCode = 'vn'): Promise<void> {
    await this.navigateTo(`/${countryCode}/account/addresses`);
    await this.addAddressButton.waitFor({ state: 'visible', timeout: 30000 });
  }

  // =========================================================================
  // ACTIONS
  // =========================================================================

  async openRegisterForm(): Promise<void> {
    await this.clickElement(this.joinUsButton);
    await this.registerView.waitFor({ state: 'visible' });
  }

  /**
   * Fill and submit the registration form, then wait for EITHER the dashboard
   * (success) OR the error banner (failure). The spec / fixture decides what to do with the outcome.
   */
  async register(data: RegistrationData): Promise<void> {
    await this.fillInput(this.firstNameInput, data.firstName);
    await this.fillInput(this.lastNameInput, data.lastName);
    await this.fillInput(this.registerEmailInput, data.email);
    if (data.phone) {
      await this.fillInput(this.phoneInput, data.phone);
    }
    await this.fillInput(this.registerPasswordInput, data.password);
    await this.clickElement(this.joinButton);
    await this.overviewContainer.or(this.registerError).first().waitFor({ state: 'visible', timeout: 45000 });
  }

  /** Submit the login form, then wait for the dashboard OR the error banner. */
  async signIn(email: string, password: string): Promise<void> {
    await this.fillInput(this.loginEmailInput, email);
    await this.fillInput(this.loginPasswordInput, password);
    await this.clickElement(this.signInButton);
    await this.overviewContainer.or(this.loginError).first().waitFor({ state: 'visible', timeout: 45000 });
  }

  async signOut(): Promise<void> {
    await this.clickElement(this.logoutButton);
    await this.loginView.waitFor({ state: 'visible', timeout: 30000 });
  }

  /** Open the "Add address" modal, fill it and save. Waits for the modal to close. */
  async addAddress(data: AddressData): Promise<void> {
    await this.clickElement(this.addAddressButton);
    await this.addressDialog.waitFor({ state: 'visible' });

    const dlg = this.addressDialog;
    await dlg.getByTestId('first-name-input').or(dlg.getByLabel(/first name/i)).fill(data.firstName);
    await dlg.getByTestId('last-name-input').or(dlg.getByLabel(/last name/i)).fill(data.lastName);
    if (data.company) {
      await dlg.getByTestId('company-input').or(dlg.getByLabel(/company/i)).fill(data.company);
    }
    await dlg.getByTestId('address-1-input').or(dlg.getByLabel(/^address/i)).first().fill(data.address1);
    await dlg.getByTestId('postal-code-input').or(dlg.getByLabel(/postal code/i)).fill(data.postalCode);
    await dlg.getByTestId('city-input').or(dlg.getByLabel(/^city/i)).fill(data.city);

    const countrySelect = dlg.getByTestId('country-select').or(dlg.locator('select').first());
    if (data.countryCode && (await countrySelect.isVisible().catch(() => false))) {
      await countrySelect.selectOption(data.countryCode);
    }
    if (data.phone) {
      await dlg.getByTestId('phone-input').or(dlg.getByLabel(/phone/i)).fill(data.phone);
    }

    await this.addressSaveButton.click();
    await this.addressDialog.waitFor({ state: 'hidden', timeout: 30000 });
  }

  // =========================================================================
  // LOCATOR GETTERS (specs assert on these)
  // =========================================================================

  /** A saved-address card that contains the given text (street, city, name...). */
  getAddressCard(text: string): Locator {
    return this.addressCards.filter({ hasText: text }).first();
  }
}
