import type { FilterOptionsResponse } from '@avisena/shared';
import { masterSql } from '../db/index.js';

interface ReferenceCache {
  expiresAt: number;
  options: FilterOptionsResponse;
  unitMap: Map<string, string>;
  doctorMap: Map<string, string>;
  doctorProfessionMap: Map<string, string>;
  doctorIds: string[];
  insurerMap: Map<string, string>;
}

let cache: ReferenceCache | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000;

export async function getReferenceData(): Promise<ReferenceCache> {
  if (cache && Date.now() < cache.expiresAt) {
    return cache;
  }

  const [unitRows, doctorRows, insurerRows] = await Promise.all([
    masterSql`
      SELECT id::text AS id, name
      FROM units
      WHERE deleted_at IS NULL
      ORDER BY name ASC
    `,
    masterSql`
      SELECT DISTINCT e.id::text AS id, e.name, prof.name AS profession_name
      FROM employees e
      JOIN professions prof ON prof.id = e.profession_id
      WHERE e.deleted_at IS NULL
        AND prof.deleted_at IS NULL
        AND (prof.name ILIKE 'Sp.%' OR prof.name ILIKE 'DOKTER%')
      ORDER BY e.name ASC
    `,
    masterSql`
      SELECT id::text AS id, company_name AS name, company_type AS meta
      FROM company_partners
      WHERE deleted_at IS NULL
      ORDER BY company_name ASC
    `,
  ]);

  const unitMap = new Map<string, string>();
  const units = unitRows.map((r) => {
    const id = String(r.id);
    const name = String(r.name);
    unitMap.set(id, name);
    return { id, name };
  });

  const doctorMap = new Map<string, string>();
  const doctorProfessionMap = new Map<string, string>();
  const doctorIds: string[] = [];
  const doctors = doctorRows.map((r) => {
    const id = String(r.id);
    const name = String(r.name);
    const prof = r.profession_name ? String(r.profession_name) : '-';
    doctorMap.set(id, name);
    doctorProfessionMap.set(id, prof);
    doctorIds.push(id);
    return {
      id,
      name,
      meta: r.profession_name ? String(r.profession_name) : null,
    };
  });

  const insurerMap = new Map<string, string>();
  const insurers = insurerRows.map((r) => {
    const id = String(r.id);
    const name = String(r.name);
    insurerMap.set(id, name);
    return {
      id,
      name,
      meta: r.meta ? String(r.meta) : null,
    };
  });

  cache = {
    expiresAt: Date.now() + CACHE_TTL_MS,
    options: { units, doctors, insurers },
    unitMap,
    doctorMap,
    doctorProfessionMap,
    doctorIds,
    insurerMap,
  };

  return cache;
}
