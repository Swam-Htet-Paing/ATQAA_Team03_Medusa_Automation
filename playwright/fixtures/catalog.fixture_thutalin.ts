import { test as base, expect, request } from '@playwright/test';
import { StoreCatalogPage_studentc } from '../pages/StoreCatalogPage_thutalin';

const BACKEND_URL = (process.env.MEDUSA_BACKEND_URL || 'https://atqaa-medusa-store.onrender.com').replace(/\/$/, '');
const PUBLISHABLE_KEY = process.env.MEDUSA_PUBLISHABLE_KEY;

if (!PUBLISHABLE_KEY) {
    throw new Error('The MEDUSA_PUBLISHABLE_KEY environment variable is missing! Check Codespaces/Actions Secrets.');
}

export interface CategoryMeta {
    id: string;
    name: string;
    handle: string;
    parentId: string | null;
    /** Titles of the products that belong to this category (from the API). */
    productTitles: string[];
}

export interface CatalogMeta {
    countryCode: string;
    totalProducts: number;
    categories: CategoryMeta[];
    /** First TOP-LEVEL category that actually contains products (what the footer links to). */
    activeCategory: CategoryMeta | null;
}

type TestFixtures = {
    storeCatalogPage: StoreCatalogPage_studentc;
};

type WorkerFixtures = {
    catalogMeta: CatalogMeta;
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
    // Worker-scoped: GET /store/product-categories + GET /store/products ONCE per worker.
    catalogMeta: [
        async ({ }, use) => {
            const api = await request.newContext({
                baseURL: BACKEND_URL,
                extraHTTPHeaders: { 'x-publishable-api-key': PUBLISHABLE_KEY! },
            });

            try {
                // Region (for pricing context + country code)
                const regionRes = await api.get('/store/regions');
                if (!regionRes.ok()) throw new Error(`Fetch regions failed (${regionRes.status()})`);
                const { regions } = await regionRes.json();
                const region = regions.find((r: any) => r.countries?.some((c: any) => c.iso_2 === 'vn')) || regions[0];
                const countryCode = region.countries?.find((c: any) => c.iso_2 === 'vn')?.iso_2 || region.countries?.[0]?.iso_2 || 'vn';

                // All products (count only)
                const prodRes = await api.get(`/store/products?region_id=${region.id}&limit=100&fields=id,title`);
                if (!prodRes.ok()) throw new Error(`Fetch products failed (${prodRes.status()}): ${await prodRes.text()}`);
                const { products, count } = await prodRes.json();

                // Categories
                const catRes = await api.get('/store/product-categories?limit=100&fields=id,name,handle,parent_category_id');
                if (!catRes.ok()) throw new Error(`Fetch categories failed (${catRes.status()}): ${await catRes.text()}`);
                const { product_categories } = await catRes.json();

                // Which products live in each category? (one call per category, still only once per worker)
                const categories: CategoryMeta[] = [];
                for (const cat of product_categories || []) {
                    const inCatRes = await api.get(
                        `/store/products?region_id=${region.id}&category_id=${cat.id}&limit=100&fields=id,title`
                    );
                    const inCat = inCatRes.ok() ? (await inCatRes.json()).products || [] : [];
                    categories.push({
                        id: cat.id,
                        name: cat.name,
                        handle: cat.handle,
                        parentId: cat.parent_category_id ?? null,
                        productTitles: inCat.map((p: any) => String(p.title).trim()),
                    });
                }

                const activeCategory =
                    categories.find((c) => c.parentId === null && c.productTitles.length > 0) ??
                    categories.find((c) => c.productTitles.length > 0) ??
                    null;

                await use({
                    countryCode,
                    totalProducts: count ?? (products || []).length,
                    categories,
                    activeCategory,
                });
            } finally {
                await api.dispose();
            }
        },
        { scope: 'worker' },
    ],

    // Test-scoped: fresh page already on /{cc}/store.
    storeCatalogPage: async ({ page, catalogMeta }, use) => {
        const catalogPage = new StoreCatalogPage_studentc(page);
        await catalogPage.openStore(catalogMeta.countryCode);
        await use(catalogPage);
    },
});

export { expect };