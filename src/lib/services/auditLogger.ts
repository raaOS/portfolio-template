/**
 * Audit Logger — Mencatat aktivitas admin (login, CRUD, password change) ke D1.
 *
 * Log disimpan di tabel `audit_logs` dengan metadata IP, user-agent, dan timestamp.
 * Kegagalan logging tidak memblokir operasi utama (non-blocking, fire-and-forget).
 *
 * @module auditLogger
 */
import { db } from '@/lib/database';
import { isD1Configured, queryD1 } from '@/lib/cloudflareD1';
import { getClientIP } from '@/lib/security/request';
import type { NextRequest } from 'next/server';

export interface AuditLog {
  id?: string;
  action: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
}

/**
 * Logs an administrative activity to the database.
 * Uses Cloudflare D1 via the database wrapper.
 */
export async function logActivity(
  action: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  try {
    const payload: AuditLog = {
      action,
      metadata,
      timestamp: new Date().toISOString(),
    };

    // push() generates a unique ID and saves the payload
    await db.ref('audit_logs').push(payload);
  } catch (error) {
    console.error('[AuditLogger] Failed to log activity:', error);
  }
}

function getRequestPath(request: Request | NextRequest) {
  const nextUrl = (request as NextRequest).nextUrl;
  if (nextUrl?.pathname) return nextUrl.pathname;

  try {
    return new URL(request.url).pathname;
  } catch {
    return request.url || 'unknown';
  }
}

function getRequestMetadata(request: Request | NextRequest): Record<string, unknown> {
  const ip = getClientIP(request);

  return {
    method: request.method,
    path: getRequestPath(request),
    ip,
    userAgent: request.headers.get('user-agent') || 'unknown',
  };
}

export async function logAdminActivity(
  request: Request | NextRequest,
  action: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  await logActivity(action, {
    category: 'admin',
    ...getRequestMetadata(request),
    ...metadata,
  });
}

/**
 * Pangkas log aktivitas yang sudah kedaluwarsa (> maxAgeDays hari) dan
 * jaga jumlah entri maksimal (maxEntries) agar ukuran payload audit_logs
 * tetap ringkas di D1.
 */
export async function pruneAuditLogs(
  maxAgeDays = 90,
  maxEntries = 1000
): Promise<{ removed: number; remaining: number }> {
  const ref = db.ref('audit_logs');
  const cutoffMs = Date.now() - maxAgeDays * 24 * 60 * 60 * 1000;
  let removed = 0;
  let remaining = 0;

  const txResult = await ref.transaction((current: unknown) => {
    if (!current || typeof current !== 'object' || Array.isArray(current)) {
      removed = 0;
      remaining = 0;
      return undefined;
    }

    const entries = Object.entries(current as Record<string, AuditLog>);
    const fresh = entries.filter(([, entry]) => {
      const ts = Date.parse(entry?.timestamp || '');
      return Number.isNaN(ts) || ts >= cutoffMs;
    });

    fresh.sort(([, a], [, b]) => {
      const ta = Date.parse(a?.timestamp || '') || 0;
      const tb = Date.parse(b?.timestamp || '') || 0;
      return ta - tb;
    });

    const kept = fresh.length > maxEntries ? fresh.slice(fresh.length - maxEntries) : fresh;
    removed = entries.length - kept.length;
    remaining = kept.length;

    if (removed <= 0) {
      return undefined;
    }

    return Object.fromEntries(kept);
  });

  if (!txResult.committed && removed > 0) {
    removed = 0;
  }

  if (isD1Configured()) {
    const cutoffIso = new Date(cutoffMs).toISOString();
    try {
      await queryD1(`DELETE FROM audit_logs WHERE datetime(created_at) < datetime(?)`, [cutoffIso]);
      await queryD1(
        `DELETE FROM audit_logs WHERE id NOT IN (SELECT id FROM audit_logs ORDER BY datetime(created_at) DESC, rowid DESC LIMIT ?)`,
        [maxEntries]
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!/no such table/i.test(msg)) {
        throw err;
      }
    }
  }

  return { removed, remaining };
}
