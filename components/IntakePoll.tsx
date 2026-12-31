"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** 정리 중인 자료가 있는 동안 화면을 새로 고치고, 기다리는 자료를 이어서 시작합니다. */
export function IntakePoll() {
  const router = useRouter();
  useEffect(() => {
    const kick = () => { fetch("/api/intakes/run", { method: "POST" }).catch(() => {}); router.refresh(); };
    kick();
    const timer = setInterval(kick, 4000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
