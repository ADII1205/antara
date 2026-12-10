import { NextResponse } from 'next/server';
import { getPatient } from '@/lib/store';
import { createShare } from '@/lib/share';

export const dynamic = 'force-dynamic';

/** POST { patientId } -> { token, path } */
export async function POST(req: Request) {
  let patientId = '';
  try {
    const body = (await req.json()) as { patientId?: string };
    patientId = (body.patientId ?? '').trim();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!patientId || !getPatient(patientId)) {
    return NextResponse.json({ error: 'Unknown patient' }, { status: 404 });
  }

  const share = createShare(patientId);
  return NextResponse.json({ token: share.token, path: `/share/${share.token}` });
}
