'use client';

import { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];
const MONTHS_FULL = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

/** value format: YYYY-MM */
export function MonthPicker({
  value,
  onChange,
  maxMonth,
}: {
  value: string;
  onChange: (value: string) => void;
  maxMonth: string;
}) {
  const [open, setOpen] = useState(false);
  const [y, m] = value.split('-').map(Number);
  const [viewYear, setViewYear] = useState(y);
  const [maxY, maxM] = maxMonth.split('-').map(Number);

  const shift = (delta: number) => {
    const d = new Date(y, m - 1 + delta, 1);
    const next = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (next <= maxMonth) onChange(next);
  };

  return (
    <div className="flex items-center rounded-xl border border-slate-200 bg-white">
      <button
        type="button"
        onClick={() => shift(-1)}
        aria-label="Bulan sebelumnya"
        className="flex h-9 w-8 items-center justify-center rounded-l-xl text-slate-500 hover:bg-slate-50 hover:text-[#0B438C] cursor-pointer"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <Popover.Root
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (o) setViewYear(y);
        }}
      >
        <Popover.Trigger asChild>
          <button
            type="button"
            className="flex h-9 min-w-[160px] items-center justify-center gap-2 border-x border-slate-100 px-3 text-xs font-semibold text-[#0B438C] hover:bg-slate-50 cursor-pointer"
          >
            <CalendarDays className="h-3.5 w-3.5 text-[#009990]" />
            {MONTHS_FULL[m - 1]} {y}
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="center"
            sideOffset={6}
            className="z-50 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-[0_12px_32px_rgba(11,67,140,0.12)]"
          >
            <div className="mb-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setViewYear((v) => v - 1)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Tahun sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-sm font-bold text-slate-800">{viewYear}</span>
              <button
                type="button"
                onClick={() => setViewYear((v) => v + 1)}
                disabled={viewYear >= maxY}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                aria-label="Tahun berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {MONTHS.map((label, idx) => {
                const mm = idx + 1;
                const disabled = viewYear > maxY || (viewYear === maxY && mm > maxM);
                const active = viewYear === y && mm === m;
                return (
                  <button
                    key={label}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      onChange(`${viewYear}-${String(mm).padStart(2, '0')}`);
                      setOpen(false);
                    }}
                    className={cn(
                      'rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer',
                      active
                        ? 'bg-[#009990] text-white shadow-2xs'
                        : 'text-slate-700 hover:bg-[#009990]/10 hover:text-[#0B438C]',
                      disabled && 'cursor-not-allowed opacity-30 hover:bg-transparent'
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      <button
        type="button"
        onClick={() => shift(1)}
        disabled={value >= maxMonth}
        aria-label="Bulan berikutnya"
        className="flex h-9 w-8 items-center justify-center rounded-r-xl text-slate-500 hover:bg-slate-50 hover:text-[#0B438C] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
