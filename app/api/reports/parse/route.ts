import { NextResponse } from 'next/server';
import { parseReportText } from '@/lib/parseReport';

export const dynamic = 'force-dynamic';

/** POST { text, patientId? } -> structured labs, before anything is saved. */
export async function POST(req: Request) {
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
