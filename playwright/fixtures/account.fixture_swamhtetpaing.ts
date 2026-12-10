import { test as base, expect } from '@playwright/test';
import { randomBytes } from 'crypto';
import { AccountPage_studenta, RegistrationData } from '../pages/AccountPage_swamhtetpaing';

const COUNTRY_CODE = process.env.MEDUSA_COUNTRY_CODE || 'vn';

/**
 * Passwords are never hardcoded: use E2E_CUSTOMER_PASSWORD when provided,
 * otherwise generate a throw-away one per worker (meets typical complexity rules).
 */
const WORKER_PASSWORD = process.env.E2E_CUSTOMER_PASSWORD || `Pw!${randomBytes(6).toString('hex')}Aa1`;

type TestFixtures = {
  /** Unique customer data for this test (e2e_<timestamp>@testmail.com). */
  customerData: RegistrationData;
  /** Unauthenticated AccountPage (fresh BrowserContext => no cookies). */
  guestAccountPage: AccountPage_studenta;
  /** AccountPage already registered + logged in as `customerData`. */
  registeredCustomerPage: AccountPage_studenta;
};

type WorkerFixtures = {
  countryCode: string;
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  // Worker-scoped: static config resolved once per worker.
  countryCode: [
    async ({}, use) => {
      await use(COUNTRY_CODE);
    },
    { scope: 'worker' },
  ],

  // Test-scoped: a brand-new customer for every test => full data isolation.
  customerData: async ({}, use, testInfo) => {
    await use({
      firstName: 'E2E',
      lastName: `Tester${testInfo.parallelIndex}`,
      email: `e2e_${Date.now()}@testmail.com`,
      password: WORKER_PASSWORD,
      phone: '0901234567',
    });
  },

  guestAccountPage: async ({ page, countryCode }, use) => {
    const accountPage = new AccountPage_studenta(page);
    await accountPage.gotoAccount(countryCode);
    await use(accountPage);
  },

  registeredCustomerPage: async ({ page, countryCode, customerData }, use) => {
    const accountPage = new AccountPage_studenta(page);

    await accountPage.gotoAccount(countryCode);
    await accountPage.openRegisterForm();
    await accountPage.register(customerData);

    // Fail fast with a readable message if the precondition (registration) broke.
    if (await accountPage.registerError.isVisible()) {
      throw new Error(`Fixture registration failed: ${await accountPage.registerError.innerText()}`);
    }

    await use(accountPage);
  },
});

export { expect };
