'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Wallet,
  GraduationCap,
  FileBarChart2,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import type { UserProfile } from '@/lib/types';

interface AppShellProps {
  user: UserProfile;
  children: ReactNode;
}

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/transaksi', label: 'Kas & Transaksi', icon: Wallet },
  { href: '/spp', label: 'Pembayaran SPP', icon: GraduationCap },
  { href: '/laporan', label: 'Laporan', icon: FileBarChart2 },
] as const;

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  function isActive(href: string): boolean {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const activeNav = NAV_ITEMS.find((item) => isActive(item.href));
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const sidebarContent = (
    <div className="flex h-full flex-col bg-emerald-950 text-white">
      {/* Header Brand */}
      <div className="flex items-center justify-between border-b border-emerald-900/80 px-5 py-5">
        <Link
          href="/"
          onClick={() => setSidebarOpen(false)}
          className="flex items-center gap-3"
        >
          <Logo size={40} />
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase tracking-widest text-emerald-300">
              Yayasan
            </p>
            <p className="truncate text-base font-extrabold leading-tight text-white">
              As-Saadah
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1.5 text-emerald-300 transition hover:bg-emerald-900 hover:text-white lg:hidden"
          aria-label="Tutup menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigasi Utama */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-5" aria-label="Menu Utama">
        <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-emerald-400/80">
          Menu Keuangan
        </p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                active
                  ? 'bg-emerald-600 text-white shadow-sm ring-1 ring-emerald-400/30'
                  : 'text-emerald-100/80 hover:bg-emerald-900/70 hover:text-white'
              }`}
            >
              <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-amber-300' : 'text-emerald-300'}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Profil Pengguna & Tombol Keluar */}
      <div className="border-t border-emerald-900/80 p-3">
        <div className="mb-2 flex items-center gap-3 rounded-xl bg-emerald-900/60 p-2.5">
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatarUrl}
              alt={user.name}
              className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-emerald-500/40"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white ring-2 ring-emerald-500/40">
              {initials || 'AS'}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user.name}</p>
            <p className="truncate text-xs text-emerald-300/85">
              {user.email ?? 'Pengurus Yayasan'}
            </p>
          </div>
        </div>

        <form action="/auth/signout" method="post">
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-emerald-100/90 transition hover:bg-rose-600/90 hover:text-white"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            <span>Keluar</span>
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Sidebar Desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 shadow-lg lg:block no-print">
        {sidebarContent}
      </aside>

      {/* Sidebar Mobile (Drawer) */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Konten Utama */}
      <div className="flex min-h-screen flex-col lg:pl-64 print:pl-0">
        {/* Topbar Mobile & Info Ringkas */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8 no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-700 lg:hidden"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold text-slate-900 sm:text-lg">
                {activeNav?.label ?? 'Dashboard'}
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                Sistem Keuangan Sekolah Yayasan As-Saadah
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Online
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8 print:max-w-full print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
