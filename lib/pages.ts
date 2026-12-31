import "server-only";
import { query, tx, type Query } from "./db.ts";
import { likePattern, today, type KeyDate } from "./format.ts";

export type PageInput = {
  title: string; category: string; summary: string; body: string; tags: string[]; dates: KeyDate[];
};
export type Page = PageInput & {
  id: number; pinned: boolean; status: string; version: number; created_at: Date; updated_at: Date;
};
export type PageItem = Pick<Page, "id" | "title" | "category" | "summary" | "pinned" | "updated_at">;
export type Revision = PageInput & { id: number; version: number; note: string; created_at: Date };
export type FileItem = { id: number; page_id: number; name: string; size: number };

const ITEM = "id, title, category, summary, pinned, updated_at";

export const listPages = () =>
  query<PageItem>(`SELECT ${ITEM} FROM pages WHERE status = 'published' ORDER BY pinned DESC, updated_at DESC, id DESC`);

export const listTrash = () =>
  query<PageItem>(`SELECT ${ITEM} FROM pages WHERE status = 'trash' ORDER BY updated_at DESC`);

export const getPage = async (id: number) =>
  (await query<Page>("SELECT * FROM pages WHERE id = $1 AND status = 'published'", [id]))[0];

export const searchPages = (q: string) => {
  const words = q.split(/\s+/).filter(Boolean).slice(0, 8);
  if (!words.length) return Promise.resolve([]);
  const where = words.map(
    (_, i) => `(title ILIKE $${i + 1} OR summary ILIKE $${i + 1} OR body ILIKE $${i + 1} OR tags::text ILIKE $${i + 1}
      OR EXISTS (SELECT 1 FROM files f WHERE f.page_id = pages.id AND f.ready AND f.name ILIKE $${i + 1}))`,
  );
  return query<PageItem>(
    `SELECT ${ITEM} FROM pages WHERE status = 'published' AND ${where.join(" AND ")}
     ORDER BY (title ILIKE $1) DESC, updated_at DESC LIMIT 100`,
    words.map(likePattern),
  );
};

export const upcomingDates = () =>
  query<KeyDate & { id: number; title: string }>(
    `SELECT p.id, p.title, d->>'date' AS date, d->>'label' AS label
     FROM pages p, jsonb_array_elements(p.dates) d
     WHERE p.status = 'published' AND d->>'date' >= $1 ORDER BY date, p.id LIMIT 8`,
    [today()],
  );

const addRevision = (q: Query, id: number, version: number, p: PageInput, note: string) =>
  q(
    `INSERT INTO revisions (page_id, version, title, category, summary, body, tags, dates, note)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9)`,
    [id, version, p.title, p.category, p.summary, p.body, JSON.stringify(p.tags), JSON.stringify(p.dates), note],
  );

const values = (p: PageInput) => [
  p.title, p.category, p.summary, p.body, JSON.stringify(p.tags), JSON.stringify(p.dates),
];

export const createPage = (p: PageInput, note = "문서 작성") =>
  tx(async (q) => {
    const [row] = await q<{ id: number }>(
      `INSERT INTO pages (title, category, summary, body, tags, dates)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb) RETURNING id`,
      values(p),
    );
    await addRevision(q, row.id, 1, p, note);
    return row.id;
  });

/** 불러온 뒤 다른 사람이 먼저 저장했으면 덮어쓰지 않고 false를 돌려줍니다. */
export const updatePage = (id: number, version: number, p: PageInput, note: string) =>
  tx(async (q) => {
    const rows = await q(
      `UPDATE pages SET title = $1, category = $2, summary = $3, body = $4, tags = $5::jsonb, dates = $6::jsonb,
         version = version + 1, updated_at = now()
       WHERE id = $7 AND version = $8 AND status = 'published' RETURNING id`,
      [...values(p), id, version],
    );
    if (!rows.length) return false;
    await addRevision(q, id, version + 1, p, note);
    return true;
  });

export const setPinned = (id: number, pinned: boolean) =>
  query("UPDATE pages SET pinned = $2 WHERE id = $1", [id, pinned]);

export const setStatus = (id: number, status: "published" | "trash") =>
  query("UPDATE pages SET status = $2, updated_at = now() WHERE id = $1", [id, status]);

export const listRevisions = (id: number) =>
  query<Revision>("SELECT * FROM revisions WHERE page_id = $1 ORDER BY version DESC", [id]);

export const listFiles = (id: number) =>
  query<FileItem>("SELECT id, page_id, name, size FROM files WHERE page_id = $1 AND ready ORDER BY id", [id]);
