const DEPARTMENTS = [
  { id: "finance", name: "مدیر مالی", scope: "بودجه‌بندی و تحلیل مالی؛ بدون دسترسی بانکی خودکار" },
  { id: "marketing", name: "مدیر بازاریابی", scope: "تحقیق مخاطب، کمپین و تقویم محتوا" },
  { id: "sales", name: "مدیر محصول و فروش", scope: "کاتالوگ، قیف فروش و تحلیل سفارش" },
  { id: "operations", name: "مدیر عملیات", scope: "فرایندها، پیگیری و کنترل کیفیت" },
  { id: "research", name: "مدیر تحقیق و توسعه", scope: "تحقیق بازار، رقبا و فناوری" },
  { id: "support", name: "مدیر پشتیبانی", scope: "دسته‌بندی درخواست‌ها و پیش‌نویس پاسخ" }
];
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();
async function audit(db, event, details = {}) {
  await db.prepare("INSERT INTO audit(id,event,details,created_at) VALUES(?,?,?,?)")
    .bind(id(), event, JSON.stringify(details), now()).run();
}
function authorized(request, env) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const expected = String(env.ADMIN_TOKEN || "").replace(/^Bearer\s+/i, "").trim();
  return Boolean(expected && token && token === expected);
}
export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
    "access-control-allow-origin": env.CORS_ORIGIN || url.origin,
    "access-control-allow-methods": "GET,POST,PATCH,OPTIONS",
    "access-control-allow-headers": "Authorization,Content-Type",
    "access-control-max-age": "86400"
  }});
  const db = env.DB;
  if (!db) return json({ error: "database_not_bound", message: "Bind a D1 database as DB." }, 503);
  const path = url.pathname.replace(/^\/api\/?/, "");
  if (path === "health" && request.method === "GET") return json({
    ok: true,
    service: "naghshino-company-os",
    runtime: "cloudflare-pages-functions",
    apiRevision: "approval-integrated-2026-11-29",
    aiConfigured: Boolean(env.AI),
    adminTokenConfigured: Boolean(String(env.ADMIN_TOKEN || "").trim()),
    databaseConfigured: Boolean(env.DB)
  });
  const configuredToken = String(env.ADMIN_TOKEN || "").replace(/^Bearer\s+/i, "").trim();
  if (!configuredToken) return json({ error: "admin_token_not_configured", message: "ADMIN_TOKEN is not configured as a Pages project secret." }, 503);
  if (!authorized(request, env)) return json({ error: "invalid_admin_token" }, 401);
  try {
    if (path === "agents" && request.method === "GET") return json({
      ceo: { id: "ceo", name: "مدیرعامل هوشمند", role: "برنامه‌ریزی و هماهنگی؛ پیشنهاد و تقسیم وظایف" },
      departments: DEPARTMENTS
    });
    if (path === "tasks" && request.method === "GET") {
      const { results } = await db.prepare("SELECT * FROM tasks ORDER BY created_at DESC LIMIT 200").all();
      return json({ tasks: results });
    }
    if (path === "tasks" && request.method === "POST") {
      const body = await request.json();
      const title = String(body.title || "").trim();
      if (!title || title.length > 180) return json({ error: "title_required_max_180" }, 400);
      const department = DEPARTMENTS.some(d => d.id === body.department) ? body.department : "ceo";
      const taskId = id(), timestamp = now();
      await db.prepare("INSERT INTO tasks(id,title,description,department,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?)")
        .bind(taskId, title, String(body.description || "").slice(0, 4000), department, "pending", timestamp, timestamp).run();
      await audit(db, "task.created", { id: taskId, title, department });
      return json({ task: await db.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first() }, 201);
    }
    const taskMatch = path.match(/^tasks\/([^/]+)$/);
    if (taskMatch && request.method === "PATCH") {
      const body = await request.json();
      if (!["pending", "in_progress", "blocked", "done"].includes(body.status)) return json({ error: "invalid_status" }, 400);
      const result = await db.prepare("UPDATE tasks SET status=?,updated_at=? WHERE id=?")
        .bind(body.status, now(), taskMatch[1]).run();
      if (!result.meta.changes) return json({ error: "task_not_found" }, 404);
      await audit(db, "task.status_changed", { id: taskMatch[1], status: body.status });
      return json({ task: await db.prepare("SELECT * FROM tasks WHERE id=?").bind(taskMatch[1]).first() });
    }
    if (path === "ceo/plan" && request.method === "POST") {
      const body = await request.json();
      const goal = String(body.goal || "").trim();
      if (!goal || goal.length > 4000) return json({ error: "goal_required_max_4000" }, 400);
      if (!env.AI) return json({ error: "workers_ai_not_bound", message: "Add a Workers AI binding named AI to this Pages project." }, 503);
      const model = env.AI_MODEL || "@cf/meta/llama-3.1-8b-instruct";
      let payload;
      try {
        payload = await env.AI.run(model, { temperature: 0.2, messages: [
          { role: "system", content: 'You are the owner-supervised CEO planner of Naghshino. Return only JSON: {"summary":"...","tasks":[{"title":"...","department":"finance|marketing|sales|operations|research|support","description":"...","requires_approval":false}]}. Create 3-8 practical tasks. Set requires_approval=true when a task proposes a sensitive external action such as spending money, publishing publicly, deleting data, changing access, or making an irreversible change; otherwise false. Never claim to execute anything.' },
          { role: "user", content: goal }
        ] });
      } catch (error) {
        console.error("Workers AI error", error);
        return json({ error: "workers_ai_error" }, 502);
      }
      const raw = payload.response || payload.result?.response || "";
      let plan;
      try { plan = JSON.parse(raw.replace(/^\x60\x60\x60json\s*/, "").replace(/\s*\x60\x60\x60$/, "")); }
      catch { return json({ error: "invalid_model_response" }, 502); }
      if (!Array.isArray(plan.tasks) || plan.tasks.length < 1 || plan.tasks.length > 8) return json({ error: "invalid_plan" }, 502);
      const created = [];
      const approvalRequests = [];
      for (const item of plan.tasks) {
        const title = String(item.title || "").trim().slice(0, 180);
        if (!title) continue;
        const taskId = id(), timestamp = now();
        const description = String(item.description || "").slice(0, 4000);
        const department = DEPARTMENTS.some(d => d.id === item.department) ? item.department : "research";
        await db.prepare("INSERT INTO tasks(id,title,description,department,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?)")
          .bind(taskId, title, description, department, "pending", timestamp, timestamp).run();
        const task = await db.prepare("SELECT * FROM tasks WHERE id=?").bind(taskId).first();
        created.push(task);
        if (item.requires_approval === true) {
          const approvalId = id();
          const action = (title + (description ? " — " + description : "")).slice(0, 500);
          await db.prepare("INSERT INTO approvals(id,task_id,action,status,created_at) VALUES(?,?,?,?,?)")
            .bind(approvalId, taskId, action, "pending", timestamp).run();
          approvalRequests.push({ id: approvalId, task_id: taskId, action, status: "pending", created_at: timestamp });
          await audit(db, "approval.requested", { id: approvalId, taskId, action, source: "ceo.plan" });
        }
      }
      await audit(db, "ceo.plan_created", { goal, taskIds: created.map(t => t.id), approvalIds: approvalRequests.map(a => a.id) });
      return json({ summary: String(plan.summary || "برنامه اولیه ساخته شد."), tasks: created, approvals: approvalRequests, execution: "not_started" }, 201);
    }
    if (path === "approvals" && request.method === "GET") {
      const { results } = await db.prepare(
        "SELECT id,task_id,action,status,created_at,decided_at FROM approvals ORDER BY created_at DESC LIMIT 100"
      ).all();
      return json({ approvals: results });
    }
    if (path === "approvals" && request.method === "POST") {
      const body = await request.json();
      const taskId = String(body.task_id || "").trim();
      const action = String(body.action || "").trim();
      if (!taskId || !action || action.length > 500) return json({ error: "task_id_and_action_required" }, 400);
      const task = await db.prepare("SELECT id FROM tasks WHERE id=?").bind(taskId).first();
      if (!task) return json({ error: "task_not_found" }, 404);
      const approvalId = id(), timestamp = now();
      await db.prepare("INSERT INTO approvals(id,task_id,action,status,created_at) VALUES(?,?,?,?,?)")
        .bind(approvalId, taskId, action, "pending", timestamp).run();
      await audit(db, "approval.requested", { id: approvalId, taskId, action });
      return json({ approval: { id: approvalId, task_id: taskId, action, status: "pending", created_at: timestamp } }, 201);
    }
    const approvalDecision = path.match(/^approvals\/([^/]+)\/decision$/);
    if (approvalDecision && request.method === "POST") {
      const body = await request.json();
      const decision = body.decision;
      if (!["approved", "rejected"].includes(decision)) return json({ error: "decision_must_be_approved_or_rejected" }, 400);
      const timestamp = now();
      const result = await db.prepare(
        "UPDATE approvals SET status=?,decided_at=? WHERE id=? AND status='pending'"
      ).bind(decision, timestamp, approvalDecision[1]).run();
      if (!result.meta.changes) return json({ error: "pending_approval_not_found" }, 404);
      await audit(db, "approval.decided", { id: approvalDecision[1], decision });
      return json({ id: approvalDecision[1], status: decision, decided_at: timestamp });
    }
    if (path === "audit" && request.method === "GET") {
      const { results } = await db.prepare("SELECT * FROM audit ORDER BY created_at DESC LIMIT 100").all();
      return json({ events: results });
    }
    return json({ error: "not_found" }, 404);
  } catch (error) {
    console.error("Naghshino API error", error);
    return json({ error: "internal_error" }, 500);
  }
}