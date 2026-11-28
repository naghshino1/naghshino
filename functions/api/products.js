const fallback = [
  ["mug","ماگ و لیوان","drinkware"],["phone-case","قاب گوشی","tech"],
  ["desk-calendar","تقویم رومیزی","desk"],["puzzle","پازل","art"],
  ["wall-art","تابلو دیواری","art"],["tote-bag","ساک پارچه‌ای","accessory"],
  ["pen","خودکار","accessory"],["card-holder","جاکارتی","accessory"],
  ["keychain","جاکلیدی","accessory"],["tshirt-white","تی‌شرت سفید","wear"],
  ["tshirt-black","تی‌شرت مشکی","wear"]
].map(([id,name,category]) => ({ id,name,category }));

export async function onRequestGet({ env }) {
  if (env.DB) {
    try {
      const { results } = await env.DB.prepare(
        "SELECT id, name, category, description, price_irr FROM products WHERE active = 1 ORDER BY name"
      ).all();
      return Response.json({ ok: true, items: results }, {
        headers: { "Cache-Control": "public, max-age=60" }
      });
    } catch {
      return Response.json({ ok: false, error: "database_query_failed" }, { status: 503 });
    }
  }
  return Response.json({ ok: true, items: fallback, databaseConfigured: false }, {
    headers: { "Cache-Control": "public, max-age=60" }
  });
}
