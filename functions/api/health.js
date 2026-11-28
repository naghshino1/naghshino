export async function onRequestGet({ env }) {
  return Response.json({
    ok: true,
    service: "naghshino-store",
    databaseConfigured: Boolean(env.DB),
    timestamp: new Date().toISOString()
  }, { headers: { "Cache-Control": "no-store" } });
}
