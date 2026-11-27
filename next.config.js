// Static export so the demo can live on GitHub Pages at /gym-demo (set NEXT_PUBLIC_BASE_PATH="" for a root host such as Vercel).
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "/gym-demo";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "export",
  basePath,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

module.exports = nextConfig;
