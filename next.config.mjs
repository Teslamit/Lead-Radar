/** @type {import('next').NextConfig} */
const isProd = process.env.NODE_ENV === "production";
if (isProd && !process.env.APP_URL && !process.env.NEXT_DIST_DIR) {
  console.warn("!! APP_URL is not set. Set it (for example https://yourdomain.com) BEFORE building: the share image and page tags are made at build time.");
}

const nextConfig = {
  // The tests build into their own folder so they never clash with a running dev server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  async rewrites() {
    return [{ source: "/.well-known/security.txt", destination: "/api/security-txt" }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Only over HTTPS in production: tells browsers never to use plain http for this site.
          ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
        ],
      },
    ];
  },
};

export default nextConfig;
