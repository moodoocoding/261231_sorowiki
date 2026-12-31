import Link from "next/link";
import { notFound } from "next/navigation";
import { move } from "@/app/actions.ts";
import { MenuLink } from "@/components/MenuLink.tsx";
import { requireViewer } from "@/lib/auth.ts";
import { categoryOf, findCategory } from "@/lib/categories.ts";
import { listPages } from "@/lib/pages.ts";

type Props = { params: Promise<{ slug: string }> };
export const generateMetadata = async ({ params }: Props) => ({ title: findCategory((await params).slug)?.name });

export default async function Page({ params }: Props) {
  const category = findCategory((await params).slug);
  if (!category) notFound();
  const editor = (await requireViewer(`/category/${category.slug}`)) === "editor";
  const pages = (await listPages()).filter((p) => categoryOf(p.category).slug === category.slug);
  return (
    <div className="narrow">
      <div className="crumb"><Link href="/">홈</Link><b>{category.name}</b></div>
      <h1 className="band" style={{ background: category.color }}><span aria-hidden="true">{category.icon}</span> {category.name}</h1>
      <ul className="rows">
        {pages.map((p, i) => (
          <li key={p.id}>
            <MenuLink page={p} />
            {editor && (
              <form action={move} className="row">
                <input type="hidden" name="id" value={p.id} />
                <button className="btn small" name="to" value="up" disabled={i === 0} aria-label={`${p.title} 위로`}>↑</button>
                <button className="btn small" name="to" value="down" disabled={i === pages.length - 1} aria-label={`${p.title} 아래로`}>↓</button>
                <Link className="btn small" href={`/pages/${p.id}/edit`} aria-label={`${p.title} 고치기`}>고치기</Link>
              </form>
            )}
          </li>
        ))}
      </ul>
      {!pages.length && <p className="empty">아직 안내가 없어요.</p>}
      {editor && <Link className="btn primary" href={`/pages/new?c=${category.slug}`}>이 묶음에 안내 넣기</Link>}
    </div>
  );
}
