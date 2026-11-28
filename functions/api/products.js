const products = [
  ["mug","ماگ و لیوان","drinkware"],["phone-case","قاب گوشی","tech"],
  ["desk-calendar","تقویم رومیزی","desk"],["puzzle","پازل","art"],
  ["wall-art","تابلو دیواری","art"],["tote-bag","ساک پارچه‌ای","accessory"],
  ["pen","خودکار","accessory"],["card-holder","جاکارتی","accessory"],
  ["keychain","جاکلیدی","accessory"],["tshirt-white","تی‌شرت سفید","wear"],
  ["tshirt-black","تی‌شرت مشکی","wear"]
];
export async function onRequestGet() {
  return Response.json({ ok: true, items: products.map(([id,name,category]) => ({ id,name,category })) }, {
    headers: { "Cache-Control": "public, max-age=300" }
  });
}
