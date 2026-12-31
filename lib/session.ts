import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export type Role = "viewer" | "editor";
export type AuthConfig = { viewer: string; editor: string; secret: string };
export const SESSION_DAYS = 30;

export function readConfig(env: Record<string, string | undefined> = process.env): AuthConfig | null {
  const viewer = env.VIEWER_PASSWORD ?? "";
  const editor = env.EDITOR_PASSWORD ?? "";
  const secret = env.SESSION_SECRET ?? "";
  if (!viewer || !editor || viewer === editor || secret.length < 32) return null;
  return { viewer, editor, secret };
}

const same = (a: string, b: string) => {
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(a), h(b));
};

export function roleForPassword(input: string, c: AuthConfig): Role | null {
  const editor = same(input, c.editor);
  const viewer = same(input, c.viewer);
  return editor ? "editor" : viewer ? "viewer" : null;
}

// 서명에 해당 비밀번호를 섞어, 비밀번호를 바꾸면 기존 로그인이 모두 풀리게 합니다.
const sign = (payload: string, role: Role, c: AuthConfig) =>
  createHmac("sha256", c.secret).update(`${payload}\n${c[role]}`).digest("base64url");

export function createToken(role: Role, c: AuthConfig, now = Date.now()) {
  const payload = `${role}.${now + SESSION_DAYS * 86_400_000}`;
  return `${payload}.${sign(payload, role, c)}`;
}

export function verifyToken(token: string | undefined, c: AuthConfig, now = Date.now()): Role | null {
  const [role, exp, sig, extra] = (token ?? "").split(".");
  if ((role !== "viewer" && role !== "editor") || !exp || !sig || extra !== undefined) return null;
  if (!same(sig, sign(`${role}.${exp}`, role, c))) return null;
  return Number(exp) > now ? role : null;
}
