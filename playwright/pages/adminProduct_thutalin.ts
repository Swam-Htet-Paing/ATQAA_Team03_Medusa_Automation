import { Locator, Page } from '@playwright/test';
import { AdminBasePage } from './AdminBasePage';

/**
 * Assignment 4 - Medusa Admin: product list/detail + inventory list.
 * Extends AdminBasePage (reuses this.sidebar, this.baseUrl). Zero-assertion POM:
 * only action methods + locator getters.
 */
export class AdminProductPage_studentd extends AdminBasePage {
  // --- /app/products (list) ---
  readonly searchInput: Locator;
  readonly productRows: Locator;
  readonly emptyState: Locator;

  // --- /app/products/:id (detail) ---
  readonly detailHeading: Locator;
  readonly variantsHeading: Locator;
  readonly variantsSection: Locator;
  readonly variantRows: Locator;

  // --- /app/inventory (list) ---
  readonly inventoryHeading: Locator;
  readonly inventoryRows: Locator;
  readonly reservedColumnHeader: Locator;
  readonly inStockColumnHeader: Locator;

  constructor(page: Page) {
    super(page);

    this.searchInput = page.getByPlaceholder(/search/i).first();
    this.productRows = page.locator('table tbody tr');
    this.emptyState = page.getByText(/no (results|records|products)/i).first();

    this.detailHeading = page.locator('h1').first();
    this.variantsHeading = page.getByRole('heading', { name: /^variants$/i }).first();
    // Nearest ancestor container that also holds a <table> => the "Variants" card
    this.variantsSection = this.variantsHeading.locator('xpath=ancestor::div[.//table][1]');
    this.variantRows = this.variantsSection.locator('table tbody tr');

    this.inventoryHeading = page.getByRole('heading', { name: /^inventory$/i }).first();
    this.inventoryRows = page.locator('table tbody tr');
    this.reservedColumnHeader = page.getByRole('columnheader', { name: /reserved/i }).first();
    this.inStockColumnHeader = page.getByRole('columnheader', { name: /in stock/i }).first();
  }

  // =========================================================================
  // NAVIGATION
  // =========================================================================

  async gotoProductList(): Promise<void> {
    await this.navigateToAdminPath('/app/products');
    await this.searchInput.waitFor({ state: 'visible', timeout: 30000 });
    await this.productRows.first().waitFor({ state: 'visible', timeout: 30000 });
  }

  /** Wait until the inventory screen finished rendering (after sidebar.goToInventory()). */
  async waitForInventoryLoaded(): Promise<void> {
    await this.page.waitForURL(/\/app\/inventory/, { timeout: 20000 });
    await this.inventoryHeading.waitFor({ state: 'visible', timeout: 20000 });
  }

  // =========================================================================
  // ACTIONS
  // =========================================================================

  /** Type into the list search box (the Admin DataTable debounces and re-queries by itself). */
  async search(keyword: string): Promise<void> {
    await this.searchInput.waitFor({ state: 'visible' });
    await this.searchInput.fill(keyword);
  }

  /** Click the row whose text contains `title` and wait for the detail page heading. */
  async openProductFromList(title: string): Promise<void> {
    const row = this.getProductRow(title);
    await row.waitFor({ state: 'visible', timeout: 20000 });
    await row.click();
    await this.page.waitForURL(/\/app\/products\/prod_/, { timeout: 20000 });
    await this.detailHeading.waitFor({ state: 'visible', timeout: 20000 });
  }

  // =========================================================================
  // LOCATOR GETTERS
  // =========================================================================

  getProductRow(text: string): Locator {
    return this.productRows.filter({ hasText: text }).first();
  }

  /** Status badge ("Published" / "Draft") in the detail page. */
  getStatusBadge(label: string): Locator {
    return this.page.getByText(label, { exact: true }).first();
  }

  getInventoryRow(text: string): Locator {
    return this.inventoryRows.filter({ hasText: text }).first();
  }

  /** Cells of an inventory row whose content is purely numeric (reserved / in stock / available...). */
  getNumericCells(row: Locator): Locator {
    return row.getByRole('cell').filter({ hasText: /^\s*\d+\s*$/ });
  }
}