import { Locator, Page, Response } from '@playwright/test';
import { ProductPage } from './ProductListPage';
import { CatalogFilterComponent_studentc } from '../components/CatalogFilterComponent_thutalin';

/** Strip currency symbols/separators: "₫1,200,000" -> 1200000, "$12.50" -> 1250 (scale is consistent per page). */
export function parsePrice(text: string): number {
  return Number(text.replace(/[^\d]/g, ''));
}

/**
 * Assignment 3 - extends the starter ProductPage (which lives in ProductListPage.ts)
 * with the catalog filter component and data-extraction helpers. Zero-assertion POM.
 */
export class StoreCatalogPage_studentc extends ProductPage {
  readonly catalogFilter: CatalogFilterComponent_studentc;
  readonly productCards: Locator;
  readonly notFoundHeading: Locator;

  constructor(page: Page) {
    super(page);
    this.catalogFilter = new CatalogFilterComponent_studentc(page);
    this.productCards = page.getByTestId('product-wrapper');
    this.notFoundHeading = page
      .getByRole('heading', { name: /not found|404/i })
      .or(page.getByText(/page not found|does not exist|404/i))
      .first();
  }

  /** Open /{cc}/store and wait for the first product card. */
  async openStore(countryCode = 'vn'): Promise<void> {
    await this.openCatalog(countryCode);
    await this.productCards.first().waitFor({ state: 'visible', timeout: 30000 });
  }

  /**
   * Category navigation. Prefers the real footer link (what a user does); when the
   * storefront does not render that category in the footer, opens the route directly.
   */
  async openCategory(name: string, handle: string): Promise<void> {
    if (await this.catalogFilter.hasCategoryLink(name)) {
      await this.catalogFilter.selectCategory(name);
    } else {
      const countryCode = new URL(this.page.url()).pathname.split('/')[1] || 'vn';
      await this.navigateTo(`/${countryCode}/categories/${handle}`);
    }
    await this.productCards.first().waitFor({ state: 'visible', timeout: 30000 });
  }

  /** Navigate to /{cc}/products/{handle}; returns the HTTP response so a spec may inspect status. */
  async gotoProductHandle(handle: string, countryCode = 'vn'): Promise<Response | null> {
    return this.page.goto(`/${countryCode}/products/${handle}`, { waitUntil: 'domcontentloaded' });
  }

  /** Titles of the product cards currently rendered. */
  async getVisibleProductTitles(): Promise<string[]> {
    const titles = await this.productCards.getByTestId('product-title').allTextContents();
    return titles.map((t) => t.trim()).filter(Boolean);
  }

  /** Numeric prices of the product cards currently rendered (card order preserved). */
  async getVisiblePrices(): Promise<number[]> {
  const priceLocator = this.productCards
    .getByTestId('price')
    .or(this.productCards.getByText(/^\s*[$€£₫]\s*[\d.,]+\s*$|^\s*[\d.,]+\s*₫\s*$/));
  const texts = await priceLocator.allTextContents();
  return texts.map(parsePrice).filter((n) => !Number.isNaN(n));
}
}