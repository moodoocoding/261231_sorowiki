import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readConfig, verifyToken, type Role } from "./session.ts";

export const COOKIE = "sorowiki_session";

export async function getRole(): Promise<Role | null> {
  const config = readConfig();
  const token = (await cookies()).get(COOKIE)?.value;
  return config ? verifyToken(token, config) : null;
}

export async function requireViewer(next = "/"): Promise<Role> {
  const role = await getRole();
  if (!role) redirect(`/login?next=${encodeURIComponent(next)}`);
  return role;
}

export async function requireEditor(next = "/") {
  if ((await requireViewer(next)) !== "editor") redirect("/login?need=editor&next=" + encodeURIComponent(next));
}
