import { createHmac } from "node:crypto";
import path from "node:path";
import type { NextConfig } from "next";

// What a page calls to save something has a name made with this key. A new key in every build would leave
// the pages already open calling names the new version doesn't know, and what was typed there would be lost;
// made from a secret the server has anyway, the key stays the same from one version to the next.
const secret = process.env.VAPID_PRIVATE_KEY;
if (secret && !process.env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY) {
  process.env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY = createHmac("sha256", secret).update("brixa server actions").digest("base64");
}

const nextConfig: NextConfig = {
  // the PDF analysis needs its fonts on the server
  outputFileTracingIncludes: {
    "/properties/\\[id\\]/analysis": ["./lib/pdf/fonts/**/*"],
    "/a/\\[token\\]/pdf": ["./lib/pdf/fonts/**/*"],
    "/academy/certificate/\\[id\\]": ["./lib/pdf/fonts/**/*"],
  },
  turbopack: {
    // The parent CRM folder has its own package-lock.json — pin the root to this project.
    root: path.join(__dirname),
  },
  async headers() {
    return [
      {
        // Phones should always pick up the latest service worker.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
