import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'OptionLens — Strategy workspace',
  description: 'Model option strategies with clear payoff, Greeks and risk.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
