import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const LEGACY_PASSWORD_GONE = {
  error: 'Endpoint legacy sudah pensiun. Gunakan /api/auth/change-password.',
} as const;

export async function GET() {
  return NextResponse.json(LEGACY_PASSWORD_GONE, { status: 410 });
}

export async function POST() {
  return NextResponse.json(LEGACY_PASSWORD_GONE, { status: 410 });
}
