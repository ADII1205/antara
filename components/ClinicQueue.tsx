'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { ClinicRow } from '@/lib/clinic';
import { shortDate } from '@/lib/dates';

const CONDITION_LABEL: Record<string, string> = {
  t2dm: 'T2DM',
  htn: 'HTN',
  ckd: 'CKD',
  hypothyroid: 'Hypothyroid',
  anemia: 'Anaemia',
  afib: 'AFib',
  oa: 'OA',
  cad: 'CAD',
};

type Filter = 'all' | 'call' | 'unreviewed';

export function ClinicQueue({ rows }: { rows: ClinicRow[] }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === 'call' && r.now === 0) return false;
      if (filter === 'unreviewed' && r.lastReviewedAt) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.conditions.some((c) => (CONDITION_LABEL[c] ?? c).toLowerCase().includes(q)) ||
        r.topQuestion.toLowerCase().includes(q)
      );
    });
  }, [rows, query, filter]);

  return (
    <section className="panel clinic-queue">
      <div className="queue-tools">
        <input
          className="input queue-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, condition or question"
          aria-label="Search the queue"
        />
        <div className="queue-filter" role="tablist" aria-label="Queue filter">
          {(
            [
              ['all', 'All records'],
              ['call', 'Needs a call'],
              ['unreviewed', 'Not reviewed'],
            ] as [Filter, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filter === id}
              className={`queue-chip ${filter === id ? 'queue-chip-on' : ''}`}
              onClick={() => setFilter(id)}
            >
              {label}
              <span>
                {id === 'all'
                  ? rows.length
                  : id === 'call'
                    ? rows.filter((r) => r.now > 0).length
                    : rows.filter((r) => !r.lastReviewedAt).length}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="queue-list">
        {visible.length === 0 && <p className="empty">Nothing matches that filter.</p>}
        {visible.map((r) => (
          <Link key={r.id} href={`/clinic/${r.id}`} className={`queue-row queue-${r.topUrgency}`}>
            <div className="queue-id">
              <span className={`queue-avatar ${r.now > 0 ? 'queue-avatar-alert' : ''}`}>
                {r.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join('')}
              </span>
              <div>
                <strong>
                  {r.name} <em>{r.age} / {r.sex}</em>
                </strong>
                <span className="queue-conds">
                  {r.conditions.map((c) => CONDITION_LABEL[c] ?? c).join(' · ') || 'No conditions'}
                </span>
              </div>
            </div>

            <div className="queue-flags">
              {r.now > 0 && <span className="chip chip-alert">{r.now} today</span>}
              {r.critical > 0 && <span className="chip chip-alert">{r.critical} critical</span>}
              {r.warning > 0 && <span className="chip chip-quiet">{r.warning} to raise</span>}
              {r.total === 0 && <span className="chip chip-good">clear</span>}
            </div>

            <p className="queue-question">{r.topQuestion}</p>

            <div className="queue-meta">
              <span>
                {r.medicineCount} medicines
                {r.symptomCount > 0 ? ` · ${r.symptomCount} symptom${r.symptomCount > 1 ? 's' : ''}` : ''}
              </span>
              <span>Last lab {shortDate(r.latestLabDate)}</span>
              <span className={r.lastReviewedAt ? 'queue-reviewed' : 'queue-unreviewed'}>
                {r.lastReviewedAt ? `Reviewed ${shortDate(r.lastReviewedAt)}` : r.hasNote ? 'Note saved' : 'Not reviewed'}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
