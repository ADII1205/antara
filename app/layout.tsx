import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Antara — the between-visit copilot',
  description:
    'Turns your medicines, lab reports and films into risk cards and better questions for your doctor. Deterministic clinical rules, not a language model.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
