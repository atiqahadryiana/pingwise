import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Pingwise',
  description: 'Self-hosted API monitoring and testing',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
