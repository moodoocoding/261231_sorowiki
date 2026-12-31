import "server-only";
import { AwsClient } from "aws4fetch";

// S3 방식 파일 저장소(Neon, Cloudflare R2 등). 설정하지 않으면 파일도 DB에 저장합니다.
// Vercel이 AWS_로 시작하는 이름을 쓰기 때문에 S3_로 시작하는 이름을 씁니다.
const NAMES = ["S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"] as const;

function config() {
  const set = NAMES.filter((n) => process.env[n]);
  if (!set.length) return null;
  if (set.length < NAMES.length)
    throw new Error(`파일 저장소 설정이 빠졌습니다: ${NAMES.filter((n) => !process.env[n]).join(", ")}`);
  return {
    base: `${process.env.S3_ENDPOINT!.replace(/\/+$/, "")}/${process.env.S3_BUCKET}`,
    client: new AwsClient({
      accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
      service: "s3", region: process.env.S3_REGION || "auto", retries: 3,
    }),
  };
}

export const hasObjectStorage = () => config() !== null;

async function call(method: "GET" | "PUT" | "DELETE", key: string, body?: Uint8Array<ArrayBuffer>) {
  const c = config();
  if (!c) throw new Error("파일 저장소가 설정되지 않았습니다.");
  const res = await c.client.fetch(`${c.base}/${key}`, { method, body, signal: AbortSignal.timeout(60_000) });
  if (!res.ok && !(method === "DELETE" && res.status === 404)) {
    console.error("파일 저장소 오류", method, res.status, (await res.text()).slice(0, 300));
    throw new Error("파일 저장소에 연결하지 못했습니다.");
  }
  return res;
}

export const putObject = async (key: string, body: Uint8Array<ArrayBuffer>) => { await (await call("PUT", key, body)).body?.cancel(); };
export const getObject = async (key: string) => new Uint8Array(await (await call("GET", key)).arrayBuffer());
export const deleteObject = async (key: string) => { await (await call("DELETE", key)).body?.cancel(); };
