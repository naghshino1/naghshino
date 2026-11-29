import { neon } from '@neondatabase/serverless';
import { timingSafeEqual } from 'node:crypto';

const headers = {
  'content-type': 'application/json; charset=utf-8',
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'Authorization, Content-Type',
  'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS',
  'cache-control': 'no-store',
};
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers });
const sql = neon(process.env.DATABASE_URL);

function authorized(request) {
  const supplied = (request.headers.get('authorization') || '').replace(/^Bearer\\s+/i, '');
  const expected = process.env.ADMIN_TOKEN || '';
  if (!supplied || !expected) return false;
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function audit(event, entityType, entityId, details = {}) {
  await sql`INSERT INTO audit_events (actor, event_type, entity_type, entity_id, details, created_at)
    VALUES ('owner-api', ${event}, ${entityType}, ${entityId}, ${JSON.stringify(details)}::jsonb, now())`;
}

async function handle(request) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\\/api\\/?/, '');

  if (path === 'health' && request.method === 'GET') {
    try {
      await sql`SELECT 1`;
      return json({ ok: true, service: 'naghshino-company-os', databaseConnected: true, host: 'neon-functions', aiConfigured: false });
    } catch {
      return json({ ok: false, databaseConnected: false }, 503);
    }
  }

  if (!authorized(request)) return json({ error: 'unauthorized' }, 401);

  if (path === 'agents' && request.method === 'GET') {
    const agents = await sql`SELECT id, name, department, role, enabled FROM agents WHERE enabled = true ORDER BY CASE WHEN id = 'ceo' THEN 0 ELSE 1 END, department`;
    return json({ agents });
  }

  if (path === 'tasks' && request.method === 'GET') {
    const tasks = await sql`SELECT id, title, description, department, status, priority, assigned_agent, requires_approval, created_at, updated_at FROM tasks ORDER BY created_at DESC LIMIT 200`;
    return json({ tasks });
  }

  if (path === 'tasks' && request.method === 'POST') {
    const body = await request.json().catch(() => ({}));
    const title = String(body.title || '').trim();
    if (!title || title.length > 180) return json({ error: 'title_required_max_180' }, 400);
    const department = String(body.department || 'executive');
    const known = await sql`SELECT id FROM agents WHERE department = ${department} AND enabled = true LIMIT 1`;
    const validDepartment = known.length ? department : 'executive';
    const description = String(body.description || '').slice(0, 4000);
    const rows = await sql`INSERT INTO tasks (title, description, department, status, priority, created_by, requires_approval, created_at, updated_at)
      VALUES (${title}, ${description}, ${validDepartment}, 'pending', 3, 'owner', false, now(), now())
      RETURNING id, title, description, department, status, priority, created_at, updated_at`;
    await audit('task.created', 'task', rows[0].id, { title, department: validDepartment });
    return json({ task: rows[0] }, 201);
  }

  const taskMatch = path.match(/^tasks\\/([0-9a-f-]+)$/i);
  if (taskMatch && request.method === 'PATCH') {
    const body = await request.json().catch(() => ({}));
    const status = String(body.status || '');
    if (!['pending', 'in_progress', 'blocked', 'done', 'failed', 'cancelled'].includes(status)) return json({ error: 'invalid_status' }, 400);
    const rows = await sql`UPDATE tasks SET status = ${status}, updated_at = now() WHERE id = ${taskMatch[1]}::uuid
      RETURNING id, title, description, department, status, priority, created_at, updated_at`;
    if (!rows.length) return json({ error: 'task_not_found' }, 404);
    await audit('task.status_changed', 'task', rows[0].id, { status });
    return json({ task: rows[0] });
  }

  if (path === 'ceo/plan' && request.method === 'POST') {
    return json({ error: 'ai_not_configured', message: 'AI planning will be enabled after a zero-cost model and quota are verified.' }, 501);
  }
  return json({ error: 'not_found' }, 404);
}

export default { async fetch(request) {
  try { return await handle(request); }
  catch (error) {
    console.error('Naghshino API error:', error);
    return json({ error: 'internal_error', message: 'درخواست انجام نشد؛ تنظیمات سرور و ساختار دیتابیس را بررسی کنید.' }, 500);
  }
}};
