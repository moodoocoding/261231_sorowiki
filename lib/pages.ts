import "server-only";
import { query, tx, type Query } from "./db.ts";
import { categoryOf, STARTER_MENU } from "./categories.ts";
import { likePattern, today, type KeyDate } from "./format.ts";

export type PageInput = {
  title: string; icon: string; link: string; category: string; summary: string; body: string; tags: string[]; dates: KeyDate[];
};
export type Page = PageInput & {
  id: number; status: string; version: number; created_at: Date; updated_at: Date;
};
export type PageItem = Pick<Page, "id" | "title" | "icon" | "link" | "category" | "summary" | "updated_at"> & {
  /** 본문도 링크도 첨부도 없는, 이름만 있는 메뉴 */
  empty: boolean;
  /** 첫 화면 바로가기에 고정함 */
  pinned: boolean;
  /** 최근 3일 안에 내용이 바뀜 */
  fresh: boolean;
};
export type Revision = PageInput & { id: number; version: number; note: string; created_at: Date };
export type FileItem = { id: number; page_id: number; name: string; size: number };

const EMPTY = `(body = '' AND link = '' AND summary = '' AND dates = '[]'::jsonb
  AND NOT EXISTS (SELECT 1 FROM files f WHERE f.page_id = pages.id AND f.ready))`;
const ITEM = `id, title, icon, link, category, summary, updated_at, pinned, ${EMPTY} AS empty,
  (updated_at > now() - interval '3 days' AND NOT ${EMPTY}) AS fresh`;

export const listPages = () =>
  query<PageItem>(`SELECT ${ITEM} FROM pages WHERE status = 'published' ORDER BY position, id`);

export const PIN_MAX = 4;
/** 바로가기는 네 개까지. 이미 다 찼으면 그대로 둡니다. */
export const setPinned = (id: number, on: boolean) =>
  query(`UPDATE pages SET pinned = $2 WHERE id = $1 AND status = 'published'
    AND (NOT $2 OR (SELECT count(*) FROM pages WHERE pinned AND status = 'published') < ${PIN_MAX})`, [id, on]);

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
    `INSERT INTO revisions (page_id, version, title, category, summary, body, tags, dates, icon, link, note)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, $10, $11)`,
    [id, version, ...values(p), note],
  );

const values = (p: PageInput) => [
  p.title, p.category, p.summary, p.body, JSON.stringify(p.tags), JSON.stringify(p.dates), p.icon, p.link,
];

async function insertPage(q: Query, p: PageInput, note: string) {
  const [row] = await q<{ id: number }>(
    `INSERT INTO pages (title, category, summary, body, tags, dates, icon, link, position)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8,
       (SELECT coalesce(max(position), 0) + 1 FROM pages)) RETURNING id`,
    values(p),
  );
  await addRevision(q, row.id, 1, p, note);
  return row.id;
}

export const createPage = (p: PageInput, note = "안내 작성", within?: Query) =>
  within ? insertPage(within, p, note) : tx((q) => insertPage(q, p, note));

/** 위키가 완전히 비어 있을 때만 기본 메뉴를 넣습니다. 단추를 두 번 눌러도 한 번만 들어갑니다. */
export const createStarterMenu = () =>
  tx(async (q) => {
    await q("LOCK TABLE pages IN SHARE ROW EXCLUSIVE MODE");
    const [{ n }] = await q<{ n: number }>("SELECT count(*)::int AS n FROM pages");
    if (n) return;
    for (const [category, icon, title] of STARTER_MENU)
      await insertPage(q, { title, icon, category, link: "", summary: "", body: "", tags: [], dates: [] }, "기본 메뉴");
  });

/** 묶음 안에서 순서를 한 칸 옮깁니다. */
export const movePage = (id: number, up: boolean) =>
  tx(async (q) => {
    await q("LOCK TABLE pages IN SHARE ROW EXCLUSIVE MODE");
    const rows = await q<{ id: number; category: string; position: number }>(
      "SELECT id, category, position FROM pages WHERE status = 'published' ORDER BY position, id");
    const me = rows.find((r) => r.id === id);
    if (!me) return;
    const group = rows.filter((r) => categoryOf(r.category).slug === categoryOf(me.category).slug);
    const other = group[group.indexOf(me) + (up ? -1 : 1)];
    if (!other) return;
    // 순서값이 같으면 번호순으로 보이므로, 먼저 전체 순서를 다시 매긴 뒤 맞바꿉니다.
    const order = rows.map((r) => r.id);
    const [a, b] = [order.indexOf(me.id), order.indexOf(other.id)];
    [order[a], order[b]] = [order[b], order[a]];
    await q(
      `UPDATE pages SET position = o.n FROM (SELECT value::int AS id, ordinality::int AS n
         FROM jsonb_array_elements_text($1::jsonb) WITH ORDINALITY) o WHERE pages.id = o.id`,
      [JSON.stringify(order)]);
  });

/** 불러온 뒤 다른 사람이 먼저 저장했으면 덮어쓰지 않고 false를 돌려줍니다. */
export const updatePage = (id: number, version: number, p: PageInput, note: string, within?: Query) => {
  const run = async (q: Query) => {
    const rows = await q(
      `UPDATE pages SET title = $1, category = $2, summary = $3, body = $4, tags = $5::jsonb, dates = $6::jsonb,
         icon = $7, link = $8, version = version + 1, updated_at = now()
       WHERE id = $9 AND version = $10 AND status = 'published' RETURNING id`,
      [...values(p), id, version],
    );
    if (!rows.length) return false;
    await addRevision(q, id, version + 1, p, note);
    return true;
  };
  return within ? run(within) : tx(run);
};

export const setStatus = (id: number, status: "published" | "trash") =>
  query("UPDATE pages SET status = $2, updated_at = now() WHERE id = $1", [id, status]);

export const listRevisions = (id: number) =>
  query<Revision>("SELECT * FROM revisions WHERE page_id = $1 ORDER BY version DESC", [id]);

export const listFiles = (id: number) =>
  query<FileItem>("SELECT id, page_id, name, size FROM files WHERE page_id = $1 AND ready ORDER BY id", [id]);
