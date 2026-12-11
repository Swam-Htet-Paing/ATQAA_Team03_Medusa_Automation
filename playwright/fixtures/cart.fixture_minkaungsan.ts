import { test as base, expect, request, APIRequestContext } from '@playwright/test';
import { CartExtendedPage_studentb } from '../pages/CartExtendedPage_minkaungsan';

const BACKEND_URL = (process.env.MEDUSA_BACKEND_URL || 'https://atqaa-medusa-store.onrender.com').replace(/\/$/, '');
const STOREFRONT_URL = (
  process.env.MEDUSA_STOREFRONT_URL || 'https://atqaa-medusa-storefront.vercel.app'
).replace(/\/$/, '');
const PUBLISHABLE_KEY = process.env.MEDUSA_PUBLISHABLE_KEY;

if (!PUBLISHABLE_KEY) {
  throw new Error('The MEDUSA_PUBLISHABLE_KEY environment variable is missing! Check Codespaces/Actions Secrets.');
}

export interface SeededCart {
  cartId: string;
  countryCode: string;
  productTitle: string;
  quantity: number;
}

/** Static catalog metadata, cached ONCE per worker. */
interface CartWorkerContext {
  regionId: string;
  countryCode: string;
  variantId: string;
  productTitle: string;
}

type TestFixtures = {
  seededCart: SeededCart;
  seededCartPage: CartExtendedPage_studentb;
};

type WorkerFixtures = {
  workerContext: CartWorkerContext;
};

async function createCartWithItem(
  api: APIRequestContext,
  cached: CartWorkerContext,
  quantity = 1
): Promise<SeededCart> {
  const headers = { 'x-publishable-api-key': PUBLISHABLE_KEY!, 'Content-Type': 'application/json' };

  const cartRes = await api.post(`${BACKEND_URL}/store/carts`, { headers, data: { region_id: cached.regionId } });
  if (!cartRes.ok()) {
    throw new Error(`Create cart failed (${cartRes.status()}): ${await cartRes.text()}`);
  }
  const { cart } = await cartRes.json();

  const itemRes = await api.post(`${BACKEND_URL}/store/carts/${cart.id}/line-items`, {
    headers,
    data: { variant_id: cached.variantId, quantity },
  });
  if (!itemRes.ok()) {
    throw new Error(`Add line-item failed (${itemRes.status()}): ${await itemRes.text()}`);
  }

  return { cartId: cart.id, countryCode: cached.countryCode, productTitle: cached.productTitle, quantity };
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  // Worker-scoped: GET /store/regions + GET /store/products once per worker (own APIRequestContext - no { page } allowed here).
  workerContext: [
    async ({}, use) => {
      const api = await request.newContext({
        baseURL: BACKEND_URL,
        extraHTTPHeaders: { 'x-publishable-api-key': PUBLISHABLE_KEY!, 'Content-Type': 'application/json' },
      });

      try {
        const regionRes = await api.get('/store/regions');
        if (!regionRes.ok()) {
          throw new Error(`Fetch regions failed (${regionRes.status()}): ${await regionRes.text()}`);
        }
        const { regions } = await regionRes.json();
        const region = regions.find((r: any) => r.countries?.some((c: any) => c.iso_2 === 'vn')) || regions[0];
        const countryCode = region.countries?.find((c: any) => c.iso_2 === 'vn')?.iso_2 || region.countries?.[0]?.iso_2 || 'vn';

        const prodRes = await api.get(
          `/store/products?region_id=${region.id}&fields=+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder`
        );
        if (!prodRes.ok()) {
          throw new Error(`Fetch products failed (${prodRes.status()}): ${await prodRes.text()}`);
        }
        const { products } = await prodRes.json();

        // Need >= 5 units (or unmanaged / backorder) so changing quantity 1 -> 2 is always possible.
        let variantId = '';
        let productTitle = '';
        for (const product of products || []) {
          const v = (product.variants || []).find(
            (x: any) => !x.manage_inventory || x.allow_backorder || (x.inventory_quantity ?? 0) >= 5
          );
          if (v) {
            variantId = v.id;
            productTitle = product.title;
            break;
          }
        }
        if (!variantId) {
          throw new Error('No in-stock product variant (>= 5 units) found to seed the cart.');
        }

        await use({ regionId: region.id, countryCode, variantId, productTitle });
      } finally {
        await api.dispose();
      }
    },
    { scope: 'worker' },
  ],

  // Test-scoped: one isolated 1-item cart per test (2 API calls thanks to the cached worker data).
  seededCart: async ({ request, workerContext }, use) => {
    await use(await createCartWithItem(request, workerContext, 1));
  },

  // Test-scoped: inject _medusa_cart_id cookie, then open /{cc}/cart already populated.
  seededCartPage: async ({ page, context, seededCart }, use) => {
    await context.addCookies([{ name: '_medusa_cart_id', value: seededCart.cartId, url: STOREFRONT_URL }]);

    const cartPage = new CartExtendedPage_studentb(page);
    await cartPage.openCart(seededCart.countryCode);
    await use(cartPage);
  },
});

export { expect };