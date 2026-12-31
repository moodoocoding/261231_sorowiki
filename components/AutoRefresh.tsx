"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** 화면을 보고 있는 동안 30초마다, 그리고 다시 돌아왔을 때 새 내용을 받아 옵니다. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => { if (!document.hidden) router.refresh(); };
    const timer = setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [router]);
  return null;
}
