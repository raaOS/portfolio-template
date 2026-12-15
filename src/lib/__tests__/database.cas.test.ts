import { beforeEach, describe, expect, it, vi } from 'vitest';

const { queryD1Mock, compareAndSetD1ValueMock } = vi.hoisted(() => ({
  queryD1Mock: vi.fn(),
  compareAndSetD1ValueMock: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('@/lib/cloudflareD1', () => ({
  queryD1: queryD1Mock,
  compareAndSetD1Value: compareAndSetD1ValueMock,
  deleteD1Value: vi.fn(),
  getAllD1Values: vi.fn(),
  getD1Value: vi.fn(),
  replaceAllD1Values: vi.fn(),
  setD1Value: vi.fn(),
}));

import { db } from '../database';

describe('database.ts CAS raw JSON & null delete', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('passes raw JSON string as CAS basis for pretty-printed app_kv rows', async () => {
    const rawPretty = '{\n  "count": 1\n}';
    queryD1Mock.mockResolvedValueOnce([{ value: rawPretty }]);
    compareAndSetD1ValueMock.mockResolvedValueOnce(true);

    const result = await db.ref('stats').transaction((curr: { count: number } | null) => ({
      count: (curr?.count ?? 0) + 1,
    }));

    expect(result.committed).toBe(true);
    expect(compareAndSetD1ValueMock).toHaveBeenCalledWith(
      'stats',
      rawPretty,
      { count: 2 },
      { expectedIsRawJson: true }
    );
  });

  it('passes null to compareAndSetD1Value when transaction returns null to delete the row', async () => {
    const rawJson = '{"a":1}';
    queryD1Mock.mockResolvedValueOnce([{ value: rawJson }]);
    compareAndSetD1ValueMock.mockResolvedValueOnce(true);

    const result = await db.ref('ephemeral').transaction(() => null);

    expect(result.committed).toBe(true);
    expect(compareAndSetD1ValueMock).toHaveBeenCalledWith('ephemeral', rawJson, null, {
      expectedIsRawJson: true,
    });
  });
});
