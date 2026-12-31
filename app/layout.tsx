import type { Metadata } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar.tsx";
import { getRole } from "@/lib/auth.ts";
import { listPages } from "@/lib/pages.ts";

export const dynamic = "force-dynamic";
const name = process.env.SITE_NAME || "소로위키";
export const metadata: Metadata = {
  title: { default: name, template: `%s | ${name}` },
  description: "학교 주요 사항과 문서를 함께 보는 자료실",
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  const role = await getRole();
  const pages = role ? await listPages() : [];
  return (
    <html lang="ko">
      <body>
        {role ? (
          <div className="shell">
            <Sidebar site={name} editor={role === "editor"}
              pages={pages.map(({ id, title, category }) => ({ id, title, category }))} />
            <main>{children}</main>
          </div>
        ) : children}
      </body>
    </html>
  );
}
