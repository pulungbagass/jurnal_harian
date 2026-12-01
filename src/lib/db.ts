import {
  neon,
  type NeonQueryFunction,
  type NeonQueryFunctionInTransaction,
  type NeonQueryPromise,
} from '@neondatabase/serverless';
import { getDatabaseUrl } from '@/lib/env';

type SqlClient = NeonQueryFunction<false, true>;
export type SqlTx = NeonQueryFunctionInTransaction<false, true>;

let cachedSql: SqlClient | null = null;
let cachedUrl: string | null = null;

export function getSql(): SqlClient {
  const databaseUrl = getDatabaseUrl();
  if (!cachedSql || cachedUrl !== databaseUrl) {
    cachedSql = neon(databaseUrl, { fullResults: true });
    cachedUrl = databaseUrl;
  }
  return cachedSql;
}

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<{ rows: T[] }> {
  const sql = getSql();
  const res = await sql.query(text, params);
  return { rows: res.rows as T[] };
}

export async function runTransaction(
  buildQueries: (tx: SqlTx) => NeonQueryPromise<false, true>[]
) {
  const sql = getSql();
  return sql.transaction(buildQueries);
}
