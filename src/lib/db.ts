import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from '@neondatabase/serverless';
import { getDatabaseUrl } from '@/lib/env';

let cachedPool: Pool | null = null;
let cachedUrl: string | null = null;

export function getPool(): Pool {
  const databaseUrl = getDatabaseUrl();
  if (!cachedPool || cachedUrl !== databaseUrl) {
    cachedPool = new Pool({ connectionString: databaseUrl });
    cachedUrl = databaseUrl;
  }
  return cachedPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  const pool = getPool();
  return pool.query<T>(text, params);
}

export async function withTransaction<T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
