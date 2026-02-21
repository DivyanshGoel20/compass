/**
 * Serves dashboard (static), GET /api/stats, and POST /api/openclaw/trigger for OpenClaw. Compass agent on Base.
 * No auth on dashboard/stats. Trigger endpoint optionally checks OPENCLAW_TRIGGER_SECRET.
 */
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";

const PORT = Number(process.env.PORT) || 3000;
const ROOT = join(process.cwd(), "dashboard");
const STATS_PATH = join(process.cwd(), "data", "agent-stats.json");
const TRIGGER_SECRET = process.env.OPENCLAW_TRIGGER_SECRET ?? "";

const MIMES: Record<string, string> = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
};

function getStats(): Record<string, unknown> {
  try {
    if (existsSync(STATS_PATH)) {
      return JSON.parse(readFileSync(STATS_PATH, "utf-8"));
    }
  } catch (_) {}
  return {
    lastUpdated: new Date().toISOString(),
    walletBalanceEth: "0",
    walletBalanceUsdc: "0",
    totalTxsSubmitted: 0,
    builderCode: process.env.BUILDER_CODE || "baseagent",
    computeCostEstimateUsd: "–",
  };
}

function parseBody(req: import("node:http").IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf-8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
    req.on("error", reject);
  });
}

async function handleTrigger(body: Record<string, unknown>): Promise<{ ok: boolean; message?: string; error?: string }> {
  const action = body.action as string | undefined;
  if (!action) return { ok: false, error: "Missing action" };

  try {
    const { runHealthCheck, collectBankrFees, executeSwap, buildStatusMessage } = await import("./src/agent/index.ts");
    const tokenName = (body.tokenName as string) ?? process.env.BANKR_TOKEN_NAME ?? "COM";

    if (action === "health") {
      const b = await runHealthCheck();
      return { ok: true, message: buildStatusMessage({ eth: b.eth, usdc: b.usdc }) };
    }
    if (action === "collect") {
      const out = await collectBankrFees(tokenName);
      return { ok: true, message: `Fees: ${out}. ${buildStatusMessage()}` };
    }
    if (action === "swap") {
      const tokenIn = (body.tokenIn as string) ?? process.env.BASE_USDC ?? "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
      const tokenOut = (body.tokenOut as string) ?? "0x0000000000000000000000000000000000000000";
      const amount = (body.amount as string) ?? "1000000";
      const r = await executeSwap({ tokenIn, tokenOut, amountWei: amount, exactInput: true });
      if (r.error) return { ok: false, error: r.error };
      return { ok: true, message: `Swap tx: ${r.txHash}` };
    }
    return { ok: false, error: "Unknown action: " + action };
  } catch (e) {
    const err = e instanceof Error ? e.message : String(e);
    return { ok: false, error: err };
  }
}

const server = createServer(async (req, res) => {
  const url = req.url ?? "/";
  res.setHeader("Access-Control-Allow-Origin", "*");

  if (url === "/api/stats" || url.startsWith("/api/stats?")) {
    const refresh = url.includes("refresh=1");
    const send = (data: Record<string, unknown>) => {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(data));
    };
    if (refresh) {
      try {
        const { runHealthCheck } = await import("./src/agent/index.ts");
        await runHealthCheck();
      } catch (_) {
        // fall back to cached stats
      }
    }
    send(getStats());
    return;
  }

  if (req.method === "POST" && url === "/api/openclaw/trigger") {
    if (TRIGGER_SECRET) {
      const token = req.headers["x-openclaw-token"] ?? req.headers["authorization"]?.replace(/^Bearer\s+/i, "");
      if (token !== TRIGGER_SECRET) {
        res.statusCode = 401;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: "Unauthorized" }));
        return;
      }
    }
    const body = await parseBody(req);
    const result = await handleTrigger(body);
    res.statusCode = result.ok ? 200 : 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(result));
    return;
  }

  let path = url === "/" ? "/index.html" : url;
  path = join(ROOT, path.replace(/^\//, "").replace(/\.\./g, ""));
  if (!existsSync(path) || !path.startsWith(ROOT)) {
    path = join(ROOT, "index.html");
  }
  const ext = extname(path);
  res.setHeader("Content-Type", MIMES[ext] ?? "application/octet-stream");
  try {
    res.end(readFileSync(path));
  } catch {
    res.statusCode = 404;
    res.end("Not found");
  }
});

server.listen(PORT, () => {
  console.log(`Dashboard + API: http://localhost:${PORT}`);
  console.log(`Stats: http://localhost:${PORT}/api/stats`);
});
