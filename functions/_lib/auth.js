function constantTimeEqual(a, b) {
  const encoder = new TextEncoder();
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  let diff = left.length ^ right.length;
  const size = Math.max(left.length, right.length);
  for (let i = 0; i < size; i++) {
    diff |= (left[i] || 0) ^ (right[i] || 0);
  }
  return diff === 0;
}

export function requireAdmin(request, env) {
  if (!env.ADMIN_TOKEN || typeof env.ADMIN_TOKEN !== "string") {
    return { ok: false, response: Response.json(
      { ok: false, error: "admin_secret_not_configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    ) };
  }
  const header = request.headers.get("Authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match || !constantTimeEqual(match[1], env.ADMIN_TOKEN)) {
    return { ok: false, response: Response.json(
      { ok: false, error: "unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    ) };
  }
  return { ok: true };
}
