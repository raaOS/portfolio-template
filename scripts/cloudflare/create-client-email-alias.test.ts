import { describe, expect, it, vi } from 'vitest';
import type { CfApi } from '../onboarding/cf-api';
import {
  createClientEmailAlias,
  findAliasRule,
  parseClientEmailAliasArgs,
  ruleForwardsTo,
  selectVerifiedDestination,
} from './create-client-email-alias';

describe('parseClientEmailAliasArgs', () => {
  it('membentuk alias cf-<slug>@makeitbetter.my.id', () => {
    const parsed = parseClientEmailAliasArgs(['Budi-Pratama']);
    expect(parsed).toEqual({
      ok: true,
      value: {
        slug: 'budi-pratama',
        alias: 'cf-budi-pratama@makeitbetter.my.id',
        to: '',
        help: false,
      },
    });
  });

  it('menerima --to dan menormalkan huruf kecil', () => {
    const parsed = parseClientEmailAliasArgs(['budi', '--to', 'Owner@Gmail.com']);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.to).toBe('owner@gmail.com');
    }
  });

  it('menolak slug kosong, karakter aneh, dan --to tidak valid', () => {
    expect(parseClientEmailAliasArgs([]).ok).toBe(false);
    expect(parseClientEmailAliasArgs(['../rahasia']).ok).toBe(false);
    expect(parseClientEmailAliasArgs(['budi', '--to', 'bukan-email']).ok).toBe(false);
    expect(parseClientEmailAliasArgs(['budi', '--unknown']).ok).toBe(false);
  });

  it('mendukung --help tanpa slug', () => {
    const parsed = parseClientEmailAliasArgs(['--help']);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.value.help).toBe(true);
  });
});

