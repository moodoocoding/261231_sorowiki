import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg", "kordoc", "sharp"],
  // 쓰지 않는 글자 인식 엔진과 시험용 DB를 배포 묶음에서 뺍니다.
  outputFileTracingExcludes: { "/**": ["node_modules/onnxruntime-node/**", "node_modules/@huggingface/**"] },
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};
export default config;
