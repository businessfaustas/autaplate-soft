/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};

export default nextConfig;

// Tik diegiant į Cloudflare (npm run deploy:cf) – Vercel šito nenaudoja.
if (process.env.DEPLOY_TARGET === "cloudflare" || process.env.NODE_ENV === "development") {
  try { (await import("@opennextjs/cloudflare")).initOpenNextCloudflareForDev(); } catch { /* neprivaloma */ }
}
