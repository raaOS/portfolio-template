import { describe, expect, it } from 'vitest';
import { GET, POST } from './route';

describe('legacy /api/admin/pin', () => {
  it('returns 410 Gone on POST', async () => {
    const response = await POST();
    const body = await response.json();

    expect(response.status).toBe(410);
    expect(body).toEqual({ error: 'Endpoint PIN admin legacy sudah pensiun.' });
  });

  it('returns 410 Gone on GET', async () => {
    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(410);
    expect(body).toEqual({ error: 'Endpoint PIN admin legacy sudah pensiun.' });
  });
});
