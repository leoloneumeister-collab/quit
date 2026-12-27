import type { NextConfig } from "next";

const config: NextConfig = {
  turbopack: { root: __dirname },
  // Das Umwandelprogramm muss mit auf den Server
  serverExternalPackages: ["ffmpeg-static"],
  outputFileTracingIncludes: { "/api/medien": ["./node_modules/ffmpeg-static/ffmpeg"] },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
    // Wenige Größen: weniger Bildumwandlungen. Die 420 nutzt auch das Lagerfeuer (components/Stationen.ts).
    deviceSizes: [828],
    imageSizes: [420],
    minimumCacheTTL: 2678400,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noimageindex" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};
export default config;
