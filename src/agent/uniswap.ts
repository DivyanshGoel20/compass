import { config } from "./config.js";

const API = config.uniswapTradeApi;
const API_KEY = config.uniswapApiKey;
const CHAIN_ID = config.baseChainId;

export interface QuoteParams {
  tokenIn: string;
  tokenOut: string;
  amount: string;
  type?: "EXACT_INPUT" | "EXACT_OUTPUT";
  swapper: string;
  slippageTolerance?: number;
}

export interface QuoteResponse {
  quoteId?: string;
  input?: { token: string; amount: string };
  output?: { token: string; amount: string; recipient?: string };
  chainId?: number;
  route?: unknown[];
  gasUseEstimate?: string;
  maxFeePerGas?: string;
  maxPriorityFeePerGas?: string;
  permitData?: unknown;
}

export interface SwapRequestParams {
  quote: QuoteResponse;
  signature?: string;
  permitData?: unknown;
  simulateTransaction?: boolean;
}

export interface SwapTransaction {
  to: string;
  from?: string;
  data: string;
  value: string;
  chainId: number;
  gasLimit?: string;
  maxFeePerGas?: string;
  maxPriorityFeePerGas?: string;
}

/**
 * Get a swap quote from Uniswap Trade API (Base).
 */
export async function getQuote(params: QuoteParams): Promise<QuoteResponse> {
  const body = {
    tokenIn: params.tokenIn,
    tokenOut: params.tokenOut,
    tokenInChainId: CHAIN_ID,
    tokenOutChainId: CHAIN_ID,
    amount: params.amount,
    type: params.type ?? "EXACT_INPUT",
    swapper: params.swapper,
    slippageTolerance: params.slippageTolerance ?? 0.5,
  };

  const res = await fetch(`${API}/quote`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": API_KEY,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail ?? `Quote failed: ${res.status}`);
  }
  return res.json();
}

/**
 * Create swap calldata from a quote (and optional permit).
 */
export async function createSwap(params: SwapRequestParams): Promise<{
  swap?: SwapTransaction;
  gasFee?: string;
}> {
  const body: Record<string, unknown> = {
    quote: params.quote,
    simulateTransaction: params.simulateTransaction ?? false,
  };
  if (params.signature) body.signature = params.signature;
  if (params.permitData) body.permitData = params.permitData;

  const res = await fetch(`${API}/swap`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": API_KEY,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail ?? `Swap create failed: ${res.status}`);
  }
  const data = (await res.json()) as { swap?: SwapTransaction; gasFee?: string };
  return data;
}
