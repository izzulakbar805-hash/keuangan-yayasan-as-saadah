import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Sistem Keuangan Sekolah | Yayasan As-Saadah',
    template: '%s | Yayasan As-Saadah',
  },
  description:
    'Aplikasi manajemen kas, pembayaran SPP siswa, dan laporan keuangan resmi Sekolah Yayasan As-Saadah.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={plusJakarta.variable}>
      <body className="font-sans min-h-screen bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
