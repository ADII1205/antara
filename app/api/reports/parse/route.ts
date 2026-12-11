import { NextResponse } from 'next/server';
import { parseReportText } from '@/lib/parseReport';
import { checkRateLimit } from '@/lib/rate-limit';
import { clientIp, crossSiteRequest, jsonError, rateLimited } from '@/lib/http';

export const dynamic = 'force-dynamic';

/** POST { text, patientId? } -> structured labs, before anything is saved. */
export async function POST(req: Request) {
  if (crossSiteRequest(req)) return jsonError('Cross-site request rejected.', 403);
  if (!checkRateLimit(`parse:${clientIp(req)}`, 60, 60_000).ok) return rateLimited(30);

  let text = '';
  try {
    const body = (await req.json()) as { text?: string };
    text = body.text ?? '';
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!text.trim()) {
    return NextResponse.json({ error: 'Send { "text": "..." }' }, { status: 400 });
  }

  const parsed = parseReportText(text);
  return NextResponse.json({
    labs: parsed.labs,
    detectedDate: parsed.detectedDate,
    warnings: parsed.warnings,
    count: parsed.labs.length,
  });
}
