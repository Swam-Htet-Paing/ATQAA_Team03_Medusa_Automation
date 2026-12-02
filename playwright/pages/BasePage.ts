import { Page, Locator } from '@playwright/test';

export abstract class BasePage {
  constructor(readonly page: Page) {}

  /**
   * Navigates relative to baseURL. Leading slashes are stripped so the
   * "/vn" region prefix of the baseURL is preserved. Absolute URLs pass through.
   */
  async navigateTo(path: string = ''): Promise<void> {
    await this.page.goto(path.replace(/^\/+/, ''), { waitUntil: 'domcontentloaded' });
  }

  async waitForPageLoaded(): Promise<void> {
    await this.page.waitForLoadState('domcontentloaded');
  }

  /** click() already waits for the element to be visible, stable and enabled. */
  async clickElement(locator: Locator): Promise<void> {
    await locator.click();
  }

  async fillInput(locator: Locator, text: string): Promise<void> {
    await locator.fill(text);
  }
}