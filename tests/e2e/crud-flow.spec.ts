import { test, expect } from '@playwright/test';

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Urgent2025!';

// Helper: Login to admin via API
async function loginAdmin(page: any, context: any) {
  // Get CSRF token
  const csrfRes = await context.request.get('/api/admin/login');
  const csrfData = await csrfRes.json();
  const csrfToken = csrfData.csrfToken;

  // Login via API with bypass header
  const loginRes = await context.request.post('/api/admin/login', {
    headers: {
      'X-CSRF-Token': csrfToken,
      'X-Test-Bypass': 'true',
    },
    data: {
      password: ADMIN_PASSWORD,
      lat: -6.2088,
      lng: 106.8456,
      accuracy: 10,
    },
  });

  if (!loginRes.ok()) {
    const error = await loginRes.json();
    throw new Error('API login failed: ' + JSON.stringify(error));
  }

  await page.goto('/workspace', { waitUntil: 'domcontentloaded' });
  await expect(page).not.toHaveURL(/\/workspace\/login/);
}

test.describe('Project CRUD Flow (Simplified)', () => {
  test.setTimeout(60000);

  test('should login and access workspace dashboard', async ({ page, context }) => {
    await loginAdmin(page, context);

    // Verify workspace dashboard
    await expect(page).toHaveURL(/\/workspace/);
    await expect(page.locator('body')).toContainText('Workspace');
  });

  test('should navigate through workspace sections', async ({ page, context }) => {
    await loginAdmin(page, context);

    // Navigate to projects (UI is in Indonesian)
    await page.goto('/workspace/projects', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/workspace\/projects/);
    await expect(page.locator('body')).toContainText('Proyek Karya');

    // Navigate to content profile
    await page.goto('/workspace/content/profile', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/workspace\/content\/profile/);

    // Navigate back to workspace dashboard
    await page.goto('/workspace', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/workspace/);
    await expect(page.locator('body')).toContainText('Ramos');
  });
});
