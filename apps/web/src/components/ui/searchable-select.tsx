'use client';

import { useState, type ComponentType } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Command } from 'cmdk';
import { Check, ChevronsUpDown, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SearchableOption {
  id: string;
  name: string;
  meta?: string | null;
}

interface SearchableSelectProps {
  value?: string;
  onChange: (value: string) => void;
  options: SearchableOption[];
  placeholder: string;
  searchPlaceholder?: string;
  emptyText?: string;
  icon?: ComponentType<{ className?: string }>;
  iconClassName?: string;
  className?: string;
}

export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder,
  searchPlaceholder = 'Cari...',
  emptyText = 'Tidak ditemukan',
  icon: Icon,
  iconClassName,
  className,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.id === value);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          className={cn(
            'group flex h-9 w-full items-center gap-2 rounded-xl border bg-white px-3 text-left text-xs font-medium transition-all cursor-pointer',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009990]/40',
            selected
              ? 'border-[#009990]/40 bg-[#009990]/[0.04] text-slate-900'
              : 'border-slate-200 text-slate-500 hover:border-slate-300',
            className
          )}
        >
          {Icon && <Icon className={cn('h-3.5 w-3.5 shrink-0', iconClassName)} />}
          <span className="flex-1 truncate">{selected ? selected.name : placeholder}</span>
          {selected ? (
            <span
              role="button"
              tabIndex={0}
              aria-label="Hapus pilihan"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  onChange('');
                }
              }}
              className="rounded-md p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          ) : (
            <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          )}
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-50 w-[var(--radix-popover-trigger-width)] min-w-[260px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_12px_32px_rgba(11,67,140,0.12)]"
        >
          <Command
            filter={(itemValue, search) =>
              itemValue.toLowerCase().includes(search.toLowerCase()) ? 1 : 0
            }
          >
            <div className="flex items-center gap-2 border-b border-slate-100 px-3">
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <Command.Input
                autoFocus
                placeholder={searchPlaceholder}
                className="h-10 w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            <Command.List className="max-h-72 overflow-y-auto p-1.5">
              <Command.Empty className="py-6 text-center text-xs text-slate-500">
                {emptyText}
              </Command.Empty>
              <Command.Item
                value="__all__ semua"
                onSelect={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-600 data-[selected=true]:bg-slate-100"
              >
                <Check className={cn('h-3.5 w-3.5', !value ? 'text-[#009990]' : 'opacity-0')} />
                {placeholder}
              </Command.Item>
              {options.map((opt) => (
                <Command.Item
                  key={opt.id}
                  value={`${opt.name} ${opt.meta ?? ''} ${opt.id}`}
                  onSelect={() => {
                    onChange(opt.id);
                    setOpen(false);
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-800 data-[selected=true]:bg-[#009990]/10 data-[selected=true]:text-[#0B438C]"
                >
                  <Check
                    className={cn(
                      'h-3.5 w-3.5 shrink-0',
                      value === opt.id ? 'text-[#009990]' : 'opacity-0'
                    )}
                  />
                  <span className="flex-1 truncate">{opt.name}</span>
                  {opt.meta && (
                    <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                      {opt.meta}
                    </span>
                  )}
                </Command.Item>
              ))}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
