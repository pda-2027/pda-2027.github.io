const TIMEOUT_MS = 12_000;

export type Call = <T>(procedure: string, args: Readonly<Record<string, unknown>>) => Promise<T>;

/** Calls the party's database, where every rule about who may do what is enforced. */
export function createRpc(url: string, key: string): Call {
  const headers = { apikey: key, "Content-Type": "application/json", ...bearerFor(key) };
  return async <T>(procedure: string, args: Readonly<Record<string, unknown>>): Promise<T> => {
    const response = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/rpc/${procedure}`, {
      method: "POST",
      headers,
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await response.text();
    const body: unknown = text ? JSON.parse(text) : null;
    if (!response.ok) throw new Error(reasonIn(body) ?? `HTTP ${response.status}`);
    return body as T;
  };
}

/** Only the older kind of key also goes in the Authorization header. */
function bearerFor(key: string): Record<string, string> {
  return key.startsWith("sb_") ? {} : { Authorization: `Bearer ${key}` };
}

function reasonIn(body: unknown): string | undefined {
  const isObject = typeof body === "object" && body !== null;
  return isObject && "message" in body ? String(body.message) : undefined;
}
