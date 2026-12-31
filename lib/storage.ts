import "server-only";
import { AwsClient } from "aws4fetch";

// S3 방식 파일 저장소(Neon, Cloudflare R2 등). 설정하지 않으면 파일도 DB에 저장합니다.
// Vercel이 AWS_로 시작하는 이름을 쓰기 때문에 S3_로 시작하는 이름을 씁니다.
const NAMES = ["S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"] as const;

/** 편집자에게 그대로 보여 줄 수 있는 오류. 비밀 값은 넣지 않습니다. */
export class StorageError extends Error {}

// 붙여넣을 때 딸려 온 빈칸과 따옴표는 뺍니다.
const env = (n: string) => (process.env[n] ?? "").trim().replace(/^(["'])(.*)\1$/, "$2").trim();

function explain(status: number, code: string) {
  if (code === "InvalidAccessKeyId") return "S3_ACCESS_KEY_ID 값이 맞지 않습니다.";
  if (code === "SignatureDoesNotMatch") return "S3_SECRET_ACCESS_KEY 값이 맞지 않습니다.";
  if (code === "NoSuchBucket") return "S3_BUCKET 이름이 맞지 않습니다.";
  if (code === "AccessDenied") return "저장소 키에 읽기·쓰기 권한이 없습니다.";
  return `파일 저장소가 요청을 거절했습니다. (${status}${/^\w+$/.test(code) ? ` ${code}` : ""})`;
}

function config() {
  const set = NAMES.filter((n) => env(n));
  if (!set.length) return null;
  if (set.length < NAMES.length)
    throw new StorageError(`파일 저장소 설정이 빠졌습니다: ${NAMES.filter((n) => !env(n)).join(", ")}`);
  if (!/^https?:\/\/[^\s/]+\/*$/.test(env("S3_ENDPOINT")))
    throw new StorageError("S3_ENDPOINT는 https://로 시작하는 주소만 넣어야 합니다.");
  return {
    base: `${env("S3_ENDPOINT").replace(/\/+$/, "")}/${env("S3_BUCKET")}`,
    client: new AwsClient({
      accessKeyId: env("S3_ACCESS_KEY_ID"), secretAccessKey: env("S3_SECRET_ACCESS_KEY"),
      service: "s3", region: env("S3_REGION") || "auto",
    }),
  };
}

export const hasObjectStorage = () => config() !== null;

async function call(method: "GET" | "PUT" | "DELETE", key: string, body?: Uint8Array<ArrayBuffer>) {
  const c = config();
  if (!c) throw new Error("파일 저장소가 설정되지 않았습니다.");
  let res!: Response;
  for (let attempt = 1; attempt <= 3; attempt++) {
    // 서명한 Request를 그대로 보내면 Next.js가 본문을 스트림으로 바꿔 Content-Length가 빠지고,
    // 저장소가 501로 거절합니다. 그래서 주소, 헤더, 본문을 따로 넘깁니다.
    const signed = await c.client.sign(`${c.base}/${key}`, { method, body });
    res = await fetch(signed.url, {
      method, headers: signed.headers, body, cache: "no-store", signal: AbortSignal.timeout(60_000),
    }).catch((e) => {
      console.error("파일 저장소 연결 실패", method, e);
      throw new StorageError("파일 저장소에 연결하지 못했습니다. S3_ENDPOINT 주소를 확인해 주세요.");
    });
    if (attempt === 3 || res.status === 501 || (res.status < 500 && res.status !== 429)) break;
    await res.body?.cancel();
    await new Promise((r) => setTimeout(r, 200 * attempt));
  }
  if (!res.ok && !(method === "DELETE" && res.status === 404)) {
    const text = await res.text();
    console.error("파일 저장소 오류", method, res.status, text.slice(0, 300));
    throw new StorageError(explain(res.status, /<Code>([^<]*)<\/Code>/.exec(text)?.[1] ?? ""));
  }
  return res;
}

export const putObject = async (key: string, body: Uint8Array<ArrayBuffer>) => { await (await call("PUT", key, body)).body?.cancel(); };
export const getObject = async (key: string) => new Uint8Array(await (await call("GET", key)).arrayBuffer());
export const deleteObject = async (key: string) => { await (await call("DELETE", key)).body?.cancel(); };
