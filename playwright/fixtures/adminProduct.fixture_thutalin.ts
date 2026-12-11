import { test as base, expect, request, BrowserContextOptions } from '@playwright/test';
import { AdminLoginPage } from '../pages/AdminLoginPage';
import { AdminProductPage_studentd } from '../pages/adminProduct_thutalin';

const BACKEND_URL = (process.env.MEDUSA_BACKEND_URL || 'https://atqaa-medusa-store.onrender.com').replace(/\/$/, '');
const ADMIN_EMAIL = process.env.MEDUSA_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.MEDUSA_ADMIN_PASSWORD;

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  throw new Error('Missing MEDUSA_ADMIN_EMAIL / MEDUSA_ADMIN_PASSWORD environment variables.');
}

/** Sample product resolved through the Admin API (cached once per worker). */
export interface SampleProduct {
  id: string;
  title: string;
  handle: string;
  /** API status in lower case: 'published' | 'draft' | ... */
  status: string;
  /** Label the Admin UI shows for that status, e.g. 'Published'. */
  statusLabel: string;
  /** SKU of a variant that ALSO has an inventory item (so /app/inventory can list it), or null. */
  sku: string | null;
}

interface AdminProductWorkerContext {
  adminToken: string;
  product: SampleProduct;
}

type TestFixtures = {
  adminProductPage: AdminProductPage_studentd;
};

type WorkerFixtures = {
  workerContext: AdminProductWorkerContext;
  adminStorageState: BrowserContextOptions['storageState'];
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const test = base.extend<TestFixtures, WorkerFixtures>({
  // Worker-scoped: Admin JWT + one sample product (title/handle/status/sku) via REST, once per worker.
  workerContext: [
    async ({ }, use) => {
      const api = await request.newContext({
        baseURL: BACKEND_URL,
        extraHTTPHeaders: { 'Content-Type': 'application/json' },
      });

      try {
        // 1) Admin JWT
        const authRes = await api.post('/auth/user/emailpass', {
          data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
        });
        if (!authRes.ok()) {
          throw new Error(`Admin auth failed (${authRes.status()}): ${await authRes.text()}`);
        }
        const { token: adminToken } = await authRes.json();
        const authHeaders = { Authorization: `Bearer ${adminToken}` };

        // 2) Products, including the variant -> inventory-item links
        const prodRes = await api.get(
          '/admin/products?limit=50&fields=id,title,handle,status,*variants,*variants.inventory_items',
          { headers: authHeaders }
        );
        if (!prodRes.ok()) {
          throw new Error(`Fetch admin products failed (${prodRes.status()}): ${await prodRes.text()}`);
        }
        const { products } = await prodRes.json();

        // 3) Inventory items: id -> sku (what /app/inventory displays)
        const invRes = await api.get('/admin/inventory-items?limit=200&fields=id,sku', {
          headers: authHeaders,
        });
        if (!invRes.ok()) {
          throw new Error(`Fetch inventory items failed (${invRes.status()}): ${await invRes.text()}`);
        }
        const { inventory_items } = await invRes.json();
        const skuByInventoryId = new Map<string, string>();
        for (const item of inventory_items || []) {
          if (item.sku) skuByInventoryId.set(item.id, item.sku);
        }

        // 4) Prefer a published product with a variant linked to an inventory item that has a SKU
        const skuFor = (p: any): string | null => {
          for (const v of p.variants || []) {
            for (const link of v.inventory_items || []) {
              const s = skuByInventoryId.get(link.inventory_item_id);
              if (s) return s;
            }
          }
          return null;
        };
        const published = (products || []).filter((p: any) => p.status === 'published');
        const chosen = published.find((p: any) => skuFor(p)) ?? published[0];
        if (!chosen) {
          throw new Error('No published product found in the Admin API to use as test data.');
        }
        const sku: string | null = skuFor(chosen);

        await use({
          adminToken,
          product: {
            id: chosen.id,
            title: chosen.title,
            handle: chosen.handle,
            status: chosen.status,
            statusLabel: capitalize(chosen.status),
            sku,
          },
        });
      } finally {
        await api.dispose();
      }
    },
    { scope: 'worker' },
  ],

  // Worker-scoped: ONE UI login per worker, session kept in RAM (no .auth/ files).
  // Uses { browser } (worker-safe) - never { page } / { context }.
  adminStorageState: [
    async ({ browser }, use) => {
      const context = await browser.newContext();
      const page = await context.newPage();

      try {
        const loginPage = new AdminLoginPage(page);
        await loginPage.goto();
        await loginPage.login(ADMIN_EMAIL!, ADMIN_PASSWORD!);
        await page.waitForURL((url) => url.pathname.startsWith('/app') && !/login/i.test(url.pathname), {
          timeout: 45000,
        });

        await use(await context.storageState());
      } finally {
        await context.close();
      }
    },
    { scope: 'worker' },
  ],

  // Inject the cached session into every test's BrowserContext.
  storageState: async ({ adminStorageState }, use) => {
    await use(adminStorageState);
  },

  // Test-scoped: authenticated Admin page already on /app/products.
  adminProductPage: async ({ page }, use) => {
    const adminProductPage = new AdminProductPage_studentd(page);
    await adminProductPage.gotoProductList();
    await use(adminProductPage);
  },
});

export { expect };