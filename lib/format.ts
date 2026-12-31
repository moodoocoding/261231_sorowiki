export type KeyDate = { date: string; label: string };

/** 서울 기준 오늘 날짜 (YYYY-MM-DD) */
export const today = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

export const formatDateTime = (d: Date | string) =>
  new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" }).format(new Date(d));

export const formatDay = (iso: string) =>
  new Intl.DateTimeFormat("ko-KR", { timeZone: "UTC", month: "long", day: "numeric", weekday: "short" }).format(
    new Date(`${iso}T00:00:00Z`),
  );

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
  return `${(bytes / 1024 ** 3).toFixed(1)}GB`;
}

export function isValidDate(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export const parseId = (s: string) => (/^[1-9]\d{0,8}$/.test(s) ? Number(s) : null);

/** 입력한 글의 첫 글자(여러 부호로 된 이모지도 하나로 셉니다) */
export const firstEmoji = (s: string) => [...new Intl.Segmenter("ko").segment(s.trim())][0]?.segment.slice(0, 32) ?? "";

/** 쉼표나 #으로 구분한 태그. 중복은 하나로 합칩니다. */
export const parseTags = (s: string) =>
  [...new Set(s.split(/[,#\n]/).map((t) => t.trim().slice(0, 30)).filter(Boolean))].slice(0, 12);

/** ILIKE 검색어의 특수문자를 글자 그대로 찾도록 바꿉니다. */
export const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

/** [[문서 제목]]을 해당 문서 링크로 바꿉니다. 없는 제목은 글자만 남깁니다. */
export function linkWikiTitles(body: string, pages: { id: number; title: string }[]) {
  // 제목이 같으면 목록의 앞쪽(최근에 고친) 문서로 연결합니다.
  const ids = new Map(pages.toReversed().map((p) => [p.title.trim(), p.id]));
  return body.replace(/\[\[([^[\]\n]+)\]\]/g, (_, raw: string) => {
    const id = ids.get(raw.trim());
    return id ? `[${raw.trim()}](/pages/${id})` : raw.trim();
  });
}

/** 바깥 주소. http(s)만 받고, 앞을 빼고 적으면 https를 붙입니다. 잘못된 주소는 null */
export function cleanLink(s: string) {
  const raw = s.trim();
  if (!raw) return "";
  if (raw.length > 2000 || /\s/.test(raw)) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

/** 로그인 뒤 돌아갈 주소. 외부 사이트로는 보내지 않습니다. */
export const safeNext = (s: unknown) =>
  typeof s === "string" && /^\/(?![/\\])[^\\\s]*$/.test(s) ? s : "/";
