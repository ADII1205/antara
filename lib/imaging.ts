import type { ImagingFinding, ImagingStudy } from './types';

// ---------------------------------------------------------------------------
// Imaging adapter.
//
// Two modes, chosen by an env var, same return shape:
//
//   1. Demo cache (default) — the curated findings on the study. Deterministic,
//      offline, and it cannot fail during a live demo.
//   2. Live model — if XRAY_SERVICE_URL is set, we POST the study id and take
//      whatever ml/xray_service.py returns (TorchXRayVision weights).
//
// The point of the imaging panel is NOT "pneumonia: 92%". It is change
// detection against the prior film, with an abstain state when the model is
// unsure. That is what a radiologist actually needs and what a clone never
// ships.
// ---------------------------------------------------------------------------

export type ImagingResult = {
  studyId: string;
  title: string;
  modality: string;
  region: string;
  date: string;
  priorDate?: string;
  quality: 'good' | 'limited';
  findings: ImagingFinding[];
  newFindings: ImagingFinding[];
  engine: 'torchxrayvision' | 'demo-cache';
  abstained: boolean;
  disclaimer: string;
  ms: number;
};

const DISCLAIMER =
  'Not a diagnosis. Model output is a prompt for a radiologist, and every box is traceable to a confidence score.';

export async function analyzeStudy(study: ImagingStudy): Promise<ImagingResult> {
  const t0 = Date.now();
  const base = {
    studyId: study.id,
    title: `${study.region} ${study.modality}${study.priorDate ? ' · compared to prior' : ''}`,
    modality: study.modality,
    region: study.region,
    date: study.date,
    priorDate: study.priorDate,
    quality: study.quality,
    disclaimer: DISCLAIMER,
  };

  const url = process.env.XRAY_SERVICE_URL;
  if (url) {
    try {
      const res = await fetch(`${url.replace(/\/$/, '')}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studyId: study.id, imageUrl: study.imageUrl }),
        // Never let a slow model hold the demo hostage.
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          findings: ImagingFinding[];
          quality?: 'good' | 'limited';
        };
        const findings = data.findings ?? [];
        return {
          ...base,
          quality: data.quality ?? base.quality,
          findings,
          newFindings: findings.filter((f) => f.isNew),
          engine: 'torchxrayvision',
          abstained: findings.some((f) => f.confidence < 0.5),
          ms: Date.now() - t0,
        };
      }
    } catch (err) {
      console.warn('[antara] xray sidecar unavailable, using demo cache', err);
    }
  }

  const findings = study.findings;
  return {
    ...base,
    findings,
    newFindings: findings.filter((f) => f.isNew),
    engine: 'demo-cache',
    abstained: findings.some((f) => f.confidence < 0.5),
    ms: Date.now() - t0,
  };
}

export async function analyzePatientImaging(
  studies: ImagingStudy[]
): Promise<ImagingResult[]> {
  const settled = await Promise.allSettled(studies.map(analyzeStudy));
  return settled
    .filter((s): s is PromiseFulfilledResult<ImagingResult> => s.status === 'fulfilled')
    .map((s) => s.value);
}
