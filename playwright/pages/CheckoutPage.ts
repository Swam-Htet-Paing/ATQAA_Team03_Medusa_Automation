import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

export interface ShippingDetails {
  firstName: string;
  lastName: string;
  address: string;
  postalCode: string;
  city: string;
  email: string;
}

export class CheckoutPage extends BasePage {
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly addressInput: Locator;
  readonly postalCodeInput: Locator;
  readonly cityInput: Locator;
  readonly emailInput: Locator;
  /** Every required field of the shipping step, for "submit everything empty" checks. */
  readonly requiredFields: Locator[];
  readonly continueToDeliveryButton: Locator;
  readonly deliveryOptions: Locator;
  readonly continueToPaymentButton: Locator;
  readonly paymentOptions: Locator;
  readonly continueToReviewButton: Locator;
  readonly placeOrderButton: Locator;
  readonly orderConfirmationHeading: Locator;
  readonly orderIdText: Locator;

  constructor(page: Page) {
    super(page);
    this.firstNameInput = page.getByTestId('shipping-first-name-input');
    this.lastNameInput = page.getByTestId('shipping-last-name-input');
    this.addressInput = page.getByTestId('shipping-address-input');
    this.postalCodeInput = page.getByTestId('shipping-postal-code-input');
    this.cityInput = page.getByTestId('shipping-city-input');
    this.emailInput = page.getByTestId('shipping-email-input');
    this.requiredFields = [
      this.emailInput,
      this.firstNameInput,
      this.lastNameInput,
      this.addressInput,
      this.cityInput,
      this.postalCodeInput,
    ];
    this.continueToDeliveryButton = page.getByTestId('submit-address-button');

    this.deliveryOptions = page.getByTestId('delivery-option-radio');
    this.continueToPaymentButton = page.getByTestId('submit-delivery-option-button');

    // Payment methods (e.g. "Manual Payment") are the radios of the only open radiogroup
    this.paymentOptions = page.getByRole('radiogroup').getByRole('radio');
    this.continueToReviewButton = page.getByTestId('submit-payment-button');

    this.placeOrderButton = page.getByTestId('submit-order-button');
    this.orderConfirmationHeading = page.getByRole('heading', { name: /thank you|order was placed/i });
    this.orderIdText = page.getByTestId('order-id');
  }

  /** Fills whichever fields are provided; omitted fields stay empty (used by negative tests). */
  async fillGuestShippingAddress(details: Partial<ShippingDetails>): Promise<void> {
    if (details.firstName !== undefined) await this.fillInput(this.firstNameInput, details.firstName);
    if (details.lastName !== undefined) await this.fillInput(this.lastNameInput, details.lastName);
    if (details.address !== undefined) await this.fillInput(this.addressInput, details.address);
    if (details.postalCode !== undefined) await this.fillInput(this.postalCodeInput, details.postalCode);
    if (details.city !== undefined) await this.fillInput(this.cityInput, details.city);
    if (details.email !== undefined) await this.fillInput(this.emailInput, details.email);
  }

  async continueToDelivery(): Promise<void> {
    await this.clickElement(this.continueToDeliveryButton);
  }

  async submitEmptyShippingForm(): Promise<void> {
    await this.continueToDelivery();
  }

  async selectShippingMethod(): Promise<void> {
    await this.deliveryOptions.first().click();
    await this.continueToPaymentButton.click(); // enabled only once an option is selected
  }

  /**
   * Picks the first payment method and continues.
   * The click can be lost when the checkout re-renders right after the delivery step, so the
   * selection is retried until "Continue to review" becomes enabled (it stays disabled until
   * a method is really selected).
   */
  async selectPaymentMethod(): Promise<void> {
    await expect(async () => {
      await this.paymentOptions.first().click();
      await expect(this.continueToReviewButton).toBeEnabled({ timeout: 3 * 1000 });
    }).toPass({ timeout: 30 * 1000 });
    await this.continueToReviewButton.click();
  }

  /** Places the order, waits for the confirmation page and returns the order number. */
  async placeOrder(): Promise<string> {
    await this.placeOrderButton.click();
    await expect(this.orderConfirmationHeading).toBeVisible({ timeout: 45 * 1000 });
    return (await this.orderIdText.innerText()).trim();
  }

  /** Address -> delivery -> payment -> review -> place order. Returns the order number. */
  async completeCheckout(details: ShippingDetails): Promise<string> {
    await this.fillGuestShippingAddress(details);
    await this.continueToDelivery();
    await this.selectShippingMethod();
    await this.selectPaymentMethod();
    return this.placeOrder();
  }

  // ---- negative-flow assertions ----

  async expectStillOnAddressStep(): Promise<void> {
    await expect(this.page).toHaveURL(/step=address/);
    await expect(this.deliveryOptions).toHaveCount(0);
  }

  /** The browser's HTML5 validation (required / type=email) is what blocks the form. */
  async expectFieldInvalid(field: Locator, reason: 'valueMissing' | 'typeMismatch'): Promise<void> {
    await expect
      .poll(() => field.evaluate((el, r) => (el as HTMLInputElement).validity[r], reason))
      .toBe(true);
  }

  async expectValidationErrors(emptyRequiredFields: Locator[]): Promise<void> {
    await this.expectStillOnAddressStep();
    for (const field of emptyRequiredFields) {
      await this.expectFieldInvalid(field, 'valueMissing');
    }
  }
}