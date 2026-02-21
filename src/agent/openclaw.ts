/**
 * OpenClaw webhook client: send agent messages to Telegram via your OpenClaw gateway.
 * Requires OpenClaw webhooks enabled (hooks.enabled, hooks.token) and Telegram channel configured.
 */

const OPENCLAW_HOOKS_URL = process.env.OPENCLAW_HOOKS_URL ?? ""; // e.g. http://127.0.0.1:18789
const OPENCLAW_HOOKS_TOKEN = process.env.OPENCLAW_HOOKS_TOKEN ?? "";
const OPENCLAW_TELEGRAM_CHAT_ID = process.env.OPENCLAW_TELEGRAM_CHAT_ID ?? "";

export function isOpenClawConfigured(): boolean {
  return Boolean(
    OPENCLAW_HOOKS_URL &&
      OPENCLAW_HOOKS_TOKEN &&
      OPENCLAW_TELEGRAM_CHAT_ID
  );
}

export interface SendAgentOptions {
  channel?: "telegram" | "last" | "whatsapp" | "discord";
  to?: string; // Telegram chat ID, or other channel recipient
  deliver?: boolean;
  name?: string;
}

/**
 * Send a message to OpenClaw's /hooks/agent. With deliver: true and channel: telegram, to: chatId,
 * the agent's response (or a system reply) can be delivered to your Telegram.
 * Here we use it to push a one-way status message: OpenClaw runs a trivial turn and delivers our text.
 */
export async function sendToTelegram(message: string, options?: SendAgentOptions): Promise<boolean> {
  if (!OPENCLAW_HOOKS_URL || !OPENCLAW_HOOKS_TOKEN) return false;
  const to = options?.to ?? OPENCLAW_TELEGRAM_CHAT_ID;
  if (!to) return false;

  const base = OPENCLAW_HOOKS_URL.replace(/\/$/, "");
  const url = `${base}/hooks/agent`;
  // OpenClaw delivers the *agent's reply* to Telegram. Use a prompt that asks to forward our status verbatim.
  const prompt =
    typeof message === "string" && message.length > 0
      ? `Forward this status to the user verbatim (no added commentary):\n\n${message}`
      : message;
  const body = {
    message: prompt,
    name: options?.name ?? "Compass",
    deliver: options?.deliver ?? true,
    channel: options?.channel ?? "telegram",
    to,
    wakeMode: "now" as const,
  };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${OPENCLAW_HOOKS_TOKEN}`,
        "x-openclaw-token": OPENCLAW_HOOKS_TOKEN,
      },
      body: JSON.stringify(body),
    });
    // 202 = async run started; agent will process and deliver to Telegram
    if (res.status === 202 || res.status === 200) return true;
    console.error("[openclaw] sendToTelegram failed:", res.status, await res.text());
    return false;
  } catch (e) {
    console.error("[openclaw] sendToTelegram error:", e);
    return false;
  }
}

/**
 * Trigger a wake event (system line in main session). Use for lightweight notifications.
 */
export async function wake(text: string, mode: "now" | "next-heartbeat" = "now"): Promise<boolean> {
  if (!OPENCLAW_HOOKS_URL || !OPENCLAW_HOOKS_TOKEN) return false;
  const base = OPENCLAW_HOOKS_URL.replace(/\/$/, "");
  try {
    const res = await fetch(`${base}/hooks/wake`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${OPENCLAW_HOOKS_TOKEN}`,
      },
      body: JSON.stringify({ text, mode }),
    });
    return res.status === 200;
  } catch (e) {
    console.error("[openclaw] wake error:", e);
    return false;
  }
}
