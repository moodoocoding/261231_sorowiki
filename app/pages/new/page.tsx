import { PageForm } from "@/components/PageForm.tsx";
import { requireEditor } from "@/lib/auth.ts";
import { findCategory } from "@/lib/categories.ts";

export const metadata = { title: "새 안내" };
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  await requireEditor("/pages/new");
  return (
    <div className="narrow">
      <h1>새 안내</h1>
      <PageForm draft={{ title: "", icon: "", link: "", category: findCategory(c ?? "")?.slug ?? "", summary: "", body: "", tags: [], dates: [] }} />
    </div>
  );
}
