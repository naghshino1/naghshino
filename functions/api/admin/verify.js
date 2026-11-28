import { requireAdmin } from "../../_lib/auth.js";

export async function onRequestGet({ request, env }) {
  const auth = requireAdmin(request, env);
  if (!auth.ok) return auth.response;
  return Response.json({
    ok: true,
    authenticated: true,
    databaseConfigured: Boolean(env.DB)
  }, { headers: { "Cache-Control": "no-store" } });
}
