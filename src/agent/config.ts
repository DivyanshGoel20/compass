const BASE_CHAIN_ID = 8453;
const BANKR_AGENT_URL = "https://api.bankr.bot/agent";
const UNISWAP_TRADE_API = "https://trade-api.uniswap.org/v1";

// Base mainnet
const BASE_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" as const;
const WETH_BASE = "0x4200000000000000000000000000000000000006" as const;
const NATIVE_ETH = "0x0000000000000000000000000000000000000000" as const;

export const config = {
  baseChainId: BASE_CHAIN_ID,
  bankrAgentUrl: BANKR_AGENT_URL,
  uniswapTradeApi: UNISWAP_TRADE_API,
  baseUsdc: BASE_USDC,
  wethBase: WETH_BASE,
  nativeEth: NATIVE_ETH,
  builderCode: process.env.BUILDER_CODE || process.env.ERC8021_CODE || "baseagent",
  bankrApiKey: process.env.BANKR_API_KEY!,
  uniswapApiKey: process.env.UNISWAP_API_KEY!,
  agentWalletAddress: process.env.AGENT_WALLET_ADDRESS as `0x${string}` | undefined,
  compassContract: process.env.COMPASS_CONTRACT as `0x${string}` | undefined,
} as const;
