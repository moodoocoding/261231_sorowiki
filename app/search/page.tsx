import { MenuLink } from "@/components/MenuLink.tsx";
import { requireViewer } from "@/lib/auth.ts";
import { categoryOf } from "@/lib/categories.ts";
import { searchPages } from "@/lib/pages.ts";

export const metadata = { title: "찾기" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q: raw } = await searchParams;
  const q = (Array.isArray(raw) ? raw[0] : raw ?? "").normalize("NFC").trim().slice(0, 100);
  await requireViewer(`/search?q=${encodeURIComponent(q)}`);
  const pages = await searchPages(q);
  return (
    <div className="narrow">
      <h1>{q ? `‘${q}’ 찾은 결과 ${pages.length}개` : "안내 찾기"}</h1>
      <ul className="rows">
        {pages.map((p) => <li key={p.id}><div><MenuLink page={p} />{p.summary && <p>{p.summary}</p>}</div><small>{categoryOf(p.category).name}</small></li>)}
      </ul>
      {!q && <p className="empty">위의 검색 칸에 낱말을 입력하세요. 제목, 본문, 태그, 첨부 파일 이름에서 찾아요.</p>}
      {q && !pages.length && <p className="empty">찾는 안내가 없어요. 낱말을 줄여서 다시 찾아보세요.</p>}
    </div>
  );
}
