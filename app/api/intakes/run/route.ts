import { after } from "next/server";
import { getRole } from "@/lib/auth.ts";
import { runIntakes } from "@/lib/intakes.ts";

export const maxDuration = 300;

/** 기다리는 자료가 있으면 이어서 정리합니다. 자료 화면이 열려 있는 동안 몇 초마다 부릅니다. */
export async function POST() {
  if ((await getRole()) !== "editor") return Response.json({ error: "편집 권한이 필요합니다." }, { status: 403 });
  after(runIntakes);
  return Response.json({ ok: true });
}
