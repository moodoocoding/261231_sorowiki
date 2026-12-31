import { after } from "next/server";
import { getRole } from "@/lib/auth.ts";
import { parseId } from "@/lib/format.ts";
import { runIntakes, submitIntake } from "@/lib/intakes.ts";

export const maxDuration = 300;

/** 파일을 다 올렸다고 알리면 정리를 시작합니다. */
export async function PUT(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if ((await getRole()) !== "editor") return Response.json({ error: "편집 권한이 필요합니다." }, { status: 403 });
  const id = parseId((await params).id);
  if (!id || !(await submitIntake(id))) return Response.json({ error: "파일이 모두 올라오지 않았어요. 다시 넣어 주세요." }, { status: 409 });
  after(runIntakes);
  return Response.json({ ok: true });
}
