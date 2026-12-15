import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const LEGACY_PIN_GONE = {
  error: 'Endpoint PIN admin legacy sudah pensiun.',
} as const;

export async function GET() {
  return NextResponse.json(LEGACY_PIN_GONE, { status: 410 });
}

export async function POST() {
  return NextResponse.json(LEGACY_PIN_GONE, { status: 410 });
}
