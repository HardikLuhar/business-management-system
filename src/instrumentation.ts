/**
 * Next.js Instrumentation Hook
 * This file runs ONLY when the server starts, not during build.
 * Used to initialize the backup scheduler.
 */
export async function register() {
  // Only run on the Node.js server runtime (not Edge, not build)
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { initBackupScheduler } = await import("./lib/cronService");
    initBackupScheduler().catch((err) => {
      console.error("[Instrumentation] Failed to start backup scheduler:", err);
    });
  }
}
