// Build entry used by `npm run build` (also on Vercel).
// Fills in DATABASE_URL_UNPOOLED from DATABASE_URL when only one is set, and explains clearly
// (in Hebrew and English) what to do when no database is connected yet.
import { execSync } from "node:child_process";

try {
  process.loadEnvFile?.(".env"); // local development; on Vercel variables come from the project settings
} catch {}

const env = { ...process.env };
env.DATABASE_URL ||= env.POSTGRES_PRISMA_URL || env.POSTGRES_URL || env.DATABASE_URL_UNPOOLED;
env.DATABASE_URL_UNPOOLED ||= env.POSTGRES_URL_NON_POOLING || env.DATABASE_URL;

if (!env.DATABASE_URL) {
  console.error(`
================================================================
  לא חובר מסד נתונים עדיין.
  ב-Vercel: לשונית Storage ← Create Database ← Neon (Free),
  לחברו לפרויקט, ואז Deployments ← Redeploy. ראו DEPLOY.md שלב 3.

  No database connected yet (DATABASE_URL is missing).
  Connect a Neon database in the Vercel "Storage" tab, then redeploy.
================================================================
`);
  process.exit(1);
}

const run = (cmd) => execSync(cmd, { stdio: "inherit", env });
run("npx prisma generate");
run("npx prisma db push --skip-generate");
run("npx tsx prisma/seed.ts");
run("npx next build");
