import "server-only";

type Row = Record<string, unknown>;
export type Query = <T = Row>(sql: string, params?: unknown[]) => Promise<T[]>;
type Db = { query: Query; tx: <T>(fn: (q: Query) => Promise<T>) => Promise<T> };

const SCHEMA = `
CREATE TABLE IF NOT EXISTS pages (
  id serial PRIMARY KEY,
  title text NOT NULL,
  category text NOT NULL,
  summary text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  tags jsonb NOT NULL DEFAULT '[]',
  dates jsonb NOT NULL DEFAULT '[]',
  status text NOT NULL DEFAULT 'published',
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS revisions (
  id serial PRIMARY KEY,
  page_id int NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  version int NOT NULL,
  title text NOT NULL,
  category text NOT NULL,
  summary text NOT NULL,
  body text NOT NULL,
  tags jsonb NOT NULL,
  dates jsonb NOT NULL,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (page_id, version)
);
ALTER TABLE pages ADD COLUMN IF NOT EXISTS icon text NOT NULL DEFAULT '';
ALTER TABLE pages ADD COLUMN IF NOT EXISTS link text NOT NULL DEFAULT '';
ALTER TABLE pages ADD COLUMN IF NOT EXISTS position int NOT NULL DEFAULT 0;
ALTER TABLE pages ADD COLUMN IF NOT EXISTS pinned boolean NOT NULL DEFAULT false;
ALTER TABLE revisions ADD COLUMN IF NOT EXISTS icon text NOT NULL DEFAULT '';
ALTER TABLE revisions ADD COLUMN IF NOT EXISTS link text NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS files (
  id serial PRIMARY KEY,
  page_id int NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  name text NOT NULL,
  size int NOT NULL,
  ready boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS file_chunks (
  file_id int NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  idx int NOT NULL,
  data bytea NOT NULL,
  PRIMARY KEY (file_id, idx)
);
CREATE TABLE IF NOT EXISTS intakes (
  id serial PRIMARY KEY,
  status text NOT NULL DEFAULT 'uploading',
  hint text NOT NULL DEFAULT '',
  error text NOT NULL DEFAULT '',
  names jsonb NOT NULL DEFAULT '[]',
  draft jsonb,
  page_id int REFERENCES pages(id) ON DELETE SET NULL,
  attempt int NOT NULL DEFAULT 0,
  started_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE files ALTER COLUMN page_id DROP NOT NULL;
ALTER TABLE files ADD COLUMN IF NOT EXISTS intake_id int REFERENCES intakes(id);
ALTER TABLE files ADD COLUMN IF NOT EXISTS key text NOT NULL DEFAULT gen_random_uuid()::text;
ALTER TABLE file_chunks ALTER COLUMN data DROP NOT NULL;
CREATE TABLE IF NOT EXISTS sheet_scripts (
  sheet_id text PRIMARY KEY,
  key text NOT NULL,
  url text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS login_failures (
  ip text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pages_category ON pages (category, updated_at DESC);
CREATE INDEX IF NOT EXISTS files_page ON files (page_id);
CREATE INDEX IF NOT EXISTS files_intake ON files (intake_id);
CREATE INDEX IF NOT EXISTS login_failures_ip ON login_failures (ip, at);
`;

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: pg } = await import("pg");
    const pool = new pg.Pool({ connectionString: url, max: 5 });
    pool.on("error", (e) => console.error("DB 연결 오류", e.message));
    const tx: Db["tx"] = async (fn) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn(async (sql, params) => (await client.query(sql, params)).rows as never);
        await client.query("COMMIT");
        return result;
      } catch (e) {
        await client.query("ROLLBACK").catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    };
    // 서버 여러 대가 동시에 켜져도 표를 한 번만 만들도록 잠급니다.
    await tx((q) => q(`SELECT pg_advisory_xact_lock(726101); ${SCHEMA}`));
    return { query: async (sql, params) => (await pool.query(sql, params)).rows as never, tx };
  }
  if (process.env.VERCEL) throw new Error("DATABASE_URL이 설정되지 않았습니다.");

  const { PGlite } = await import("@electric-sql/pglite");
  const { mkdir } = await import("node:fs/promises");
  const dir = process.env.DATA_DIR ?? "./data";
  await mkdir(dir, { recursive: true });
  const lite = await PGlite.create(`${dir}/db`);
  await lite.exec(SCHEMA);
  return {
    query: async (sql, params) => (await lite.query(sql, params)).rows as never,
    tx: (fn) => lite.transaction((t) => fn(async (sql, params) => (await t.query(sql, params)).rows as never)),
  };
}

const store = globalThis as unknown as { __sorowikiDb?: Promise<Db> };
function db() {
  // 연결에 실패하면 다음 요청에서 다시 시도합니다.
  return (store.__sorowikiDb ??= connect().catch((e) => {
    store.__sorowikiDb = undefined;
    throw e;
  }));
}

export const query: Query = async (sql, params) => (await db()).query(sql, params);
export const tx: Db["tx"] = async (fn) => (await db()).tx(fn);
