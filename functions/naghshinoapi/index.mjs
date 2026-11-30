import { readFileSync } from "node:fs";

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const DATA_API = "https://ep-rapid-mode-bht5dwmf.apirest.c-10.eu-central-1.aws.neon.tech/naghshino/rest/v1";
const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

async function dataRequest(table, query, token, options = {}) {
  return fetch(DATA_API + "/" + table + (query ? "?" + query : ""), {
    ...options,
    headers: {
      authorization: "Bearer " + token,
      "content-type": "application/json",
      ...(options.headers || {}),
    },
  });
}

function parseModelJson(raw) {
  if (typeof raw !== "string") throw new Error("پاسخ مدل خالی بود.");
  const cleaned = raw.replace(/^﻿/, "").replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("مدل خروجی JSON معتبر تولید نکرد.");
  return JSON.parse(cleaned.slice(start, end + 1));
}

function isHighRisk(text) {
  return /پرداخت|واریز|خرید|سفارش نهایی|انتشار|ارسال پیام|ارسال ایمیل|حذف|تغییر رمز|تغییر حساب|بانک|payment|purchase|publish|send message|send email|delete|bank|account change/i.test(text);
}

async function planWithAI(request) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const bearer = request.headers.get("authorization") || "";
  const sessionToken = bearer.startsWith("Bearer ") ? bearer.slice(7) : "";
  if (!sessionToken) return json({ error: "نشست مالک معتبر نیست؛ دوباره وارد شو." }, 401);

  let body;
  try { body = await request.json(); } catch { return json({ error: "درخواست JSON معتبر نیست." }, 400); }
  const goal = typeof body.goal === "string" ? body.goal.trim() : "";
  if (!goal || goal.length > 5000) return json({ error: "هدف باید بین ۱ تا ۵۰۰۰ کاراکتر باشد." }, 400);
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) {
    return json({ error: "موتور هوش مصنوعی رایگان هنوز فعال نشده است. شناسه حساب و توکن Workers AI را در Secrets تابع Neon تنظیم کن." }, 503);
  }

  // Verify the signed Neon session against the owner-only RLS table before using the server-side AI credential.
  const agentsResponse = await dataRequest("agents", "select=id,name,department,role,instructions&enabled=eq.true&order=department.asc", sessionToken);
  if (!agentsResponse.ok) return json({ error: "احراز هویت مالک در دیتابیس رد شد؛ دوباره وارد شو." }, 401);
  const agents = await agentsResponse.json();
  if (!Array.isArray(agents) || agents.length !== 7) return json({ error: "فهرست ۷ مدیر شرکت از دیتابیس کامل دریافت نشد." }, 409);

  const agentBrief = agents.map(a => ({
    id: a.id, name: a.name, department: a.department, role: a.role, rules: a.instructions
  }));
  const systemPrompt = [
    "تو مدیرعامل هوشمند شرکت نقشینو هستی. هدف مالک را به یک برنامه اجرایی واقع‌بینانه و کم‌هزینه تبدیل کن.",
    "فقط به فارسی پاسخ بده. خروجی باید فقط JSON معتبر و بدون Markdown باشد.",
    "ساختار دقیق: { \"summary\": string, \"tasks\": [{ \"title\": string, \"description\": string, \"department\": string, \"priority\": 1|2|3|4|5, \"requires_approval\": boolean }] }",
    "حداکثر 8 وظیفه کوتاه و مشخص بساز. department فقط یکی از این مقادیر باشد: executive, finance, marketing, operations, research, sales, support.",
    "وظایف را بین مدیران مرتبط تقسیم کن؛ از ساخت کارهای تکراری و وعده‌های غیرواقعی پرهیز کن.",
    "هیچ پرداخت، عملیات بانکی، انتشار عمومی، ارسال پیام به مشتری، خرید، حذف داده یا تغییر حساب را خودکار انجام نده. چنین مواردی فقط به‌صورت وظیفه پیش‌نویس با requires_approval=true ثبت شوند.",
    "اگر هدف مبهم است، در summary فرض‌های محدود و ضروری را شفاف کن و وظایف تحقیق/شفاف‌سازی بساز.",
    "ساختار تیم و اختیارات:",
    JSON.stringify(agentBrief)
  ].join("\n");

  const aiResponse = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${MODEL}`,
    {
      method: "POST",
      headers: {
        authorization: "Bearer " + apiToken,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: "هدف مالک شرکت:\\n" + goal }
        ],
        response_format: { type: "json_object" },
        max_tokens: 1800,
        temperature: 0.2
      })
    }
  );
  const aiBody = await aiResponse.json().catch(() => null);
  if (!aiResponse.ok || aiBody?.success === false) {
    const detail = aiBody?.errors?.[0]?.message || aiBody?.error?.message || "خطای Cloudflare Workers AI";
    return json({ error: "موتور هوش مصنوعی پاسخ نداد: " + String(detail).slice(0, 500) }, 502);
  }

  let plan;
  try { plan = parseModelJson(aiBody?.result?.response ?? aiBody?.choices?.[0]?.message?.content); }
  catch (error) { return json({ error: error.message }, 502); }

  const summary = typeof plan.summary === "string" ? plan.summary.slice(0, 3000) : "برنامه اولیه توسط مدیرعامل تولید شد.";
  const agentByDepartment = new Map(agents.map(a => [a.department, a.id]));
  const validDepartments = new Set(agentByDepartment.keys());
  const rawTasks = Array.isArray(plan.tasks) ? plan.tasks.slice(0, 8) : [];
  const rows = rawTasks.filter(t => t && typeof t.title === "string" && t.title.trim()).map(t => {
    const department = validDepartments.has(t.department) ? t.department : "operations";
    const description = typeof t.description === "string" ? t.description.slice(0, 3000) : "";
    const riskText = t.title + " " + description;
    return {
      title: t.title.trim().slice(0, 180),
      description,
      department,
      status: "pending",
      priority: Math.max(1, Math.min(5, Number(t.priority) || 3)),
      created_by: "ceo",
      assigned_agent: agentByDepartment.get(department) || null,
      requires_approval: Boolean(t.requires_approval) || isHighRisk(riskText)
    };
  });
  if (!rows.length) return json({ error: "مدل برنامه‌ای با وظایف معتبر تولید نکرد؛ دوباره تلاش کن." }, 502);

  const insertResponse = await dataRequest("tasks", "select=id,title,department,status,priority,requires_approval,assigned_agent", sessionToken, {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(rows)
  });
  if (!insertResponse.ok) {
    const detail = await insertResponse.text().catch(() => "");
    return json({ error: "ثبت وظایف در دیتابیس ناموفق بود. " + detail.slice(0, 240) }, 502);
  }
  const inserted = await insertResponse.json();

  await dataRequest("agent_runs", "select=id", sessionToken, {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({
      agent_id: "ceo",
      status: "completed",
      input: { goal },
      output: { summary, task_count: Array.isArray(inserted) ? inserted.length : rows.length, model: MODEL },
      finished_at: new Date().toISOString()
    })
  }).catch(() => null);

  return json({
    ok: true,
    summary,
    tasks: Array.isArray(inserted) ? inserted : rows.map(r => ({ title: r.title, department: r.department, requires_approval: r.requires_approval })),
    model: MODEL
  });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
      return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" } });
    }
    if (request.method === "GET" && url.pathname === "/api/health") {
      return json({ ok: true, service: "naghshino-company-os", hosting: "neon-functions", runtime: "nodejs24", auth: "neon-managed-auth", dataApi: "enabled", ai: process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN ? "cloudflare-workers-ai-configured" : "cloudflare-workers-ai-secrets-missing" });
    }
    if (url.pathname === "/api/ai/plan") return planWithAI(request);
    return json({ error: "not_found" }, 404);
  },
};
