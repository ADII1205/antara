import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Antara — the between-visit copilot',
    template: '%s · Antara',
  },
  description:
    'Turns your medicines, lab reports and films into risk cards and better questions for your doctor. Deterministic clinical rules, not a language model.',
  applicationName: 'Antara',
  authors: [{ name: 'Antara' }],
  openGraph: {
    title: 'Antara — the between-visit copilot',
    description:
      'One record, every medicine, and the questions that matter at the next twelve-minute visit.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#f6f4ee',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
