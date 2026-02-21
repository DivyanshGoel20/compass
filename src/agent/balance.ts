import { createPublicClient, http, formatEther, formatUnits } from "viem";
import { base } from "viem/chains";
import { config } from "./config.js";

const USDC_ABI = [
  {
    inputs: [{ name: "account", type: "address" }],
    name: "balanceOf",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  { inputs: [], name: "decimals", outputs: [{ name: "", type: "uint8" }], stateMutability: "view", type: "function" },
] as const;

const client = createPublicClient({
  chain: base,
  transport: http(),
});

export async function getBalanceEth(address: `0x${string}`): Promise<string> {
  const balance = await client.getBalance({ address });
  return formatEther(balance);
}

export async function getBalanceUsdc(address: `0x${string}`): Promise<string> {
  const balance = await client.readContract({
    address: config.baseUsdc as `0x${string}`,
    abi: USDC_ABI,
    functionName: "balanceOf",
    args: [address],
  });
  return formatUnits(balance, 6);
}
