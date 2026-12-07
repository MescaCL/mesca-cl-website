import { test, expect } from '@playwright/test';

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000';

test.describe('Public website', () => {
  test('homepage loads', async ({ page }) => {
    const response = await page.goto(`${BASE}/`);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(/Mesca/);
    const bodyText = await page.locator('body').textContent();
    expect(bodyText).toContain('Mesca');
  });

  test('homepage portrait loads with accessible alternative text', async ({ page }) => {
    await page.goto(`${BASE}/`);
    const portrait = page.locator('img').first();
    await expect(portrait).toBeVisible();
    await expect(portrait).toHaveAttribute('alt', /\S/);
    await expect.poll(() => portrait.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  });

  test('Journey page has a visible, non-empty heading', async ({ page }) => {
    await page.goto(`${BASE}/journey`);
    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toBeVisible();
    await expect(heading).toHaveText(/\S/);
  });

  test('admin dashboard redirects unauthenticated visitors to sign-in', async ({ page }) => {
    await page.goto(`${BASE}/admin`);
    await expect(page).toHaveTitle(/Sign in/);
  });

  test('admin API rejects unauthenticated requests', async ({ request }) => {
    const response = await request.get(`${BASE}/api/admin/profile`);
    expect(response.status()).toBe(401);
  });

  test('about page loads', async ({ page }) => {
    const response = await page.goto(`${BASE}/about`);
    expect(response?.status()).toBe(200);
  });

  test('projects page loads', async ({ page }) => {
    const response = await page.goto(`${BASE}/projects`);
    expect(response?.status()).toBe(200);
  });

  test('newsletter signup is available in the footer', async ({ page }) => {
    await page.goto(`${BASE}/`);
    await expect(page.locator('footer input[type="email"]')).toBeVisible();
  });

  test('public comments endpoint returns approved comments only', async ({ request }) => {
    const response = await request.get(`${BASE}/api/comments?post_id=missing-test-post`);
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ data: [] });
  });

  test('contact page loads', async ({ page }) => {
    const response = await page.goto(`${BASE}/contact`);
    expect(response?.status()).toBe(200);
    await expect(page.getByLabel('Your name')).toBeVisible();
  });

  test('support page loads', async ({ page }) => {
    const response = await page.goto(`${BASE}/support`);
    expect(response?.status()).toBe(200);
  });

  test('unsaved privacy policy stays unpublished', async ({ page }) => {
    const response = await page.goto(`${BASE}/privacy`);
    expect(response?.status()).toBe(404);
  });

  test('unsaved terms stay unpublished', async ({ page }) => {
    const response = await page.goto(`${BASE}/terms`);
    expect(response?.status()).toBe(404);
  });

  test('Books page loads', async ({ page }) => {
    const response = await page.goto(`${BASE}/books`);
    expect(response?.status()).toBe(200);
  });

  test('blog page loads', async ({ page }) => {
    const response = await page.goto(`${BASE}/blog`);
    expect(response?.status()).toBe(200);
  });

  test('journey page loads', async ({ page }) => {
    const response = await page.goto(`${BASE}/journey`);
    expect(response?.status()).toBe(200);
  });

  test('search page loads', async ({ page }) => {
    const response = await page.goto(`${BASE}/search`);
    expect(response?.status()).toBe(200);
  });
});

test.describe('Admin authentication', () => {
  const adminPaths = [
    '/admin/login',
    '/admin',
    '/admin/settings',
    '/admin/projects',
    '/admin/posts',
    '/admin/books',
    '/admin/cms-settings',
    '/admin/nav-items',
    '/admin/media',
    '/admin/messages',
    '/admin/comments',
    '/admin/analytics',
    '/admin/account',
    '/admin/categories',
    '/admin/milestones',
    '/admin/now',
    '/admin/social-links',
    '/admin/newsletter',
  ];

  adminPaths.forEach((path) => {
    test(`${path} loads or redirects appropriately`, async ({ page }) => {
      const response = await page.goto(`${BASE}${path}`);
      if (path === '/admin/login') {
        expect(response?.status()).toBe(200);
        await expect(page.locator('h1')).toContainText('Admin sign in');
        await expect(page.locator('input[type="email"]')).toBeVisible();
        await expect(page.locator('input[type="password"]')).toBeVisible();
        await expect(page.locator('button[type="submit"]')).toBeVisible();
      } else {
        expect(page.url()).toContain('/admin/login');
      }
    });
  });
});