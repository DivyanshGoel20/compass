/**
 * Compass agent on Base: Bankr + Uniswap + ERC-8021 builder codes.
 * Revenue: Compass (COM) protocol fees (0.5% of mint/redeem to agent) + Bankr token fees.
 * Every onchain tx is submitted with ERC-8021 attribution.
 */
import { config } from "./config.js";
import { submitWithAttribution, promptAndWait } from "./bankr.js";
import { getQuote, createSwap } from "./uniswap.js";
import { getBalanceEth, getBalanceUsdc } from "./balance.js";
import { readStats, writeStats, incrementTxs, setLastError } from "./stats.js";
import { sendToTelegram, isOpenClawConfigured } from "./openclaw.js";

const CHAIN_ID = config.baseChainId;
const WALLET = config.agentWalletAddress;

export async function runHealthCheck(): Promise<{ eth: string; usdc: string }> {
  if (!WALLET) {
    writeStats({
      walletBalanceEth: "0",
      walletBalanceUsdc: "0",
      builderCode: config.builderCode,
    });
    return { eth: "0", usdc: "0" };
  }
  const eth = await getBalanceEth(WALLET);
  const usdc = await getBalanceUsdc(WALLET);
  writeStats({
    walletBalanceEth: eth,
    walletBalanceUsdc: usdc,
    agentWallet: WALLET,
    builderCode: config.builderCode,
  });
  return { eth, usdc };
}

/**
 * Collect fees from Bankr token (if agent has launched a token). Uses prompt endpoint.
 */
export async function collectBankrFees(tokenName: string): Promise<string> {
  const response = await promptAndWait(`check fees for ${tokenName}`);
  const hasFees = response && !response.toLowerCase().includes("0");
  if (hasFees) {
    await promptAndWait(`claim my fees for ${tokenName}`);
    return response;
  }
  return response;
}

/**
 * Execute a Uniswap swap on Base with ERC-8021 attribution.
 */
export async function executeSwap(params: {
  tokenIn: string;
  tokenOut: string;
  amountWei: string;
  exactInput?: boolean;
}): Promise<{ txHash?: string; error?: string }> {
  if (!WALLET) return { error: "AGENT_WALLET_ADDRESS not set" };
  try {
    const quote = await getQuote({
      tokenIn: params.tokenIn,
      tokenOut: params.tokenOut,
      amount: params.amountWei,
      type: params.exactInput !== false ? "EXACT_INPUT" : "EXACT_OUTPUT",
      swapper: WALLET,
      slippageTolerance: 0.5,
    });

    const { swap } = await createSwap({ quote, simulateTransaction: false });
    if (!swap?.data) return { error: "No swap calldata" };

    const result = await submitWithAttribution(
      {
        to: swap.to as `0x${string}`,
        chainId: swap.chainId ?? CHAIN_ID,
        value: swap.value ?? "0",
        data: swap.data,
        gas: swap.gasLimit,
        maxFeePerGas: swap.maxFeePerGas,
        maxPriorityFeePerGas: swap.maxPriorityFeePerGas,
      },
      "Uniswap swap (agent)"
    );

    if (result.success && result.transactionHash) {
      incrementTxs(result.transactionHash);
      return { txHash: result.transactionHash };
    }
    return { error: result.error ?? "Submit failed" };
  } catch (e) {
    const err = e instanceof Error ? e.message : String(e);
    setLastError(err);
    return { error: err };
  }
}

/** Build a one-line status message for Telegram/dashboard. */
export function buildStatusMessage(opts?: { eth?: string; usdc?: string; lastTx?: string; error?: string }): string {
  const s = readStats();
  const eth = opts?.eth ?? s.walletBalanceEth ?? "0";
  const usdc = opts?.usdc ?? s.walletBalanceUsdc ?? "0";
  const lastTx = opts?.lastTx ?? s.lastTxHash;
  const err = opts?.error ?? s.lastError;
  let msg = `Balance Base: ${eth} ETH, ${usdc} USDC. Txs: ${s.totalTxsSubmitted ?? 0}.`;
  if (lastTx) msg += ` Last tx: ${String(lastTx).slice(0, 10)}…`;
  if (err) msg += ` Error: ${String(err).slice(0, 80)}`;
  return msg;
}

/**
 * One-shot: update stats (balance) and optionally claim Bankr fees.
 * If OpenClaw + Telegram are configured, sends a short status to your Telegram.
 */
export async function tick(tokenName?: string, notifyTelegram = true): Promise<void> {
  await runHealthCheck();
  if (tokenName) {
    try {
      await collectBankrFees(tokenName);
    } catch (e) {
      setLastError(e instanceof Error ? e.message : String(e));
    }
  }
  if (notifyTelegram && isOpenClawConfigured()) {
    void sendToTelegram(buildStatusMessage(), { name: "Compass" });
  }
}

// CLI
async function main() {
  const cmd = process.argv[2] ?? "health";
  if (cmd === "health") {
    const b = await runHealthCheck();
    console.log("Balance ETH:", b.eth, "USDC:", b.usdc);
    console.log("Stats:", readStats());
    return;
  }
  if (cmd === "collect" && process.argv[3]) {
    const out = await collectBankrFees(process.argv[3]);
    console.log(out);
    return;
  }
  if (cmd === "swap") {
    const tokenIn = process.argv[3] ?? config.baseUsdc;
    const tokenOut = process.argv[4] ?? config.nativeEth;
    const amount = process.argv[5] ?? "1000000"; // 1 USDC (6 decimals)
    const r = await executeSwap({
      tokenIn,
      tokenOut,
      amountWei: amount,
      exactInput: true,
    });
    console.log(r.txHash ? `Tx: ${r.txHash}` : `Error: ${r.error}`);
    return;
  }
  console.log("Usage: tsx src/agent/index.ts [health|collect <tokenName>|swap [tokenIn] [tokenOut] [amount]]");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
