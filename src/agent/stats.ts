import { writeFileSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const STATS_PATH = join(process.cwd(), "data", "agent-stats.json");

export interface AgentStats {
  lastUpdated: string;
  walletBalanceEth: string;
  walletBalanceUsdc?: string;
  totalTxsSubmitted: number;
  totalFeesClaimedUsd?: string;
  lastTxHash?: string;
  lastError?: string;
  builderCode: string;
  agentWallet?: string;
  computeCostEstimateUsd?: string;
}

const defaultStats: AgentStats = {
  lastUpdated: new Date().toISOString(),
  walletBalanceEth: "0",
  totalTxsSubmitted: 0,
  builderCode: "baseagent",
};

function ensureDataDir() {
  const dir = join(process.cwd(), "data");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

export function readStats(): AgentStats {
  ensureDataDir();
  if (!existsSync(STATS_PATH)) return { ...defaultStats };
  try {
    const raw = readFileSync(STATS_PATH, "utf-8");
    return { ...defaultStats, ...JSON.parse(raw) };
  } catch {
    return { ...defaultStats };
  }
}

export function writeStats(update: Partial<AgentStats>) {
  ensureDataDir();
  const current = readStats();
  const next: AgentStats = {
    ...current,
    ...update,
    lastUpdated: new Date().toISOString(),
  };
  writeFileSync(STATS_PATH, JSON.stringify(next, null, 2), "utf-8");
  return next;
}

export function incrementTxs(txHash?: string) {
  const s = readStats();
  writeStats({
    totalTxsSubmitted: s.totalTxsSubmitted + 1,
    lastTxHash: txHash ?? s.lastTxHash,
  });
}

export function setLastError(err: string) {
  writeStats({ lastError: err });
}
