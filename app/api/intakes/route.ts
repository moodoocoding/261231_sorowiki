import { getRole } from "@/lib/auth.ts";
import { cleanStale } from "@/lib/files.ts";
import { createIntake } from "@/lib/intakes.ts";
import { aiReady } from "@/lib/organizer.ts";

export async function POST(req: Request) {
  if ((await getRole()) !== "editor") return Response.json({ error: "편집 권한이 필요합니다." }, { status: 403 });
  if (!aiReady()) return Response.json({ error: "AI가 아직 연결되지 않았어요. 관리자에게 알려 주세요." }, { status: 503 });
  const { hint } = (await req.json().catch(() => ({}))) as { hint?: unknown };
  await cleanStale();
  return Response.json(await createIntake(typeof hint === "string" ? hint.trim().slice(0, 500) : ""));
}
