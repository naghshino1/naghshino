import { requireAdmin } from "../../_lib/auth.js";

export async function onRequestGet({ request, env }) {
  const auth = requireAdmin(request, env);
  if (!auth.ok) return auth.response;
  if (!env.DB) {
    return Response.json(
      { ok: false, error: "database_not_configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
  try {
    const [products, orders, pending, revenue] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS count FROM products WHERE active = 1").first(),
      env.DB.prepare("SELECT COUNT(*) AS count FROM orders").first(),
      env.DB.prepare("SELECT COUNT(*) AS count FROM orders WHERE status = 'pending'").first(),
      env.DB.prepare("SELECT COALESCE(SUM(total_irr), 0) AS total FROM orders WHERE status != 'cancelled'").first()
    ]);
    return Response.json({
      ok: true,
      products: products.count,
      orders: orders.count,
      pendingOrders: pending.count,
      revenueIrr: revenue.total
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json(
      { ok: false, error: "database_query_failed" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
