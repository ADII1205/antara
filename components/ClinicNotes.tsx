'use client';

import { useState } from 'react';

export function ClinicNotes({
  patientId,
  initialNote,
  lastReviewedAt,
}: {
  patientId: string;
  initialNote: string;
  lastReviewedAt: string | null;
}) {
  const [note, setNote] = useState(initialNote);
  const [saved, setSaved] = useState(initialNote);
  const [reviewed, setReviewed] = useState(lastReviewedAt);
  const [busy, setBusy] = useState<'save' | 'review' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function post(type: 'save-note' | 'mark-reviewed', body: Record<string, unknown> = {}) {
    setBusy(type === 'save-note' ? 'save' : 'review');
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/patients/${patientId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, ...body }),
      });
      const data = (await res.json()) as {
        error?: string;
        notice?: string;
        patient?: { lastReviewedAt?: string; clinicianNotes?: string };
      };
      if (!res.ok) {
        setError(data.error ?? 'Could not save.');
        return;
      }
      if (type === 'save-note') {
        setSaved(note);
        setMessage('Prep note saved to the record.');
      } else {
        setReviewed(data.patient?.lastReviewedAt ?? new Date().toISOString());
        setMessage('Visit marked as reviewed.');
      }
    } catch {
      setError('Network error — is the server running?');
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="panel prep-notes no-print">
      <div className="panel-head">
        <div>
          <h2>Prep note</h2>
          <p className="panel-sub">
            Saved against this record, visible to the next clinician who opens it. Not part of the
            patient-facing summary.
          </p>
        </div>
        <span className="chip chip-quiet">
          {reviewed ? `Reviewed ${new Date(reviewed).toISOString().slice(0, 10)}` : 'Not reviewed'}
        </span>
      </div>

      <textarea
        className="input prep-textarea"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={6}
        placeholder="What did you change, what are you watching, what should the next visit pick up?"
      />

      <div className="prep-note-actions">
        <button
          type="button"
          className="btn btn-solid btn-sm"
          onClick={() => post('save-note', { note })}
          disabled={busy !== null || note === saved}
        >
          {busy === 'save' ? 'Saving…' : note === saved ? 'Saved' : 'Save note'}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => post('mark-reviewed')}
          disabled={busy !== null}
        >
          {busy === 'review' ? 'Marking…' : 'Mark visit reviewed'}
        </button>
        {message && <span className="prep-note-msg">{message}</span>}
        {error && <span className="prep-note-err">{error}</span>}
      </div>
    </section>
  );
}
