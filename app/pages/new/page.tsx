import { PageForm } from "@/components/PageForm.tsx";
import { requireEditor } from "@/lib/auth.ts";

export const metadata = { title: "새 문서" };
export default async function Page() {
  await requireEditor("/pages/new");
  return (
    <div className="narrow">
      <h1>새 문서</h1>
      <PageForm draft={{ title: "", category: "", summary: "", body: "", tags: [], dates: [] }} />
    </div>
  );
}
