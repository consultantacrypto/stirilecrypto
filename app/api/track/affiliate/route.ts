import { NextResponse } from 'next/server';
import { takeAffiliateEvent } from '@/lib/affiliate-gate';
import { affiliateInsertRow, parseAffiliateEvent } from '@/lib/affiliate-events';
import { affiliateTrackingEnabled } from '@/lib/flags';
import { createServiceClient } from '@/lib/supabase/service';

export const dynamic = 'force-dynamic';

const MAX_BODY_CHARS = 4096;

/**
 * Anonymous affiliate/wallet events. Flag off or missing Supabase env: 204 and no write.
 * Does not read IP, user agent, cookies, or the affiliate URL.
 */
export async function POST(request: Request) {
  if (!affiliateTrackingEnabled()) {
    return noContent();
  }

  const event = parseAffiliateEvent(await readBody(request));
  if (!event) {
    return NextResponse.json({ ok: false }, { status: 400, headers: { 'cache-control': 'no-store' } });
  }

  if (takeAffiliateEvent(event) !== 'insert') {
    return noContent();
  }

  if (!serviceEnvReady()) {
    return noContent();
  }

  try {
    const supabase = createServiceClient();
    const { error } = await supabase.from('sc_affiliate_click_events').insert(affiliateInsertRow(event));
    if (error) console.error('[affiliate-track] insert failed');
  } catch {
    console.error('[affiliate-track] insert failed');
  }

  return noContent();
}

function serviceEnvReady(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

async function readBody(request: Request): Promise<unknown> {
  const declared = Number(request.headers.get('content-length') ?? '');
  if (Number.isFinite(declared) && declared > MAX_BODY_CHARS) return null;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_CHARS) return null;
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function noContent() {
  return new NextResponse(null, { status: 204, headers: { 'cache-control': 'no-store' } });
}
