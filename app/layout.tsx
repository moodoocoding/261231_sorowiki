import type { Metadata } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { Header } from "@/components/Header.tsx";
import { getRole } from "@/lib/auth.ts";
import { countReview } from "@/lib/intakes.ts";
import { siteName } from "@/lib/site.ts";

export const dynamic = "force-dynamic";
export const generateMetadata = (): Metadata => ({
  title: { default: siteName(), template: `%s | ${siteName()}` },
  description: "학교 업무 안내와 자료를 한곳에서 보는 위키",
});

export default async function Layout({ children }: { children: React.ReactNode }) {
  const role = await getRole();
  return (
    <html lang="ko">
      <body>
        {role ? <><Header site={siteName()} editor={role === "editor"} review={role === "editor" ? await countReview() : 0} /><main>{children}</main></> : children}
      </body>
    </html>
  );
}
