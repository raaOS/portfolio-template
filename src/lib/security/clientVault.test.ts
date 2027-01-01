import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildVaultObjectKey,
  decryptClientVault,
  encryptClientVault,
  parseVaultMasterKey,
  readClientVaultFromR2,
  writeClientVaultToR2,
} from './clientVault';

const MASTER_KEY_HEX = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const OTHER_KEY_HEX = 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('clientVault', () => {
  it('membangun key prefix client-vault/ dan menolak slug berbahaya', () => {
    expect(buildVaultObjectKey('budi-pratama')).toBe('client-vault/budi-pratama.enc');
    expect(() => buildVaultObjectKey('../etc/passwd')).toThrow(/tidak valid/);
    expect(() => buildVaultObjectKey('Budi')).toThrow(/tidak valid/);
    expect(() => buildVaultObjectKey('')).toThrow(/tidak valid/);
  });

  it('menerima master key 64 hex atau base64 32 byte dan menolak kunci lemah', () => {
    expect(parseVaultMasterKey(MASTER_KEY_HEX)).toHaveLength(32);
    const b64 = Buffer.from(MASTER_KEY_HEX, 'hex').toString('base64');
    expect(parseVaultMasterKey(b64)).toHaveLength(32);

    expect(() => parseVaultMasterKey('')).toThrow(/belum dikonfigurasi/);
    expect(() => parseVaultMasterKey('abc123')).toThrow(/32 byte/);
  });

  it('round-trip enkripsi/dekripsi dengan IV acak setiap panggilan', async () => {
    const record = {
      slug: 'budi-pratama',
      configEnv: {
        CLOUDFLARE_ACCOUNT_ID: 'acc-123',
        CLOUDFLARE_API_TOKEN: 'tok-secret',
        ADMIN_EMAIL: 'budi@gmail.com',
      },
      updatedAt: '2027-01-01T00:00:00.000Z',
    };

    const env1 = await encryptClientVault('budi-pratama', record, MASTER_KEY_HEX);
    const env2 = await encryptClientVault('budi-pratama', record, MASTER_KEY_HEX);

    expect(env1).not.toBe(env2);
    expect(env1).not.toContain('tok-secret');

    const decrypted = await decryptClientVault('budi-pratama', env1, MASTER_KEY_HEX);
    expect(decrypted.configEnv).toEqual(record.configEnv);
    expect(decrypted.slug).toBe('budi-pratama');
  });

  it('menolak dekripsi bila kunci salah, blob diubah, atau slug ditukar (AAD)', async () => {
    const envelope = await encryptClientVault(
      'budi-pratama',
      { slug: 'budi-pratama', configEnv: { TOKEN: 'secret' }, updatedAt: '2027-01-01T00:00:00.000Z' },
      MASTER_KEY_HEX
    );

    await expect(decryptClientVault('budi-pratama', envelope, OTHER_KEY_HEX)).rejects.toThrow(/gagal/);
    await expect(decryptClientVault('siti-art', envelope, MASTER_KEY_HEX)).rejects.toThrow(/gagal/);

    const parsed = JSON.parse(envelope) as { v: number; alg: string; iv: string; ct: string };
    const tampered = JSON.stringify({ ...parsed, ct: `AA${parsed.ct.slice(2)}` });
    await expect(decryptClientVault('budi-pratama', tampered, MASTER_KEY_HEX)).rejects.toThrow(/gagal/);
  });

  it('readClientVaultFromR2 mengembalikan null saat 404 dan dekripsi saat 200', async () => {
    const cfg = {
      accountId: 'owner-acc',
      bucketName: 'portfolio-template-media',
      apiToken: 'owner-tok',
      masterKey: MASTER_KEY_HEX,
    };
    const envelope = await encryptClientVault(
      'budi-site',
      { slug: 'budi-site', configEnv: { CUSTOMER_SLUG: 'budi-site' }, updatedAt: '2027-01-01T00:00:00.000Z' },
      MASTER_KEY_HEX
    );

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({ ok: true, status: 200, text: async () => envelope })
      .mockResolvedValueOnce({ ok: false, status: 403 });
    vi.stubGlobal('fetch', fetchMock);

    await expect(readClientVaultFromR2(cfg, 'budi-site')).resolves.toBeNull();
    const hit = await readClientVaultFromR2(cfg, 'budi-site');
    expect(hit?.configEnv.CUSTOMER_SLUG).toBe('budi-site');
    await expect(readClientVaultFromR2(cfg, 'budi-site')).rejects.toThrow(/HTTP 403/);
  });

  it('writeClientVaultToR2 mengirim PUT terenkripsi ke Cloudflare R2 API v4', async () => {
    const cfg = {
      accountId: 'owner-acc',
      bucketName: 'portfolio-template-media',
      apiToken: 'owner-tok',
      masterKey: MASTER_KEY_HEX,
    };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);

    await writeClientVaultToR2(cfg, 'budi-site', { CLOUDFLARE_API_TOKEN: 'rahasia-klien' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://api.cloudflare.com/client/v4/accounts/owner-acc/r2/buckets/portfolio-template-media/objects/client-vault/budi-site.enc'
    );
    expect(init.method).toBe('PUT');
    expect(String(init.body)).not.toContain('rahasia-klien');

    const decoded = await decryptClientVault('budi-site', String(init.body), MASTER_KEY_HEX);
    expect(decoded.configEnv.CLOUDFLARE_API_TOKEN).toBe('rahasia-klien');
  });
});
