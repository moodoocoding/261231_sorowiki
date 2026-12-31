import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm.tsx";
import { getRole } from "@/lib/auth.ts";
import { safeNext } from "@/lib/format.ts";
import { siteName } from "@/lib/site.ts";

export const metadata = { title: "로그인" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { next, need } = await searchParams;
  const role = await getRole();
  if (role === "editor" || (role && need !== "editor")) redirect(safeNext(next));
  return (
    <div className="login">
      <LoginForm site={siteName()} next={safeNext(next)} needEditor={need === "editor"} />
    </div>
  );
}
