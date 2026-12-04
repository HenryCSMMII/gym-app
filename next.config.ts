import type { NextConfig } from "next";

// Valida las variables de entorno al arrancar (dev/build). Ver src/lib/env.ts.
import "./src/lib/env";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
