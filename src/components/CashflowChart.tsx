'use client';

import { useState } from 'react';
import { formatRupiah, formatRupiahSingkat } from '@/lib/format';
import type { MonthlyCashflow } from '@/lib/types';

interface CashflowChartProps {
  data: MonthlyCashflow[];
}

export function CashflowChart({ data }: CashflowChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const rawMax = data.reduce(
    (max, item) => Math.max(max, item.pemasukan, item.pengeluaran),
    0
  );
  const niceMax = rawMax > 0 ? Math.ceil(rawMax / 1_000_000) * 1_000_000 : 5_000_000;
  const ticks = [niceMax, niceMax * 0.75, niceMax * 0.5, niceMax * 0.25, 0];

  const hasData = data.some((item) => item.pemasukan > 0 || item.pengeluaran > 0);
  const activeItem = hoveredIndex !== null ? data[hoveredIndex] : null;

  return (
    <div className="space-y-4">
      {/* Legend & Info Hover */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-5 text-xs font-medium text-slate-600">
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm bg-emerald-600" />
            <span>Pemasukan</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm bg-rose-500" />
            <span>Pengeluaran</span>
          </div>
        </div>

        <div className="min-h-[24px] text-xs">
          {activeItem ? (
            <div className="inline-flex flex-wrap items-center gap-2 rounded-lg bg-slate-100 px-3 py-1 font-medium text-slate-700">
              <span className="font-bold text-slate-900">{activeItem.label}:</span>
              <span className="text-emerald-700">
                +{formatRupiah(activeItem.pemasukan)}
              </span>
              <span className="text-slate-300">|</span>
              <span className="text-rose-600">
                -{formatRupiah(activeItem.pengeluaran)}
              </span>
            </div>
          ) : (
            <span className="text-slate-400">Arahkan kursor ke batang untuk detail nominal</span>
          )}
        </div>
      </div>

      {/* Area Grafik */}
      {!hasData ? (
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-sm text-slate-500">
          Belum ada data transaksi dalam 6 bulan terakhir. Tambahkan transaksi untuk melihat grafik
          arus kas.
        </div>
      ) : (
        <div className="relative pt-2">
          <div className="flex gap-3">
            {/* Label Sumbu Y */}
            <div className="hidden h-60 w-16 shrink-0 flex-col justify-between pb-1 text-right text-[11px] font-medium text-slate-400 sm:flex">
              {ticks.map((tick) => (
                <span key={tick}>{formatRupiahSingkat(tick)}</span>
              ))}
            </div>

            {/* Grid & Batang */}
            <div className="relative flex-1">
              {/* Garis Bantu Horizontal */}
              <div className="pointer-events-none absolute inset-x-0 top-0 flex h-60 flex-col justify-between">
                {ticks.map((tick) => (
                  <div
                    key={tick}
                    className={`w-full border-t ${
                      tick === 0 ? 'border-slate-300' : 'border-dashed border-slate-200'
                    }`}
                  />
                ))}
              </div>

              {/* Kelompok Batang per Bulan */}
              <div className="relative grid h-60 grid-cols-6 items-end gap-2 px-1 sm:gap-4 sm:px-3">
                {data.map((item, idx) => {
                  const inHeight = niceMax > 0 ? (item.pemasukan / niceMax) * 100 : 0;
                  const outHeight = niceMax > 0 ? (item.pengeluaran / niceMax) * 100 : 0;
                  const isHovered = hoveredIndex === idx;

                  return (
                    <div
                      key={`${item.tahun}-${item.bulan}`}
                      onMouseEnter={() => setHoveredIndex(idx)}
                      onMouseLeave={() => setHoveredIndex(null)}
                      onClick={() => setHoveredIndex(hoveredIndex === idx ? null : idx)}
                      className={`group flex h-full cursor-pointer items-end justify-center gap-1 rounded-t-xl px-1 transition sm:gap-1.5 ${
                        isHovered ? 'bg-emerald-50/70' : ''
                      }`}
                    >
                      <div className="flex h-full w-full max-w-[26px] items-end">
                        <div
                          className="w-full rounded-t-md bg-emerald-600 transition-all duration-300 group-hover:bg-emerald-500"
                          style={{
                            height: `${item.pemasukan > 0 ? Math.max(inHeight, 2) : 0}%`,
                          }}
                          title={`Pemasukan ${item.label}: ${formatRupiah(item.pemasukan)}`}
                        />
                      </div>
                      <div className="flex h-full w-full max-w-[26px] items-end">
                        <div
                          className="w-full rounded-t-md bg-rose-500 transition-all duration-300 group-hover:bg-rose-400"
                          style={{
                            height: `${item.pengeluaran > 0 ? Math.max(outHeight, 2) : 0}%`,
                          }}
                          title={`Pengeluaran ${item.label}: ${formatRupiah(item.pengeluaran)}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Label Sumbu X */}
              <div className="mt-2.5 grid grid-cols-6 gap-2 px-1 text-center sm:gap-4 sm:px-3">
                {data.map((item, idx) => (
                  <span
                    key={`${item.tahun}-${item.bulan}-label`}
                    className={`truncate text-xs font-medium ${
                      hoveredIndex === idx ? 'text-emerald-700 font-bold' : 'text-slate-500'
                    }`}
                  >
                    {item.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
