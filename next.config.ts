import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: [
    "pdf-to-png-converter",
    "@napi-rs/canvas",
    "googleapis",
    "google-auth-library",
    "@google/generative-ai",
    "openai",
    "grammy",
    "nodemailer",
    "node-cron",
    "pino",
    "postgres",
  ],
  experimental: {
    serverActions: { bodySizeLimit: "5mb" },
  },
};

export default nextConfig;
