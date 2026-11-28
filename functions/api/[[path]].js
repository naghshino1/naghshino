const DEPARTMENTS = [
  { id: "finance", name: "مدیر مالی", scope: "بودجه‌بندی و تحلیل مالی؛ بدون دسترسی بانکی خودکار" },
  { id: "marketing", name: "مدیر بازاریابی", scope: "تحقیق مخاطب، کمپین و تقویم محتوا" },
  { id: "sales", name: "مدیر محصول و فروش", scope: "کاتالوگ، قیف فروش و تحلیل سفارش" },
  { id: "operations", name: "مدیر عملیات", scope: "فرایندها، پیگیری و کنترل کیفیت" },
  { id: "research", name: "مدیر تحقیق و توسعه", scope: "تحقیق بازار، رقبا و فناوری" },
  { id: "support", name: "مدیر پشتیبانی", scope: "دسته‌بندی درخواست‌ها و پیش‌نویس پاسخ" }
];

const json = (data, status = 200, origin = "*") => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": origin,
    "vary": "Origin"
  }
});
const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();

function corsOrigin(request, env) {
  const origin = request.headers.get("Origin");
  const allowed = String(env.CORS_ORIGIN || new URL(request.url).origin);
  return origin && origin === allowed ? origin : allowed;
}
function authorized(request, env) {
  const supplied = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const expected = String(env.ADMIN_TOKEN || "").replace(/^Bearer\s+/i, "").trim();
  return Boolean(expected && supplied && supplied === expected);
}
async function audit(db, event, details = {}) {
  await db.prepare("INSERT INTO audit(id,event,details,created_at) VALUES(?,?,?,?)")
    .bind(id(), event, JSON.stringify(details), now()).run();
}
function safeText(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const origin = corsOrigin(request, env);
  const corsHeaders = {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET,POST,PATCH,OPTIONS",
    "access-control-allow-headers": "Authorization,Content-Type",
    "access-control-max-age": "86400",
    "vary": "Origin"
  };

  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });

  const path = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
  const db = env.DB;

  // Health must remain available even if a binding is missing, so configuration
  // failures can be diagnosed without guessing or changing secrets.
  if (path === "health" && request.method === "GET") {
    return json({
      ok: true,
      service: "naghshino-company-os",
      runtime: "cloudflare-pages-functions",
      apiRevision: "clean-v1-2026-11-28",
      aiConfigured: Boolean(env.AI),
      adminTokenConfigured: Boolean(String(env.ADMIN_TOKEN || "").trim()),
      databaseConfigured: Boolean(db)
    }, 200, origin);
  }

  if (!String(env.ADMIN_TOKEN || "").trim()) {
    return json({ error: "admin_token_not_configured", message: "ADMIN_TOKEN is not configured as a Pages project secret." }, 503, origin);
  }
  if (!authorized(request, env)) {
    return json({ error: "invalid_admin_token", message: "The supplied administrator token is not valid." }, 401, origin);
  }
  if (!db) {
    return json({ error: "database_not_bound", message: "Bind a D1 database as DB in the Pages project." }, 503, origin);
  }

  try {
    if (path === "agents" && request.method === "GET") {
      return json({
        ceo: { id: "ceo", name: "مدیرعامل هوشمند", role: "برنامه‌ریزی و هماهنگی؛ پیشنهاد و تقسیم وظایف" },
        departments: DEPARTMENTS
      }, 200, origin);
    }

    if (path === "tasks" && request.method === "GET") {
      const { results } = await db.prepare(
        "SELECT * FROM tasks ORDER BY created_at DESC LIMIT 200"
      ).all();
      return json({ tasks: results || [] }, 200, origin);
    }

    if (path === "tasks" && request.method === "POST") {
      const body = await request.json();
      const title = safeText(body.title, 180);
      if (!title) return json({ error: "title_required_max_180" }, 400, origin);
      const department = DEPARTMENTS.some(d => d.id === body.department) ? body.department : "operations";
      const taskId = id();
      const timestamp = now();
      await db.prepare(
        "INSERT INTO tasks(id,title,description,department,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?)"
      ).bind(taskId, title, safeText(body.description, 4000), department, "pending", timestamp, timestamp).run();
      await audit(db, "task.created", { id: taskId, title, department });
      const task = await db.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
      return json({ task }, 201, origin);
    }

    const taskMatch = path.match(/^tasks\/([^/]+)$/);
    if (taskMatch && request.method === "PATCH") {
      const body = await request.json();
      if (!["pending", "in_progress", "blocked", "done"].includes(body.status)) {
        return json({ error: "invalid_status" }, 400, origin);
      }
      const result = await db.prepare(
        "UPDATE tasks SET status=?,updated_at=? WHERE id=?"
      ).bind(body.status, now(), taskMatch[1]).run();
      if (!result.meta.changes) return json({ error: "task_not_found" }, 404, origin);
      await audit(db, "task.status_changed", { id: taskMatch[1], status: body.status });
      const task = await db.prepare("SELECT * FROM tasks WHERE id=?").bind(taskMatch[1]).first();
      return json({ task }, 200, origin);
    }

    if (path === "ceo/plan" && request.method === "POST") {
      const body = await request.json();
      const goal = safeText(body.goal, 4000);
      if (!goal) return json({ error: "goal_required_max_4000" }, 400, origin);
      if (!env.AI) {
        return json({ error: "workers_ai_not_bound", message: "Add a Workers AI binding named AI." }, 503, origin);
      }

      const model = env.AI_MODEL || "@cf/meta/llama-3.1-8b-instruct";
      let payload;
      try {
        payload = await env.AI.run(model, {
          temperature: 0.2,
          messages: [
            {
              role: "system",
              content: 'You are the owner-supervised CEO planner of Naghshino. Return only valid JSON: {"summary":"...","tasks":[{"title":"...","department":"finance|marketing|sales|operations|research|support","description":"..."}]}. Create 3-8 practical tasks. Never claim to execute anything. Sensitive external actions require owner approval.'
            },
            { role: "user", content: goal }
          ]
        });
      } catch (error) {
        console.error("Workers AI error", error);
        return json({ error: "workers_ai_error", message: "Workers AI could not complete the planning request." }, 502, origin);
      }

      const raw = String(payload?.response || payload?.result?.response || "").trim()
        .replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
      let plan;
      try { plan = JSON.parse(raw); }
      catch {
        console.error("Invalid Workers AI JSON response");
        return json({ error: "invalid_model_response", message: "The model did not return valid JSON." }, 502, origin);
      }
      if (!Array.isArray(plan.tasks) || plan.tasks.length < 1 || plan.tasks.length > 8) {
        return json({ error: "invalid_plan" }, 502, origin);
      }

      const created = [];
      for (const item of plan.tasks) {
        const title = safeText(item.title, 180);
        if (!title) continue;
        const department = DEPARTMENTS.some(d => d.id === item.department) ? item.department : "research";
        const taskId = id();
        const timestamp = now();
        await db.prepare(
          "INSERT INTO tasks(id,title,description,department,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?)"
        ).bind(taskId, title, safeText(item.description, 4000), department, "pending", timestamp, timestamp).run();
        created.push(await db.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first());
      }
      if (!created.length) return json({ error: "empty_plan" }, 502, origin);
      await audit(db, "ceo.plan_created", { goal, taskIds: created.map(t => t.id) });
      return json({
        summary: safeText(plan.summary || "برنامه اولیه ساخته شد.", 1000),
        tasks: created,
        execution: "not_started"
      }, 201, origin);
    }

    if (path === "audit" && request.method === "GET") {
      const { results } = await db.prepare(
        "SELECT * FROM audit ORDER BY created_at DESC LIMIT 100"
      ).all();
      return json({ events: results || [] }, 200, origin);
    }

    return json({ error: "not_found" }, 404, origin);
  } catch (error) {
    console.error("Naghshino API error", error);
    return json({ error: "internal_error", message: "The API encountered an internal error." }, 500, origin);
  }
}