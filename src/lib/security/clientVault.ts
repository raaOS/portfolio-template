/**
 * Brankas terenkripsi AES-256-GCM untuk arsip `config.env` klien di R2 owner.
 *
 * Memakai WebCrypto (`globalThis.crypto.subtle`) + `fetch` murni agar jalan
 * identik di Cloudflare Workers (form/bot owner) maupun Node 24 (GitHub Actions
 * / CLI lokal) tanpa dependensi baru.
 *
 * Key objek: `client-vault/<slug>.enc` — otomatis diblokir (404) oleh allowlist
 * proxy R2 publik (`/api/r2/[...key]` dan `workers/r2-public`).
 */

export const CLIENT_VAULT_PREFIX = 'client-vault/';
const VAULT_VERSION = 1;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface ClientVaultRecord {
  slug: string;
  configEnv: Record<string, string>;
  updatedAt: string;
}

export interface ClientVaultEnvelope {
  v: 1;
  alg: 'AES-256-GCM';
  iv: string;
  ct: string;
}

export interface OwnerR2VaultConfig {
  accountId: string;
  bucketName: string;
  apiToken: string;
  masterKey: string;
}

export function assertValidVaultSlug(slug: string): string {
  const normalized = slug.trim();
  if (!SLUG_RE.test(normalized)) {
    throw new Error(`Slug brankas tidak valid: "${slug}".`);
  }
  return normalized;
}

export function buildVaultObjectKey(slug: string): string {
  return `${CLIENT_VAULT_PREFIX}${assertValidVaultSlug(slug)}.enc`;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(raw: string): Uint8Array {
  const binary = atob(raw);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * Parse master key 32 byte (256-bit) dari string hex (64 karakter) atau base64.
 * Fail-closed bila kosong atau panjang byte bukan 32.
 */
export function parseVaultMasterKey(raw: string): Uint8Array {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('CLIENT_VAULT_MASTER_KEY belum dikonfigurasi.');
  }
  let bytes: Uint8Array;
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    bytes = hexToBytes(trimmed);
  } else {
    try {
      bytes = base64ToBytes(trimmed);
    } catch {
      throw new Error('Format CLIENT_VAULT_MASTER_KEY tidak valid (harus 64 hex atau base64 32 byte).');
    }
  }
  if (bytes.length !== 32) {
    throw new Error('CLIENT_VAULT_MASTER_KEY harus tepat 32 byte (256-bit).');
  }
  return bytes;
}

async function importAesKey(masterKey: string, usage: KeyUsage): Promise<CryptoKey> {
  const keyBytes = parseVaultMasterKey(masterKey);
  return globalThis.crypto.subtle.importKey(
    'raw',
    keyBytes.buffer as ArrayBuffer,
    { name: 'AES-GCM' },
    false,
    [usage]
  );
}

/** Enkripsi arsip klien ke amplop JSON terikat AAD slug (anti tukar blob). */
export async function encryptClientVault(
  slug: string,
  record: ClientVaultRecord,
  masterKey: string
): Promise<string> {
  const safeSlug = assertValidVaultSlug(slug);
  const key = await importAesKey(masterKey, 'encrypt');
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const aad = encoder.encode(`client-vault:${safeSlug}`);
  const plaintext = encoder.encode(JSON.stringify({ ...record, slug: safeSlug }));

  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad },
    key,
    plaintext
  );

  const envelope: ClientVaultEnvelope = {
    v: VAULT_VERSION,
    alg: 'AES-256-GCM',
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(encrypted)),
  };
  return JSON.stringify(envelope);
}

/** Dekripsi amplop brankas klien; gagal bila kunci salah, blob diubah, atau slug tertukar. */
export async function decryptClientVault(
  slug: string,
  rawEnvelope: string,
  masterKey: string
): Promise<ClientVaultRecord> {
  const safeSlug = assertValidVaultSlug(slug);
  let envelope: Partial<ClientVaultEnvelope>;
  try {
    envelope = JSON.parse(rawEnvelope) as Partial<ClientVaultEnvelope>;
  } catch {
    throw new Error('Format amplop brankas klien rusak.');
  }
  if (
    envelope.v !== VAULT_VERSION ||
    envelope.alg !== 'AES-256-GCM' ||
    typeof envelope.iv !== 'string' ||
    typeof envelope.ct !== 'string'
  ) {
    throw new Error('Header amplop brankas klien tidak valid.');
  }

  const key = await importAesKey(masterKey, 'decrypt');
  const iv = base64ToBytes(envelope.iv);
  const ct = base64ToBytes(envelope.ct);
  if (iv.length !== 12 || ct.length < 16) {
    throw new Error('IV atau ciphertext brankas klien tidak valid.');
  }
  const aad = encoder.encode(`client-vault:${safeSlug}`);

  let plainBuf: ArrayBuffer;
  try {
    plainBuf = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer, additionalData: aad },
      key,
      ct.buffer as ArrayBuffer
    );
  } catch {
    throw new Error(`Dekripsi brankas klien "${safeSlug}" gagal (kunci salah atau data berubah).`);
  }

  const parsed = JSON.parse(decoder.decode(plainBuf)) as Partial<ClientVaultRecord>;
  if (!parsed || typeof parsed.configEnv !== 'object' || parsed.configEnv === null) {
    throw new Error('Isi brankas klien tidak memiliki configEnv yang valid.');
  }
  return {
    slug: safeSlug,
    configEnv: parsed.configEnv as Record<string, string>,
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
  };
}

function buildR2ObjectUrl(cfg: OwnerR2VaultConfig, slug: string): string {
  const key = buildVaultObjectKey(slug);
  return `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfg.accountId)}/r2/buckets/${encodeURIComponent(cfg.bucketName)}/objects/${key}`;
}

/** Baca & dekripsi brankas klien dari R2 owner lewat Cloudflare API v4. Return `null` bila 404. */
export async function readClientVaultFromR2(
  cfg: OwnerR2VaultConfig,
  slug: string
): Promise<ClientVaultRecord | null> {
  const res = await fetch(buildR2ObjectUrl(cfg, slug), {
    method: 'GET',
    headers: { Authorization: `Bearer ${cfg.apiToken}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Gagal membaca brankas R2 "${slug}" (HTTP ${res.status}).`);
  }
  const raw = await res.text();
  return decryptClientVault(slug, raw, cfg.masterKey);
}

/** Enkripsi & simpan brankas klien ke R2 owner lewat Cloudflare API v4. */
export async function writeClientVaultToR2(
  cfg: OwnerR2VaultConfig,
  slug: string,
  configEnv: Record<string, string>
): Promise<void> {
  const safeSlug = assertValidVaultSlug(slug);
  const body = await encryptClientVault(
    safeSlug,
    { slug: safeSlug, configEnv, updatedAt: new Date().toISOString() },
    cfg.masterKey
  );
  const res = await fetch(buildR2ObjectUrl(cfg, safeSlug), {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${cfg.apiToken}`,
      'Content-Type': 'application/octet-stream',
    },
    body,
  });
  if (!res.ok) {
    throw new Error(`Gagal menyimpan brankas R2 "${safeSlug}" (HTTP ${res.status}).`);
  }
}
