'use client';

import { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { DayPicker, type DateRange } from 'react-day-picker';
import { format, parseISO } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { CalendarRange } from 'lucide-react';
import 'react-day-picker/style.css';

export function DateRangePicker({
  startDate,
  endDate,
  onApply,
}: {
  startDate?: string;
  endDate?: string;
  onApply: (start: string, end: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState<DateRange | undefined>(
    startDate && endDate
      ? { from: parseISO(startDate), to: parseISO(endDate) }
      : undefined
  );

  const label =
    startDate && endDate
      ? `${format(parseISO(startDate), 'd MMM yyyy', { locale: localeId })} – ${format(
          parseISO(endDate),
          'd MMM yyyy',
          { locale: localeId }
        )}`
      : 'Pilih rentang tanggal';

  return (
    <Popover.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o && startDate && endDate) {
          setRange({ from: parseISO(startDate), to: parseISO(endDate) });
        }
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          className="flex h-9 items-center gap-2 rounded-xl border border-[#0B438C]/25 bg-[#0B438C]/[0.04] px-3 text-xs font-semibold text-[#0B438C] hover:bg-[#0B438C]/[0.08] cursor-pointer"
        >
          <CalendarRange className="h-3.5 w-3.5" />
          {label}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="avisena-daypicker z-50 rounded-xl border border-slate-200 bg-white p-3 shadow-[0_12px_32px_rgba(11,67,140,0.12)]"
        >
          <DayPicker
            mode="range"
            numberOfMonths={2}
            locale={localeId}
            selected={range}
            onSelect={setRange}
            disabled={{ after: new Date() }}
            defaultMonth={range?.from}
          />
          <div className="mt-2 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!range?.from || !range?.to}
              onClick={() => {
                if (range?.from && range?.to) {
                  onApply(format(range.from, 'yyyy-MM-dd'), format(range.to, 'yyyy-MM-dd'));
                  setOpen(false);
                }
              }}
              className="rounded-lg bg-[#009990] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#00857d] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Terapkan
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
