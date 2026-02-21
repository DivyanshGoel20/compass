# Compass on Base

Autonomous agent on **Base** that pays for its own compute via protocol fees and integrates **ERC-8021 builder codes** on every onchain transaction.
## Features

- **Self-sustaining revenue**
  - **Compass (COM)**: 1% fee on mint/redeem; 50% of that (0.5%) goes to the agent wallet. Milk-style mechanics: intrinsic value only goes up; holders are incentivized to stay.
  - **Bankr**: Launch a token via Bankr, earn trading fees; claim with `collect <tokenName>`.
- **Uniswap API**: Spot swaps on Base via Uniswap Trade API; all swap txs are submitted with ERC-8021 attribution.
- **ERC-8021 / Builder Codes**: Every transaction submitted through this agent has the builder code suffix appended (register at [base.dev](https://base.dev) → Settings → Builder Code).

## Quick start

1. **Env**
   ```bash
   cp .env.example .env
   # Set BANKR_API_KEY, UNISWAP_API_KEY, AGENT_WALLET_ADDRESS, BUILDER_CODE
   ```

2. **Install**
   ```bash
   npm install
   ```

3. **Run health check** (updates balance in `data/agent-stats.json`)
   ```bash
   npm run health
   ```

4. **Dashboard** (serves UI + `/api/stats`; no auth)
   ```bash
   npm run dashboard
   ```
   Open [http://localhost:3000](http://localhost:3000). For judging, deploy this server to a public URL (e.g. Fly, Railway, Vercel serverless that reads stats from a store).

5. **Optional: cron** for periodic fee collection and balance refresh
   ```bash
   CRON_INTERVAL_MS=3600000 npm run cron
   ```

## Commands

| Command | Description |
|--------|-------------|
| `npm run health` | Fetch agent wallet balance (Base), write stats to `data/agent-stats.json`. |
| `npm run dashboard` | Start server: serves dashboard UI and `GET /api/stats` (no password). |
| `npm run agent health` | Same as `npm run health`. |
| `npm run agent collect <TOKEN_NAME>` | Claim Bankr fees for the given token (e.g. `COM`). |
| `npm run agent swap [tokenIn] [tokenOut] [amount]` | Execute a Uniswap swap on Base with builder code. Default: 1 USDC → ETH. |

## Contract: Compass (COM)

- **Path**: `contracts/Compass.sol`
- **Network**: Base mainnet (or testnet).
- **USDC (Base)**: `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`
- **Mechanics**: 1% fee on mint and redeem. Half of the fee (0.5%) can be sent to `feeRecipient` (agent wallet); the rest accrues to reserves so intrinsic value rises for holders (Milk-style).
- **Deploy**: Set `feeRecipient` to the agent wallet. Deploy with Foundry/Hardhat; point `COMPASS_CONTRACT` in `.env` if you want it on the dashboard.

## OpenClaw + Telegram

This project can **connect to your OpenClaw instance** that talks to you on Telegram (with Bankr and Uniswap skills).

### 1. Same identity

Use the **same Bankr API key** (and wallet) in both OpenClaw and this agent so balances and fee claims refer to the same wallet. Set `AGENT_WALLET_ADDRESS` to your Bankr agent wallet so the dashboard and status messages show the correct balance.

### 2. Status messages to Telegram

When OpenClaw webhooks and Telegram are configured, the agent can push a short status to your Telegram after each tick (health + optional fee collection):

- **OpenClaw**: Enable webhooks in your gateway config (`hooks.enabled: true`, `hooks.token: "<secret>"`). See [OpenClaw webhooks](https://docs.openclaw.ai/automation/webhook).
- **Env** (in this repo):
  - `OPENCLAW_HOOKS_URL` — base URL of your OpenClaw gateway (e.g. `http://127.0.0.1:18789` or your public URL if the server can reach it).
  - `OPENCLAW_HOOKS_TOKEN` — same as `hooks.token`.
  - `OPENCLAW_TELEGRAM_CHAT_ID` — your Telegram chat ID (numeric). Get it via `openclaw pairing list telegram` or by DMing your bot and checking logs.
- Run `npm run cron` or `npm run health`; after each run you’ll get a message on Telegram with balance and tx count (delivered via OpenClaw’s `/hooks/agent`).

### 3. Trigger agent from OpenClaw / Telegram

You can trigger this agent’s actions (with **builder codes**) from outside so that Telegram or OpenClaw can start a health check, fee collection, or swap:

- **Endpoint**: `POST /api/openclaw/trigger`  
  Body (JSON): `{ "action": "health" | "collect" | "swap", "tokenName?": "COM", "tokenIn?", "tokenOut?", "amount?" }`
- **Auth**: If you set `OPENCLAW_TRIGGER_SECRET`, send it in the header: `x-openclaw-token: <secret>` or `Authorization: Bearer <secret>`.
- **From OpenClaw**: Use a custom hook that calls this URL when the user says e.g. “run agent health” or “claim fees with builder codes”, then send the JSON response back to the user on Telegram.

Example (curl):

```bash
curl -X POST https://your-dashboard-url/api/openclaw/trigger \
  -H "Content-Type: application/json" \
  -H "x-openclaw-token: YOUR_TRIGGER_SECRET" \
  -d '{"action":"health"}'
```

### 4. Chat on Telegram as usual

In OpenClaw you already have the Bankr and Uniswap skills. You can keep using Telegram to say things like *“check my balances on base”* or *“claim my fees for COM”*; OpenClaw will use the Bankr skill. For **attributed** txs (ERC-8021 builder codes on every submit), trigger this repo’s agent via the trigger API above or via cron; this codebase appends the builder code to every transaction it submits.

## Resources

- [Bankr – Building a Self-Sustaining Agent](https://docs.bankr.bot/guides/self-sustaining-agent)
- [Base Builder Codes](https://docs.base.org/base-chain/builder-codes/builder-codes-faq) · [base.dev](https://base.dev)
- [ERC-8021](https://www.erc8021.com/docs)
- [Uniswap API](https://api-docs.uniswap.org/introduction)
- [BasedMilk-style mechanics](https://basedmilk.com/#docs)
