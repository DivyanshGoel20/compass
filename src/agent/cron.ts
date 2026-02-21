/**
 * Cron entrypoint: run health check and fee collection on an interval.
 * Schedule via system cron or a process manager (e.g. every 6–24 hours).
 */
import { tick } from "./index.js";

const TOKEN_NAME = process.env.BANKR_TOKEN_NAME ?? "COM";
const INTERVAL_MS = Number(process.env.CRON_INTERVAL_MS) || 6 * 60 * 60 * 1000; // 6h default

async function run() {
  console.log("[cron]", new Date().toISOString(), "tick");
  try {
    await tick(TOKEN_NAME);
    console.log("[cron] done");
  } catch (e) {
    console.error("[cron] error", e);
  }
}

run();
setInterval(run, INTERVAL_MS);
