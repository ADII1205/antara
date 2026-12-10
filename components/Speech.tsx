'use client';

import { useCallback, useState } from 'react';

// ---------------------------------------------------------------------------
// Read-aloud.
//
// Uses the browser SpeechSynthesis API: zero dependencies, works offline, works
// in a room with bad wifi, which is exactly what a demo needs.
//
// A note on vernacular audio: we deliberately do NOT machine-translate medical
// text. A wrong Hindi translation of "should I stop this blood thinner" is
// worse than no Hindi. When you add it, generate the translation, show it to a
// speaker for a sanity check, cache it, and only then speak it.
// ---------------------------------------------------------------------------

export function SpeechButton({
  text,
  label = 'Read aloud',
}: {
  text: string;
  label?: string;
}) {
  const [state, setState] = useState<'idle' | 'speaking' | 'unsupported'>('idle');

  const speak = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setState('unsupported');
      return;
    }
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const hasDevanagari = /[\u0900-\u097F]/.test(text);
    utterance.lang = hasDevanagari ? 'hi-IN' : 'en-IN';
    utterance.rate = 0.94;
    utterance.pitch = 1;
    utterance.onend = () => setState('idle');
    utterance.onerror = () => setState('idle');

    setState('speaking');
    synth.speak(utterance);
  }, [text]);

  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      onClick={state === 'speaking' ? () => window.speechSynthesis.cancel() : speak}
      title={state === 'unsupported' ? 'This browser has no speech support' : 'Read this aloud'}
    >
      <span aria-hidden>{state === 'speaking' ? '◼' : '▶'}</span>
      {state === 'speaking' ? 'Stop' : label}
    </button>
  );
}
