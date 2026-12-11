import { Locator, Page } from '@playwright/test';

export type SortOption = 'Latest Arrivals' | 'Price: Low -> High' | 'Price: High -> Low';

const SORT_QUERY: Record<SortOption, string> = {
  'Latest Arrivals': 'created_at',
  'Price: Low -> High': 'price_asc',
  'Price: High -> Low': 'price_desc',
};

/**
 * Assignment 3 - Category navigation links + "Sort By" selector of /{cc}/store.
 * Zero-assertion POM.
 */
export class CatalogFilterComponent_studentc {
  readonly page: Page;
  readonly sortContainer: Locator;

  constructor(page: Page) {
    this.page = page;
    this.sortContainer = page.getByRole('radiogroup').or(page.getByTestId('sort-by-container')).first();
  }

  /** Categories are rendered as links in the storefront footer (data-testid="category-link").
   *  A single category link by its visible name (exact match, case-insensitive). */
  getCategoryLink(name: string): Locator {
    return this.page
      .locator('footer')
      .getByRole('link', { name, exact: true })
      .or(this.page.getByTestId('category-link').filter({ hasText: name }))
      .first();
  }

  /** A single radio option inside the Sort By group. */
  getSortOption(option: SortOption): Locator {
  return this.sortContainer.getByText(option, { exact: true });
}

  /** Click a sort option and wait until the URL carries the matching ?sortBy= value. */
  async selectSort(option: SortOption): Promise<void> {
    await this.sortContainer.waitFor({ state: 'visible', timeout: 20000 });
    await this.getSortOption(option).click();
    await this.page.waitForURL(new RegExp(`sortBy=${SORT_QUERY[option]}`), { timeout: 20000 });
  }

  /** Click a category link (if rendered) and wait for /categories/ route. */
  async selectCategory(name: string): Promise<void> {
    const link = this.getCategoryLink(name);
    await link.waitFor({ state: 'visible', timeout: 20000 });
    await link.click();
    await this.page.waitForURL(/\/categories\//, { timeout: 20000 });
  }

  /** True when a link with that category name is rendered on the current page. */
  async hasCategoryLink(name: string): Promise<boolean> {
    return (await this.getCategoryLink(name).count()) > 0;
  }
}