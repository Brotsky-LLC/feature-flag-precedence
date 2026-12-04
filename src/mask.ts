/**
 * A compact, URL-safe bitmask of which flags are on, for a cookie, a header or
 * a cache key. Bit positions come from `order`, which must only ever grow:
 * append new flags, and keep retired ones in place (pass them as `retired`) so
 * old masks still decode.
 */

const bytesToBase64Url = (bytes: Uint8Array): string => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const base64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(bytes).toString("base64");
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};

const PADDED_BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

const base64UrlToBytes = (encoded: string): Uint8Array | null => {
  const padded = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const withPad = padded + "=".repeat((4 - (padded.length % 4)) % 4);
  if (!PADDED_BASE64.test(withPad)) return null;
  try {
    if (typeof atob === "function") {
      const binary = atob(withPad);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      return bytes;
    }
    return new Uint8Array(Buffer.from(withPad, "base64"));
  } catch {
    return null;
  }
};

/** Encodes the flags that are on. Returns `null` for an empty list. */
export const encodeFlagMask = <F extends string>(
  entries: ReadonlyArray<{ flag: F; enabled: boolean }>,
  order: readonly F[]
): string | null => {
  if (entries.length === 0) return null;
  const enabled = new Map<F, boolean>();
  for (const entry of entries) enabled.set(entry.flag, entry.enabled);
  const bytes = new Uint8Array(Math.ceil(order.length / 8));
  order.forEach((flag, index) => {
    if (enabled.get(flag) !== true) return;
    bytes[index >> 3] = (bytes[index >> 3] ?? 0) | (1 << (index & 7));
  });
  return bytesToBase64Url(bytes);
};

/**
 * Decodes a mask into one entry per known flag. Retired flags are skipped.
 * Returns `null` for a malformed mask.
 */
export const decodeFlagMask = <F extends string>(
  mask: string,
  order: readonly F[],
  retired: readonly F[] = []
): Array<{ flag: F; enabled: boolean }> | null => {
  const bytes = base64UrlToBytes(mask);
  if (!bytes) return null;
  const skip = new Set<F>(retired);
  const entries: Array<{ flag: F; enabled: boolean }> = [];
  order.forEach((flag, index) => {
    if (skip.has(flag)) return;
    const byte = bytes[index >> 3] ?? 0;
    entries.push({ flag, enabled: (byte & (1 << (index & 7))) !== 0 });
  });
  return entries;
};
