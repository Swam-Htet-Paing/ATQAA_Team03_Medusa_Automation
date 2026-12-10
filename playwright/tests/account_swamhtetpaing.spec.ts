import { test, expect } from '../fixtures/account.fixture_swamhtetpaing';

test.describe('Assignment 1 - Customer Account: Registration, Profile & Address Book', () => {
  test('TC-ACC-01 [Positive]: newly registered name and email appear on the Account Overview', async ({
    registeredCustomerPage,
    customerData,
  }) => {
    // Assert: landed on the dashboard, no re-login required
    await expect(registeredCustomerPage.page).toHaveURL(/\/account/);
    await expect(registeredCustomerPage.overviewContainer).toBeVisible();
    await expect(registeredCustomerPage.welcomeMessage).toContainText(customerData.firstName);
    await expect(registeredCustomerPage.customerEmail).toContainText(customerData.email);
  });

  test('TC-ACC-02 [Positive]: a new shipping address is rendered in the saved addresses list', async ({
    registeredCustomerPage,
    countryCode,
  }) => {
    const street = `${Date.now()} Nguyen Hue`;

    // Arrange
    await registeredCustomerPage.gotoAddresses(countryCode);

    // Act
    await registeredCustomerPage.addAddress({
      firstName: 'An',
      lastName: 'Nguyen',
      address1: street,
      postalCode: '70000',
      city: 'Ho Chi Minh',
      countryCode,
      phone: '0901234567',
    });

    // Assert
    await expect(registeredCustomerPage.getAddressCard(street)).toBeVisible({ timeout: 15000 });
    await expect(registeredCustomerPage.getAddressCard(street)).toContainText('Ho Chi Minh');
  });

  test('TC-ACC-03 [Negative]: sign-in with a wrong password shows an error and stays logged out', async ({
    registeredCustomerPage,
    customerData,
  }) => {
    // Arrange: log out the freshly registered customer so the login form is shown again
    await registeredCustomerPage.signOut();

    // Act: valid e-mail, invalid password
    await registeredCustomerPage.signIn(customerData.email, `${customerData.password}_WRONG`);

    // Assert
    await expect(registeredCustomerPage.loginError).toBeVisible();
    await expect(registeredCustomerPage.loginError).toContainText(/invalid|incorrect|password|email/i);
    await expect(registeredCustomerPage.overviewContainer).toBeHidden();
  });

  test('TC-ACC-04 [Boundary]: an anonymous visitor opening /account only sees the login form', async ({
    guestAccountPage,
  }) => {
    await expect(guestAccountPage.loginView).toBeVisible();
    await expect(guestAccountPage.overviewContainer).toBeHidden();
    await expect(guestAccountPage.joinUsButton).toBeVisible();
  });
});
