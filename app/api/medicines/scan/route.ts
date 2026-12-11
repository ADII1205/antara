import { NextResponse } from 'next/server';
import { matchMedicines, normalizeName } from '@/lib/medicines';
import { checkRateLimit } from '@/lib/rate-limit';
import { clientIp, crossSiteRequest, jsonError, rateLimited } from '@/lib/http';

export const dynamic = 'force-dynamic';

/**
 * POST { text } -> ranked candidate medicines.
 *
 * The client sends raw OCR text from the strip/box, or something the user
 * typed. We return candidates rather than a single answer on purpose: a
 * scanner that silently guesses wrong is worse than one that asks.
 */
export async function POST(req: Request) {
  if (crossSiteRequest(req)) return jsonError('Cross-site request rejected.', 403);
  if (!checkRateLimit(`scan:${clientIp(req)}`, 60, 60_000).ok) return rateLimited(30);

  let text = '';
  try {
    const body = (await req.json()) as { text?: string };
    text = (body.text ?? '').trim();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!text) {
    return NextResponse.json({ error: 'Send { "text": "..." }' }, { status: 400 });
  }

  // Scan each line as well as the whole blob: a photo of a strip usually has
  // the brand on one line and the strength on the next.
  const candidates = new Map<string, ReturnType<typeof matchMedicines>[number]>();
  for (const chunk of [text, ...text.split(/\r?\n/)]) {
    for (const m of matchMedicines(chunk)) {
      const key = `${normalizeName(m.row.brand)}|${m.row.strength}`;
      const existing = candidates.get(key);
      if (!existing || existing.confidence < m.confidence) candidates.set(key, m);
    }
  }

  const ranked = [...candidates.values()]
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 5);

  return NextResponse.json({
    query: text,
    matches: ranked.map((m) => ({
      brand: m.row.brand,
      molecule: m.row.molecule,
      strength: m.row.strength,
      form: m.row.form,
      drugClass: m.row.drugClass,
      confidence: m.confidence,
      matchedOn: m.matchedOn,
    })),
    confident: (ranked[0]?.confidence ?? 0) >= 0.85,
  });
}
