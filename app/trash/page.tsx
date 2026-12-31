import { untrashPage } from "@/app/actions.ts";
import { requireEditor } from "@/lib/auth.ts";
import { formatDateTime } from "@/lib/format.ts";
import { listTrash } from "@/lib/pages.ts";

export const metadata = { title: "휴지통" };
export default async function Page() {
  await requireEditor("/trash");
  const pages = await listTrash();
  return (
    <div className="narrow">
      <h1>휴지통</h1>
      <p className="muted">지운 안내와 첨부 파일은 여기에 남아 있으며 다시 꺼낼 수 있습니다.</p>
      {pages.length ? (
        <ul className="files">
          {pages.map((p) => (
            <li key={p.id}>
              <span className="name">{p.title}</span>
              <span className="muted">{formatDateTime(p.updated_at)}</span>
              <form action={untrashPage}><input type="hidden" name="id" value={p.id} /><button className="btn">다시 꺼내기</button></form>
            </li>
          ))}
        </ul>
      ) : <p className="empty">휴지통이 비어 있습니다.</p>}
    </div>
  );
}
