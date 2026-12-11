'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { DashboardFilterQuery } from '@avisena/shared';

export type DateMode = 'month' | 'range';

function todayWib(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function currentMonthWib(): string {
  return todayWib().slice(0, 7);
}

/** Converts YYYY-MM to inclusive start/end dates (end capped at today for the running month). */
export function monthToRange(month: string) {
  const [y, m] = month.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const start = `${month}-01`;
  const monthEnd = `${month}-${String(lastDay).padStart(2, '0')}`;
  const today = todayWib();
  return { startDate: start, endDate: monthEnd > today ? today : monthEnd };
}

interface FilterContextValue {
  filters: DashboardFilterQuery;
  dateMode: DateMode;
  month: string;
  maxMonth: string;
  setMonth: (month: string) => void;
  setDateRange: (start: string, end: string) => void;
  setDateMode: (mode: DateMode) => void;
  setUnitId: (val: string) => void;
  setDoctorId: (val: string) => void;
  setInsurerId: (val: string) => void;
  resetFilters: () => void;
}

const FilterContext = createContext<FilterContextValue | null>(null);

export function DashboardFilterProvider({ children }: { children: ReactNode }) {
  const maxMonth = currentMonthWib();
  const [dateMode, setDateModeState] = useState<DateMode>('month');
  const [month, setMonthState] = useState(maxMonth);
  const [range, setRange] = useState(() => monthToRange(maxMonth));
  const [unitId, setUnitId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [insurerId, setInsurerId] = useState('');

  const dates = dateMode === 'month' ? monthToRange(month) : range;

  const setMonth = (m: string) => {
    setMonthState(m);
    setDateModeState('month');
  };

  const setDateRange = (start: string, end: string) => {
    setRange({ startDate: start, endDate: end });
    setDateModeState('range');
  };

  const setDateMode = (mode: DateMode) => {
    if (mode === 'range') {
      // Seed the custom range from the currently viewed month
      setRange(monthToRange(month));
    }
    setDateModeState(mode);
  };

  const resetFilters = () => {
    setDateModeState('month');
    setMonthState(maxMonth);
    setUnitId('');
    setDoctorId('');
    setInsurerId('');
  };

  const filters = useMemo<DashboardFilterQuery>(
    () => ({
      startDate: dates.startDate,
      endDate: dates.endDate,
      unitId: unitId || undefined,
      doctorId: doctorId || undefined,
      insurerId: insurerId || undefined,
    }),
    [dates.startDate, dates.endDate, unitId, doctorId, insurerId]
  );

  return (
    <FilterContext.Provider
      value={{
        filters,
        dateMode,
        month,
        maxMonth,
        setMonth,
        setDateRange,
        setDateMode,
        setUnitId,
        setDoctorId,
        setInsurerId,
        resetFilters,
      }}
    >
      {children}
    </FilterContext.Provider>
  );
}

export function useDashboardFilters() {
  const ctx = useContext(FilterContext);
  if (!ctx) {
    throw new Error('useDashboardFilters must be used inside DashboardFilterProvider');
  }
  return ctx;
}