describe('selectVerifiedDestination', () => {
  const verifiedOwner = { email: 'm4keitbetter@gmail.com', verified: '2026-12-19T00:00:00Z' };
  const unverified = { email: 'lain@gmail.com', verified: null };

  it('memilih satu-satunya destination Verified', () => {
    expect(selectVerifiedDestination([verifiedOwner, unverified])).toEqual({
      ok: true,
      email: 'm4keitbetter@gmail.com',
    });
  });

  it('menolak jika tidak ada destination verified', () => {
    const result = selectVerifiedDestination([unverified]);
    expect(result.ok).toBe(false);
  });

  it('mewajibkan --to kalau ada lebih dari satu destination verified', () => {
    const result = selectVerifiedDestination([
      verifiedOwner,
      { email: 'kedua@gmail.com', verified: '2026-12-20T00:00:00Z' },
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('--to');
  });

  it('memvalidasi --to dan menolak destination belum verified', () => {
    expect(selectVerifiedDestination([verifiedOwner], 'm4keitbetter@gmail.com').ok).toBe(true);
    expect(selectVerifiedDestination([verifiedOwner, unverified], 'lain@gmail.com').ok).toBe(false);
    expect(selectVerifiedDestination([verifiedOwner], 'tidak-ada@gmail.com').ok).toBe(false);
  });
});

describe('findAliasRule & ruleForwardsTo', () => {
  const rule = {
    id: 'rule-1',
    enabled: true,
    matchers: [{ type: 'literal', field: 'to', value: 'cf-budi@makeitbetter.my.id' }],
    actions: [{ type: 'forward', value: ['m4keitbetter@gmail.com'] }],
  };

  it('menemukan rule berdasarkan alamat alias', () => {
    expect(findAliasRule([rule], 'CF-BUDI@makeitbetter.my.id')?.id).toBe('rule-1');
    expect(findAliasRule([rule], 'cf-lain@makeitbetter.my.id')).toBeNull();
  });

  it('memeriksa tujuan forward', () => {
    expect(ruleForwardsTo(rule, 'm4keitbetter@gmail.com')).toBe(true);
    expect(ruleForwardsTo(rule, 'lain@gmail.com')).toBe(false);
  });
});

describe('createClientEmailAlias', () => {
  const env = {
    CLOUDFLARE_ACCOUNT_ID: 'acc-1',
    CLOUDFLARE_EMAIL_ROUTING_API_TOKEN: 'token-1',
  } as NodeJS.ProcessEnv;
  const args = {
    slug: 'budi',
    alias: 'cf-budi@makeitbetter.my.id',
    to: '',
    help: false,
  };

  function makeApi(overrides: {
    rules?: unknown[];
    postResult?: unknown;
    status403?: boolean;
  } = {}) {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const api = vi.fn<CfApi>(async (url, _token, init) => {
      calls.push({ url, init });
      if (overrides.status403) {
        return {
          ok: false,
          status: 403,
          data: { success: false, errors: [{ code: 10000, message: 'Authentication error' }] },
        };
      }
      if (url.startsWith('/zones?name=')) {
        return {
          ok: true,
          status: 200,
          data: {
            success: true,
            result: [{ id: 'zone-1', name: 'makeitbetter.my.id', account: { id: 'acc-1' } }],
          },
        };
      }
      if (url.includes('/email/routing/addresses')) {
        return {
          ok: true,
          status: 200,
          data: {
            success: true,
            result: [{ email: 'm4keitbetter@gmail.com', verified: '2026-12-19T00:00:00Z' }],
          },
        };
      }
      if (url.includes('/email/routing/rules') && (!init || !init.method)) {
        return {
          ok: true,
          status: 200,
          data: { success: true, result: overrides.rules || [] },
        };
      }
      if (url.includes('/email/routing/rules') && init?.method === 'POST') {
        return {
          ok: true,
          status: 200,
          data: {
            success: true,
            result: overrides.postResult || { id: 'rule-new' },
          },
        };
      }
      return { ok: false, status: 404, data: { success: false, errors: [] } };
    });
    return { api, calls };
  }

  it('membuat rule forward baru ke destination verified', async () => {
    const { api, calls } = makeApi();
    const result = await createClientEmailAlias(args, { api, env });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.created).toBe(true);
      expect(result.alias).toBe('cf-budi@makeitbetter.my.id');
      expect(result.destination).toBe('m4keitbetter@gmail.com');
    }
    const post = calls.find((call) => call.init?.method === 'POST');
    expect(post?.url).toBe('/zones/zone-1/email/routing/rules');
    expect(JSON.parse(String(post?.init?.body))).toEqual({
      name: 'Alias klien budi',
      enabled: true,
      matchers: [{ type: 'literal', field: 'to', value: 'cf-budi@makeitbetter.my.id' }],
      actions: [{ type: 'forward', value: ['m4keitbetter@gmail.com'] }],
    });
  });

  it('idempoten: alias yang sudah ada tidak dibuat ulang', async () => {
    const { api, calls } = makeApi({
      rules: [
        {
          id: 'rule-lama',
          enabled: true,
          matchers: [{ field: 'to', type: 'literal', value: 'cf-budi@makeitbetter.my.id' }],
          actions: [{ type: 'forward', value: ['m4keitbetter@gmail.com'] }],
        },
      ],
    });
    const result = await createClientEmailAlias(args, { api, env });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.created).toBe(false);
    expect(calls.some((call) => call.init?.method === 'POST')).toBe(false);
  });

  it('menolak alias yang sudah ada tapi forward ke tujuan lain', async () => {
    const { api } = makeApi({
      rules: [
        {
          id: 'rule-lain',
          enabled: true,
          matchers: [{ field: 'to', type: 'literal', value: 'cf-budi@makeitbetter.my.id' }],
          actions: [{ type: 'forward', value: ['orang-lain@gmail.com'] }],
        },
      ],
    });
    const result = await createClientEmailAlias(args, { api, env });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain('tidak forward ke');
  });

  it('memberi pesan izin saat Cloudflare membalas 403', async () => {
    const { api } = makeApi({ status403: true });
    const result = await createClientEmailAlias(args, { api, env });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toContain('HTTP 403');
      expect(result.message).toContain('CLOUDFLARE_EMAIL_ROUTING_API_TOKEN');
    }
  });

  it('menolak jika token belum diisi', async () => {
    const { api } = makeApi();
    const result = await createClientEmailAlias(args, { api, env: {} as NodeJS.ProcessEnv });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain('CLOUDFLARE_EMAIL_ROUTING_API_TOKEN');
  });

  it('membaca rule alias di halaman kedua, bukan hanya 100 rule pertama', async () => {
    const page1 = Array.from({ length: 50 }, (_, index) => ({
      id: `rule-${index}`,
      enabled: true,
      matchers: [{ type: 'literal', field: 'to', value: `cf-lain-${index}@makeitbetter.my.id` }],
      actions: [{ type: 'forward', value: ['m4keitbetter@gmail.com'] }],
    }));
    const api = vi.fn<CfApi>(async (url, _token, init) => {
      if (url.startsWith('/zones?name=')) {
        return {
          ok: true,
          status: 200,
          data: {
            success: true,
            result: [{ id: 'zone-1', name: 'makeitbetter.my.id', account: { id: 'acc-1' } }],
          },
        };
      }
      if (url.includes('/email/routing/addresses')) {
        return {
          ok: true,
          status: 200,
          data: {
            success: true,
            result: [{ email: 'm4keitbetter@gmail.com', verified: '2026-12-19T00:00:00Z' }],
          },
        };
      }
      if (url.includes('/email/routing/rules') && (!init || !init.method)) {
        const page = Number(new URL(`https://api.cloudflare.com${url}`).searchParams.get('page') || '1');
        if (page === 1) {
          return {
            ok: true,
            status: 200,
            data: {
              success: true,
              result: page1,
              result_info: { page: 1, per_page: 50, total_pages: 2 },
            },
          };
        }
        return {
          ok: true,
          status: 200,
          data: {
            success: true,
            result: [
              {
                id: 'rule-budi',
                enabled: true,
                matchers: [{ type: 'literal', field: 'to', value: 'cf-budi@makeitbetter.my.id' }],
                actions: [{ type: 'forward', value: ['m4keitbetter@gmail.com'] }],
              },
            ],
            result_info: { page: 2, per_page: 50, total_pages: 2 },
          },
        };
      }
      return { ok: false, status: 404, data: { success: false, errors: [] } };
    });

    const result = await createClientEmailAlias(args, { api, env });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.created).toBe(false);
    expect(api.mock.calls.some(([url]) => String(url).includes('page=2'))).toBe(true);
  });
});
