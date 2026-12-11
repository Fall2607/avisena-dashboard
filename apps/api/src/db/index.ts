import postgres from 'postgres';

const dbConfig = {
  host: process.env.DB_HOST ?? '192.168.1.72',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER ?? 'simrs_readonly',
  password: process.env.DB_PASSWORD ?? '',
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
};

export const emrSql = postgres({
  ...dbConfig,
  database: process.env.DB_EMR_NAME ?? 'sirs_emr',
});

export const masterSql = postgres({
  ...dbConfig,
  database: process.env.DB_MASTER_NAME ?? 'sirs_masterdata',
});

export const bpjsSql = postgres({
  ...dbConfig,
  database: process.env.DB_BPJS_NAME ?? 'sirs_bpjs',
});
