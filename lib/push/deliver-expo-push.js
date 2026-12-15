import { createAdminClient } from "@/lib/supabase/admin";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const BATCH_SIZE = 100;

/**
 * @param {string[]} tokens
 * @param {{
 *   title: string;
 *   body: string;
 *   data?: Record<string, unknown>;
 *   sound?: string;
 *   channelId?: string;
 * }} message
 */
async function postExpoBatch(tokens, message) {
  const messages = tokens.map((to) => ({
    to,
    title: message.title,
    body: message.body,
    data: message.data || {},
    sound: message.sound || "default",
    channelId: message.channelId || "default",
  }));

  const res = await fetch(EXPO_PUSH_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Accept-Encoding": "gzip, deflate",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(messages),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Expo push HTTP ${res.status}: ${text.slice(0, 200)}`);
  }

  const json = await res.json().catch(() => null);
  return json?.data ?? [];
}

/**
 * Send Expo push notifications to registered mobile tokens.
 *
 * @param {string[]} userIds
 * @param {{
 *   title: string;
 *   body: string;
 *   data?: Record<string, unknown>;
 * }} payload
 */
export async function deliverExpoPushToUsers(userIds, payload) {
  const admin = createAdminClient();
  if (!admin) {
    return { ok: false, error: "No admin client", sent: 0 };
  }

  const ids = [...new Set((userIds || []).map((id) => String(id || "").trim()).filter(Boolean))];
  if (!ids.length) return { ok: true, sent: 0 };

  const title = String(payload?.title || "").trim() || "Mably";
  const body = String(payload?.body || "").trim() || "You have a new update.";
  const data = payload?.data && typeof payload.data === "object" ? payload.data : {};

  const { data: rows, error } = await admin
    .from("mobile_push_tokens")
    .select("id, expo_push_token")
    .in("user_id", ids);

  if (error) {
    // Table may not be migrated yet.
    if (process.env.NODE_ENV === "development") {
      console.warn("[push/expo] lookup:", error.message);
    }
    return { ok: false, error: error.message, sent: 0 };
  }

  const tokens = (rows ?? [])
    .map((r) => String(r.expo_push_token || "").trim())
    .filter(Boolean);

  if (!tokens.length) return { ok: true, sent: 0 };

  const staleTokenIds = [];
  let sent = 0;

  for (let i = 0; i < tokens.length; i += BATCH_SIZE) {
    const batch = tokens.slice(i, i + BATCH_SIZE);
    try {
      const tickets = await postExpoBatch(batch, { title, body, data });
      for (let t = 0; t < tickets.length; t += 1) {
        const ticket = tickets[t];
        if (ticket?.status === "ok") {
          sent += 1;
          continue;
        }
        const err = ticket?.details?.error || ticket?.message || "";
        if (String(err).includes("DeviceNotRegistered")) {
          const badToken = batch[t];
          const row = (rows ?? []).find((r) => r.expo_push_token === badToken);
          if (row?.id) staleTokenIds.push(row.id);
        }
      }
    } catch (err) {
      if (process.env.NODE_ENV === "development") {
        console.warn("[push/expo] send failed:", err?.message || err);
      }
    }
  }

  if (staleTokenIds.length) {
    await admin.from("mobile_push_tokens").delete().in("id", staleTokenIds);
  }

  return { ok: true, sent };
}
