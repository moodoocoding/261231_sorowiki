import { notFound } from "next/navigation";
import { PageForm } from "@/components/PageForm.tsx";
import { requireEditor } from "@/lib/auth.ts";
import { parseId } from "@/lib/format.ts";
import { getPage } from "@/lib/pages.ts";

export const metadata = { title: "안내 고치기" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = parseId((await params).id);
  if (!id) notFound();
  await requireEditor(`/pages/${id}/edit`);
  const page = await getPage(id);
  if (!page) notFound();
  const { version, title, icon, link, category, summary, body, tags, dates } = page;
  return (
    <div className="narrow">
      <h1>안내 고치기</h1>
      <PageForm key={version} draft={{ id, version, title, icon, link, category, summary, body, tags, dates }} />
    </div>
  );
}
