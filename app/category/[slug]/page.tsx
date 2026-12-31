import { notFound } from "next/navigation";
import { PageList } from "@/components/PageList.tsx";
import { requireViewer } from "@/lib/auth.ts";
import { findCategory } from "@/lib/categories.ts";
import { listPages } from "@/lib/pages.ts";

type Props = { params: Promise<{ slug: string }> };
export const generateMetadata = async ({ params }: Props) => ({ title: findCategory((await params).slug)?.name });

export default async function Page({ params }: Props) {
  const category = findCategory((await params).slug);
  if (!category) notFound();
  await requireViewer(`/category/${category.slug}`);
  const pages = (await listPages()).filter((p) => p.category === category.slug);
  return (
    <div className="wrap">
      <h1>{category.name}</h1>
      <p className="muted">{category.hint}</p>
      <PageList pages={pages} empty="이 분류에는 아직 문서가 없습니다." />
    </div>
  );
}
