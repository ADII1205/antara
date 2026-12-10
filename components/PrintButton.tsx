'use client';

import { useState } from 'react';

export function PrintButton({ label = 'Print prep sheet' }: { label?: string }) {
  return (
    <button type="button" className="btn btn-ghost btn-sm no-print" onClick={() => window.print()}>
      {label}
    </button>
  );
}
