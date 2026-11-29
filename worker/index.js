import { neon } from '@neondatabase/serverless';

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  });

function cors(request, env) {
  const origin = request.headers.get('Origin');
  const allowed = (env.CORS_ORIGIN || '').split(',').map(v => v.trim()).filter(Boolean);
  const headers = { 'access-control-allow-headers': 'Authorization, Content-Type', 'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS' };
  if (origin && allowed.includes(origin)) {
    headers['access-control-allow-origin'] = origin;
    headers.vary = 'Origin';
  }
  return headers;
}

function authorized(request, env) {
  const header = request.headers.get('Authorization') || '';
  const supplied = header.replace(/^Bearer\s+/i, '');
  return Boolean(env.ADMIN_TOKEN && supplied && supplied === env.ADMIN_TOKEN);
}

function audit(sql, event, entityType, entityId, details = {}) {
  return sql`INSERT INTO audit_events (actor, event_type, entity_type, entity_id, details, created_at)
    VALUES ('owner-api', ${event}, ${entityType}, ${entityId}, ${JSON.stringify(details)}::jsonb, now())`;
}

async function handle(request, env) {
  const headers = cors(request, env);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });

  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/?/, '');
  const sql = env.DATABASE_URL ? neon(env.DATABASE_URL) : null;

  if (path === 'health' && request.method === 'GET') {
    if (!sql) return json({ ok: false, databaseConnected: false, aiConfigured: false }, 503, headers);
    try {
      await sql`SELECT 1`;
      return json({ ok: true, service: 'naghshino-company-os', databaseConnected: true, aiConfigured: Boolean(env.AI && env.AI_MODEL) }, 200, headers);
    } catch {
      return json({ ok: false, databaseConnected: false, aiConfigured: false }, 503, headers);
    }
  }

  if (!sql) return json({ error: 'database_not_configured' }, 503, headers);
  if (!authorized(request, env)) return json({ error: 'unauthorized' }, 401, headers);

  if (path === 'agents' && request.method === 'GET') {
    const agents = await sql`SELECT id, name, department, role, enabled FROM agents WHERE enabled = true ORDER BY CASE WHEN id = 'ceo' THEN 0 ELSE 1 END, department`;
    return json({ agents }, 200, headers);
  }

  if (path === 'tasks' && request.method === 'GET') {
    const tasks = await sql`SELECT id, title, description, department, status, priority, assigned_agent, requires_approval, created_at, updated_at FROM tasks ORDER BY created_at DESC LIMIT 200`;
    return json({ tasks }, 200, headers);
  }

  if (path === 'tasks' && request.method === 'POST') {
    const body = await request.json().catch(() => ({}));
    const title = String(body.title || '').trim();
    if (!title || title.length > 180) return json({ error: 'title_required_max_180' }, 400, headers);
    const department = String(body.department || 'executive');
    const known = await sql`SELECT id FROM agents WHERE department = ${department} AND enabled = true LIMIT 1`;
    const validDepartment = known.length ? department : 'executive';
    const description = String(body.description || '').slice(0, 4000);
    const rows = await sql`INSERT INTO tasks (title, description, department, status, priority, created_by, requires_approval, created_at, updated_at)
      VALUES (${title}, ${description}, ${validDepartment}, 'pending', 3, 'owner', false, now(), now())
      RETURNING id, title, description, department, status, priority, created_at, updated_at`;
    await audit(sql, 'task.created', 'task', rows[0].id, { title, department: validDepartment });
    return json({ task: rows[0] }, 201, headers);
  }

  const taskMatch = path.match(/^tasks\/([0-9a-f-]+)$/i);
  if (taskMatch && request.method === 'PATCH') {
    const body = await request.json().catch(() => ({}));
    const status = String(body.status || '');
    if (!['pending', 'in_progress', 'blocked', 'done', 'failed', 'cancelled'].includes(status)) {
      return json({ error: 'invalid_status' }, 400, headers);
    }
    const rows = await sql`UPDATE tasks SET status = ${status}, updated_at = now() WHERE id = ${taskMatch[1]}::uuid
      RETURNING id, title, description, department, status, priority, created_at, updated_at`;
    if (!rows.length) return json({ error: 'task_not_found' }, 404, headers);
    await audit(sql, 'task.status_changed', 'task', rows[0].id, { status });
    return json({ task: rows[0] }, 200, headers);
  }

  if (path === 'ceo/plan' && request.method === 'POST') {
    if (!env.AI || !env.AI_MODEL) return json({ error: 'ai_not_configured', message: 'Workers AI is not enabled until a verified zero-cost model and quota are selected.' }, 503, headers);
    const body = await request.json().catch(() => ({}));
    const goal = String(body.goal || '').trim();
    if (!goal || goal.length > 4000) return json({ error: 'goal_required_max_4000' }, 400, headers);
    const system = 'You are the owner-supervised CEO planner of Naghshino. Break the goal into 3-8 concrete tasks. Return ONLY JSON: {"summary":"string","tasks":[{"title":"string","department":"finance|marketing|sales|operations|research|support","description":"string"}]}. Do not claim to execute tasks. Any external action must be marked as requiring owner approval.';
    const result = await env.AI.run(env.AI_MODEL, {
      messages: [{ role: 'system', content: system }, { role: 'user', content: goal }],
      max_tokens: 1800,
    });
    const raw = String(result?.response || result?.result || '');
    const parsed = JSON.parse(raw.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim());
    if (!Array.isArray(parsed.tasks) || parsed.tasks.length < 1 || parsed.tasks.length > 8) {
      return json({ error: 'invalid_ai_plan' }, 502, headers);
    }
    const created = [];
    for (const item of parsed.tasks) {
      const title = String(item.title || '').trim().slice(0, 180);
      if (!title) continue;
      const dept = ['finance', 'marketing', 'sales', 'operations', 'research', 'support'].includes(item.department) ? item.department : 'executive';
      const description = String(item.description || '').slice(0, 4000);
      const rows = await sql`INSERT INTO tasks (title, description, department, status, priority, created_by, requires_approval, created_at, updated_at)
        VALUES (${title}, ${description}, ${dept}, 'pending', 3, 'ceo', false, now(), now())
        RETURNING id, title, description, department, status, priority, created_at, updated_at`;
      created.push(rows[0]);
    }
    await audit(sql, 'ceo.plan_created', 'goal', null, { goal, taskIds: created.map(t => t.id) });
    return json({ summary: String(parsed.summary || 'برنامه اولیه ساخته شد.'), tasks: created, execution: 'not_started' }, 201, headers);
  }

  return json({ error: 'not_found' }, 404, headers);
}

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch (error) {
      return json({ error: 'internal_error', message: 'درخواست انجام نشد؛ تنظیمات سرور و ساختار دیتابیس را بررسی کنید.' }, 500, cors(request, env));
    }
  },
};
