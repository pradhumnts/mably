import crypto from "crypto";

const TOKEN_PREFIX = "r+";

function getSigningSecret() {
  return (
    process.env.RESEND_INBOUND_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    ""
  );
}

export function getResendInboundDomain() {
  return (process.env.RESEND_INBOUND_DOMAIN?.trim() || "").toLowerCase();
}

function uuidToBytes(uuid) {
  const hex = String(uuid || "").replace(/-/g, "").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) return null;
  return Buffer.from(hex, "hex");
}

function bytesToUuid(buf, offset = 0) {
  const hex = buf.subarray(offset, offset + 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function signPayload(payloadB64) {
  const secret = getSigningSecret();
  if (!secret) return "";
  return crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url")
    .slice(0, 14);
}

/**
 * Create a compact, signed `Reply-To` address for a project chat notification.
 * Local part is 60 chars (`r+<43-char-uuids>.<14-char-sig>`), safely under the
 * 64-character RFC 5321 email local-part limit.
 *
 * Returns null if `RESEND_INBOUND_DOMAIN` or signing secret is not configured.
 *
 * @param {{ projectId: string; recipientUserId: string; displayName?: string }} p
 * @returns {string | null}
 */
export function buildChatReplyToAddress({ projectId, recipientUserId }) {
  const domain = getResendInboundDomain();
  const secret = getSigningSecret();
  const pBytes = uuidToBytes(projectId);
  const uBytes = uuidToBytes(recipientUserId);

  // Missing config or bad ids => chat email goes out without reply-by-email.
  // Log the reason so it's visible in Vercel runtime logs.
  const missing = [];
  if (!domain) missing.push("RESEND_INBOUND_DOMAIN");
  if (!secret) missing.push("RESEND_INBOUND_SECRET or SUPABASE_SERVICE_ROLE_KEY");
  if (!pBytes) missing.push(`projectId(${String(projectId)})`);
  if (!uBytes) missing.push(`recipientUserId(${String(recipientUserId)})`);
  if (missing.length) {
    console.warn(
      "[reply-by-email] Reply-To not set for chat notification; missing:",
      missing.join(", ")
    );
    return null;
  }

  const payloadB64 = Buffer.concat([pBytes, uBytes]).toString("base64url");
  const sig = signPayload(payloadB64);
  if (!sig) {
    console.warn("[reply-by-email] Reply-To not set: signature could not be generated");
    return null;
  }

  return `${TOKEN_PREFIX}${payloadB64}.${sig}@${domain}`;
}

/**
 * Extract and verify a chat reply token from a list of recipient addresses.
 *
 * @param {string[] | string | null | undefined} toField
 * @returns {{ type: "chat"; projectId: string; userId: string } | null}
 */
export function parseChatReplyToAddress(toField) {
  const list = Array.isArray(toField)
    ? toField
    : typeof toField === "string"
      ? [toField]
      : [];

  const expectedDomain = getResendInboundDomain();

  for (const raw of list) {
    const str = String(raw || "").trim();
    const angleMatch = str.match(/<([^>]+)>/);
    const email = (angleMatch ? angleMatch[1] : str).trim();
    const atIdx = email.lastIndexOf("@");
    if (atIdx < 1) continue;

    const local = email.slice(0, atIdx);
    const domain = email.slice(atIdx + 1).toLowerCase();
    if (expectedDomain && domain !== expectedDomain) continue;
    if (!local.toLowerCase().startsWith(TOKEN_PREFIX)) continue;

    const token = local.slice(TOKEN_PREFIX.length);
    const dotIdx = token.lastIndexOf(".");
    if (dotIdx < 1) continue;

    const payloadB64 = token.slice(0, dotIdx);
    const sig = token.slice(dotIdx + 1);
    const expectedSig = signPayload(payloadB64);
    if (!expectedSig || sig.length !== expectedSig.length) continue;

    const valid = crypto.timingSafeEqual(
      Buffer.from(sig, "utf8"),
      Buffer.from(expectedSig, "utf8")
    );
    if (!valid) continue;

    try {
      const buf = Buffer.from(payloadB64, "base64url");
      if (buf.length !== 32) continue;
      return {
        type: "chat",
        projectId: bytesToUuid(buf, 0),
        userId: bytesToUuid(buf, 16),
      };
    } catch {
      continue;
    }
  }

  return null;
}

/**
 * Extract plain email address from a `From` header like `"Jane Doe" <jane@example.com>`.
 * @param {string | null | undefined} fromHeader
 * @returns {string}
 */
export function extractEmailAddress(fromHeader) {
  const s = String(fromHeader || "").trim();
  const m = s.match(/<([^>]+)>/);
  return (m ? m[1] : s).trim().toLowerCase();
}

/**
 * Strip quoted email history and common signatures from an inbound email reply.
 *
 * @param {string | null | undefined} rawText
 * @param {string | null | undefined} rawHtml
 * @returns {string}
 */
export function stripEmailReplyText(rawText, rawHtml) {
  let text = typeof rawText === "string" ? rawText : "";
  if (!text.trim() && typeof rawHtml === "string" && rawHtml.trim()) {
    text = rawHtml
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'");
  }

  const lines = text.replace(/\r\n/g, "\n").split("\n");
  /** @type {string[]} */
  const kept = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Standard signature delimiter
    if (trimmed === "--" || trimmed === "-- ") break;

    // Common reply dividers (Gmail, Apple Mail, Outlook, Yahoo)
    if (/^On .+wrote:\s*$/i.test(trimmed)) break;
    if (/^On .+<[^>]+>\s*wrote:\s*$/i.test(trimmed)) break;
    if (
      /^On\s+\w+,?\s+.+$/i.test(trimmed) &&
      i + 1 < lines.length &&
      /wrote:\s*$/i.test(lines[i + 1].trim())
    ) {
      break;
    }
    if (/^-{2,}\s*Original Message\s*-{2,}$/i.test(trimmed)) break;
    if (/^_{5,}$/.test(trimmed)) break;
    if (/^From:\s+.+/i.test(trimmed) && i + 1 < lines.length && /^(Sent|Date|To):/i.test(lines[i + 1].trim())) {
      break;
    }
    if (/^Sent from my (iPhone|iPad|Android|Galaxy|mobile device)/i.test(trimmed)) {
      break;
    }

    // Quoted lines
    if (trimmed.startsWith(">")) continue;

    kept.push(line);
  }

  return kept
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 4000);
}
