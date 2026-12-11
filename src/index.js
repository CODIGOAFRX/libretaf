// Worker de LibretAF: sirve la app en /proyecto/libretaf y su API en /proyecto/libretaf/api.
// La misma API vale para la web (cookie de sesión) y para los agentes (Authorization: Bearer <clave>).
// Cuentas, sesiones y claves en D1; las tareas y notas de cada cuenta, en su Durable Object.

export { Libreta } from './libreta.js';
import { LIMITS, LimitError } from './libreta.js';

const BASE = '/proyecto/libretaf';
const API = `${BASE}/api`;
const COOKIE = 'libretaf';
const YEAR = 365 * 24 * 60 * 60;
const PBKDF2_ITERATIONS = 100000; // el máximo que admite Workers
const KEY_PREFIX = 'laf_';
const MAX_KEYS = 10;
const AGENT_RATE = 120; // peticiones por minuto y clave

export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);

        // La web principal vive en www: así la cookie de sesión es siempre la misma.
        if (url.hostname === 'pedrogomez.dev') {
            url.hostname = 'www.pedrogomez.dev';
            return Response.redirect(url.toString(), 308);
        }
        if (url.pathname === BASE) return Response.redirect(`${url.origin}${BASE}/`, 308);
        if (url.pathname !== API && !url.pathname.startsWith(`${API}/`)) return env.ASSETS.fetch(request);

        try {
            return withHeaders(await route(request, env, ctx, url));
        } catch (error) {
            if (error instanceof HttpError) return withHeaders(json({ error: error.message }, error.status));
            if (error instanceof LimitError) return withHeaders(json({ error: error.message }, 409));
            console.error(JSON.stringify({ msg: 'error', path: url.pathname, error: String(error && error.stack || error) }));
            return withHeaders(json({ error: 'Algo ha fallado en el servidor. Prueba otra vez.' }, 500));
        }
    }
};

async function route(request, env, ctx, url) {
    const path = url.pathname.slice(API.length) || '/';
    const method = request.method;
    const bearer = (request.headers.get('Authorization') || '').match(/^Bearer\s+(\S+)$/i);

    if (method === 'OPTIONS') return new Response(null, { status: 204 });
    if (path === '/' && method === 'GET') return json(apiIndex(url));

    // Con cookie, todo lo que escribe exige la cabecera propia: un formulario de otra web no puede ponerla.
    // Con clave no hace falta: el navegador nunca la manda solo.
    if (!bearer && method !== 'GET' && method !== 'HEAD' && request.headers.get('X-LibretAF') !== '1') {
        throw new HttpError(403, 'Petición rechazada');
    }

    if (!bearer) {
        if (path === '/signup' && method === 'POST') return signup(request, env);
        if (path === '/login' && method === 'POST') return login(request, env);
    }

    const auth = bearer ? await keyAuth(env, ctx, bearer[1]) : await sessionAuth(request, env, ctx);
    const stub = env.LIBRETA.getByName(auth.user.id);
    const today = localDate(auth.user.tz);
    const source = auth.source;

    // ---- solo con sesión: cuenta, claves y tiempo real ----
    if (auth.kind === 'session') {
        if (path === '/me' && method === 'GET') {
            return json({ user: publicUser(auth.user), today, counts: await stub.counts(today) });
        }
        if (path === '/me' && method === 'PATCH') {
            const body = await readJson(request, 2048);
            const name = body.name !== undefined ? cleanText(body.name, 60) : auth.user.name;
            const tz = body.tz !== undefined ? cleanTz(body.tz) : auth.user.tz;
            await env.DB.prepare('UPDATE users SET name = ?, tz = ? WHERE id = ?').bind(name, tz, auth.user.id).run();
            return json({ user: publicUser({ ...auth.user, name, tz }), today: localDate(tz) });
        }
        if (path === '/keys' && method === 'GET') return listKeys(env, auth);
        if (path === '/keys' && method === 'POST') return createKey(request, env, auth);
        const keyMatch = path.match(/^\/keys\/([a-f0-9-]{36})$/);
        if (keyMatch && method === 'DELETE') {
            const result = await env.DB.prepare('DELETE FROM api_keys WHERE id = ? AND user_id = ?').bind(keyMatch[1], auth.user.id).run();
            if (!result.meta.changes) throw new HttpError(404, 'Esa clave ya no existe');
            return json({ ok: true });
        }
        if (path === '/live' && method === 'GET') {
            if (request.headers.get('Upgrade') !== 'websocket') throw new HttpError(426, 'Hace falta WebSocket');
            if (request.headers.get('Origin') !== url.origin) throw new HttpError(403, 'Origen no permitido');
            return stub.fetch(new Request('https://do/live', {
                headers: {
                    'X-Libreta-Session': auth.sessionId,
                    Upgrade: 'websocket',
                    'Sec-WebSocket-Key': request.headers.get('Sec-WebSocket-Key') || '',
                    'Sec-WebSocket-Version': request.headers.get('Sec-WebSocket-Version') || '13'
                }
            }));
        }
        if (path === '/logout' && method === 'POST') {
            await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(auth.sessionId).run();
            await stub.closeSession(auth.sessionId);
            return withCookie(json({ ok: true }), clearCookie());
        }
        if (path === '/account' && method === 'DELETE') {
            const body = await readJson(request, 2048);
            if (!(await verifyPassword(String(body.password || ''), auth.user))) throw new HttpError(403, 'La contraseña no es correcta');
            await stub.wipe();
            await env.DB.batch([
                env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(auth.user.id),
                env.DB.prepare('DELETE FROM api_keys WHERE user_id = ?').bind(auth.user.id),
                env.DB.prepare('DELETE FROM users WHERE id = ?').bind(auth.user.id)
            ]);
            return withCookie(json({ ok: true }), clearCookie());
        }
    }

    // ---- web y agentes ----

    if (path === '/today' && method === 'GET') {
        // Resumen pensado para un agente: el día, lo pendiente y lo último apuntado.
        const [tasks, upcoming, notes, counts] = await Promise.all([
            stub.listTasks('today', today), stub.listTasks('upcoming', today), stub.listNotes('', 10), stub.counts(today)
        ]);
        return json({ today, timezone: auth.user.tz, counts, tasks, upcoming: upcoming.filter(task => !task.done).slice(0, 20), notes });
    }

    if (path === '/tasks' && method === 'GET') {
        const view = url.searchParams.get('view') || 'today';
        if (!['today', 'upcoming', 'nodate', 'done', 'all'].includes(view)) {
            throw new HttpError(400, 'view tiene que ser today, upcoming, nodate, done o all');
        }
        return json({ today, view, tasks: await stub.listTasks(view, today) });
    }
    if (path === '/tasks' && method === 'POST') {
        const body = await readJson(request, 64 * 1024);
        // Un agente puede mandar varias de golpe: { "tasks": [ ... ] }.
        if (Array.isArray(body.tasks)) {
            if (!body.tasks.length || body.tasks.length > 50) throw new HttpError(400, 'Manda entre 1 y 50 tareas');
            const inputs = body.tasks.map(task => taskInput(task, today, true));
            const tasks = [];
            for (const input of inputs) tasks.push(await stub.addTask(input, source));
            return json({ tasks }, 201);
        }
        return json({ task: await stub.addTask(taskInput(body, today, true), source) }, 201);
    }
    if (path === '/tasks/reorder' && method === 'POST') {
        const body = await readJson(request, 32 * 1024);
        const ids = Array.isArray(body.ids) ? body.ids.map(Number).filter(Number.isInteger) : [];
        if (ids.length < 2 || ids.length > 500) throw new HttpError(400, 'Manda en ids el nuevo orden (de 2 a 500 tareas)');
        const tasks = await stub.reorder(ids, source);
        if (!tasks) throw new HttpError(404, 'Alguna de esas tareas ya no existe');
        return json({ tasks });
    }
    if (path === '/tasks/done' && method === 'DELETE') {
        return json({ removed: await stub.clearDone(source) });
    }
    const taskMatch = path.match(/^\/tasks\/(\d+)$/);
    if (taskMatch) {
        const id = Number(taskMatch[1]);
        if (method === 'GET') {
            const task = await stub.getTask(id);
            if (!task) throw new HttpError(404, 'Esa tarea no existe');
            return json({ task });
        }
        if (method === 'PATCH') {
            const body = await readJson(request, 16 * 1024);
            const task = await stub.updateTask(id, taskInput(body, today, false), source);
            if (!task) throw new HttpError(404, 'Esa tarea no existe');
            return json({ task });
        }
        if (method === 'DELETE') {
            if (!(await stub.removeTask(id, source))) throw new HttpError(404, 'Esa tarea no existe');
            return json({ ok: true });
        }
    }

    if (path === '/notes' && method === 'GET') {
        return json({ notes: await stub.listNotes(url.searchParams.get('q') || '') });
    }
    if (path === '/notes' && method === 'POST') {
        const body = await readJson(request, 96 * 1024);
        return json({ note: await stub.addNote(noteInput(body, true), source) }, 201);
    }
    const noteMatch = path.match(/^\/notes\/(\d+)$/);
    if (noteMatch) {
        const id = Number(noteMatch[1]);
        if (method === 'GET') {
            const note = await stub.getNote(id);
            if (!note) throw new HttpError(404, 'Esa nota no existe');
            return json({ note });
        }
        if (method === 'PATCH') {
            const body = await readJson(request, 96 * 1024);
            const note = await stub.updateNote(id, noteInput(body, false), source);
            if (!note) throw new HttpError(404, 'Esa nota no existe');
            return json({ note });
        }
        if (method === 'DELETE') {
            if (!(await stub.removeNote(id, source))) throw new HttpError(404, 'Esa nota no existe');
            return json({ ok: true });
        }
    }

    if (auth.kind === 'key' && ['/me', '/keys', '/live', '/logout', '/account'].includes(path)) {
        throw new HttpError(403, 'Una clave de API no puede tocar la cuenta: entra en la web para eso');
    }
    throw new HttpError(404, 'No existe. Mira GET /proyecto/libretaf/api para ver las rutas.');
}

// ---------- validación ----------

function taskInput(body, today, creating) {
    const out = {};
    if (creating || body.title !== undefined) {
        const title = cleanText(body.title, LIMITS.titleChars);
        if (!title) throw new HttpError(400, 'La tarea necesita un título (title)');
        out.title = title;
    }
    if (body.detail !== undefined) out.detail = cleanText(body.detail, LIMITS.detailChars, true);
    if (body.due !== undefined) out.due = parseDue(body.due, today);
    else if (creating) out.due = null;
    if (body.priority !== undefined) out.priority = Boolean(body.priority);
    if (body.done !== undefined) out.done = Boolean(body.done);
    if (creating && body.top) out.top = true;
    if (!creating && body.position !== undefined) {
        const position = Number(body.position);
        if (!Number.isFinite(position)) throw new HttpError(400, 'position tiene que ser un número');
        out.position = position;
    }
    return out;
}

function noteInput(body, creating) {
    const out = {};
    if (creating || body.text !== undefined) {
        const text = cleanText(body.text, LIMITS.noteChars, true);
        if (!text) throw new HttpError(400, 'La nota está vacía (text)');
        out.text = text;
    }
    if (body.pinned !== undefined) out.pinned = Boolean(body.pinned);
    return out;
}

// Acepta null, «today», «hoy», «tomorrow», «mañana» o AAAA-MM-DD.
function parseDue(value, today) {
    if (value === null || value === '' || value === false) return null;
    const text = String(value).trim().toLowerCase();
    if (text === 'today' || text === 'hoy') return today;
    if (text === 'tomorrow' || text === 'mañana' || text === 'manana') return addDays(today, 1);
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
        const date = new Date(`${text}T00:00:00Z`);
        if (!Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text) return text;
    }
    throw new HttpError(400, 'due tiene que ser AAAA-MM-DD, «today», «tomorrow» o null');
}

function addDays(isoDate, days) {
    const date = new Date(`${isoDate}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

function localDate(tz) {
    try {
        return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch {
        return new Date().toISOString().slice(0, 10);
    }
}

function cleanTz(value) {
    const tz = String(value || '').slice(0, 64);
    try {
        new Intl.DateTimeFormat('en', { timeZone: tz });
        return tz;
    } catch {
        throw new HttpError(400, 'Zona horaria desconocida');
    }
}

function cleanText(value, max, multiline = false) {
    if (value === undefined || value === null) return '';
    let text = String(value).replace(/\r\n/g, '\n');
    text = multiline ? text.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '') : text.replace(/[\u0000-\u001f\u007f]/g, ' ');
    text = text.trim();
    if (text.length > max) throw new HttpError(413, `Pasa de ${max} caracteres`);
    return text;
}

// ---------- cuentas ----------

async function signup(request, env) {
    await throttle(env, `signup:${clientIp(request)}`, 5, 24 * 60 * 60, 'Ya se han creado 5 cuentas desde esta red hoy. Prueba mañana.');
    const body = await readJson(request, 2048);
    const username = cleanUsername(body.username);
    const password = String(body.password || '');
    if (password.length < 8) throw new HttpError(400, 'La contraseña necesita al menos 8 caracteres');
    if (password.length > 200) throw new HttpError(400, 'La contraseña es demasiado larga');
    const name = cleanText(body.name, 60);
    const tz = body.tz ? safeTz(body.tz) : 'Europe/Madrid';

    const exists = await env.DB.prepare('SELECT 1 FROM users WHERE username = ?').bind(username).first();
    if (exists) throw new HttpError(409, 'Ya hay una cuenta con ese correo. Entra con tu contraseña.');

    const salt = randomHex(16);
    const user = { id: crypto.randomUUID(), username, name, tz, salt, pass_hash: await hashPassword(password, salt) };
    await env.DB.prepare('INSERT INTO users (id, username, name, pass_hash, salt, tz, created) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(user.id, user.username, user.name, user.pass_hash, user.salt, user.tz, Date.now()).run();
    return createSession(env, request, user);
}

async function login(request, env) {
    const body = await readJson(request, 2048);
    const username = String(body.username || '').trim().toLowerCase();
    const user = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(username).first();
    const ok = user && await verifyPassword(String(body.password || ''), user);
    if (!ok) {
        await throttle(env, `login:${clientIp(request)}`, 10, 15 * 60, 'Demasiados intentos. Espera 15 minutos.');
        throw new HttpError(401, 'El correo o la contraseña no son correctos');
    }
    // El navegador manda su zona horaria al entrar: así «hoy» es su hoy.
    if (body.tz && safeTz(body.tz) !== user.tz) {
        user.tz = safeTz(body.tz);
        await env.DB.prepare('UPDATE users SET tz = ? WHERE id = ?').bind(user.tz, user.id).run();
    }
    return createSession(env, request, user);
}

function safeTz(value) {
    try { return cleanTz(value); } catch { return 'Europe/Madrid'; }
}

async function createSession(env, request, user) {
    const token = randomHex(32);
    const now = Date.now();
    await env.DB.prepare('INSERT INTO sessions (id, user_id, created, last_seen, agent) VALUES (?, ?, ?, ?, ?)')
        .bind(await sha256(token), user.id, now, now, (request.headers.get('User-Agent') || '').slice(0, 300)).run();
    return withCookie(json({ ok: true, user: publicUser(user) }, 201), sessionCookie(token));
}

async function sessionAuth(request, env, ctx) {
    const token = readCookie(request, COOKIE);
    if (!token || !/^[a-f0-9]{64}$/.test(token)) throw new HttpError(401, 'Entra para ver tu libreta');
    const id = await sha256(token);
    const row = await env.DB.prepare(
        'SELECT s.id AS session_id, s.last_seen, u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?'
    ).bind(id).first();
    if (!row) throw new HttpError(401, 'Tu sesión se ha cerrado. Vuelve a entrar.');
    if (Date.now() - row.last_seen > 60 * 60 * 1000) {
        ctx.waitUntil(env.DB.prepare('UPDATE sessions SET last_seen = ? WHERE id = ?').bind(Date.now(), id).run());
    }
    return { kind: 'session', user: row, sessionId: row.session_id, source: 'web' };
}

async function keyAuth(env, ctx, key) {
    if (!key.startsWith(KEY_PREFIX) || key.length !== KEY_PREFIX.length + 48) throw new HttpError(401, 'Clave de API no válida');
    const row = await env.DB.prepare(
        'SELECT k.id AS key_id, k.label, u.* FROM api_keys k JOIN users u ON u.id = k.user_id WHERE k.key_hash = ?'
    ).bind(await sha256(key)).first();
    if (!row) throw new HttpError(401, 'Clave de API no válida o revocada');
    await throttle(env, `key:${row.key_id}:${Math.floor(Date.now() / 60000)}`, AGENT_RATE, 120, `Más de ${AGENT_RATE} peticiones por minuto con esta clave. Espera un poco.`);
    ctx.waitUntil(env.DB.prepare('UPDATE api_keys SET last_used = ? WHERE id = ?').bind(Date.now(), row.key_id).run());
    return { kind: 'key', user: row, keyId: row.key_id, source: `agente:${row.label}` };
}

async function listKeys(env, auth) {
    const rows = await env.DB.prepare(
        'SELECT id, label, hint, created, last_used FROM api_keys WHERE user_id = ? ORDER BY created DESC'
    ).bind(auth.user.id).all();
    return json({ keys: rows.results.map(row => ({ id: row.id, label: row.label, hint: row.hint, created: row.created, lastUsed: row.last_used })) });
}

async function createKey(request, env, auth) {
    const body = await readJson(request, 1024);
    const label = cleanText(body.label, 40);
    if (!label) throw new HttpError(400, 'Ponle un nombre a la clave, por ejemplo el de tu agente');
    const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM api_keys WHERE user_id = ?').bind(auth.user.id).first();
    if (count.n >= MAX_KEYS) throw new HttpError(409, `Como mucho ${MAX_KEYS} claves. Revoca alguna antes.`);
    const key = KEY_PREFIX + randomHex(24);
    const row = { id: crypto.randomUUID(), label, hint: key.slice(-4), created: Date.now() };
    await env.DB.prepare('INSERT INTO api_keys (id, user_id, key_hash, label, hint, created) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(row.id, auth.user.id, await sha256(key), row.label, row.hint, row.created).run();
    // La clave completa solo sale aquí, una vez.
    return json({ key, info: { ...row, lastUsed: null } }, 201);
}

function publicUser(user) {
    return { username: user.username, name: user.name || '', tz: user.tz };
}

function apiIndex(url) {
    const base = `${url.origin}${API}`;
    return {
        name: 'LibretAF API',
        auth: 'Authorization: Bearer laf_… (crea la clave en la web, en «Claves de API»)',
        base,
        dates: 'due admite AAAA-MM-DD, "today", "tomorrow" o null. «Hoy» es el de la zona horaria de la cuenta.',
        routes: [
            'GET    /today                 resumen del día: tareas de hoy y vencidas, próximas y últimas notas',
            'GET    /tasks?view=today|upcoming|nodate|done|all',
            'POST   /tasks                 { title, due?, priority?, detail?, done?, top? } o { tasks: [ … ] } (hasta 50)',
            'GET    /tasks/:id',
            'PATCH  /tasks/:id             { title?, due?, priority?, detail?, done? }',
            'DELETE /tasks/:id',
            'POST   /tasks/reorder         { ids: [ … ] } en el orden nuevo',
            'DELETE /tasks/done            borra las tareas hechas',
            'GET    /notes?q=texto',
            'POST   /notes                 { text, pinned? }',
            'GET    /notes/:id',
            'PATCH  /notes/:id             { text?, pinned? }',
            'DELETE /notes/:id'
        ],
        limits: { requestsPerMinute: AGENT_RATE, titleChars: LIMITS.titleChars, noteChars: LIMITS.noteChars }
    };
}

// ---------- utilidades ----------

class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

async function throttle(env, key, max, windowSeconds, message) {
    const now = Date.now();
    const row = await env.DB.prepare(
        `INSERT INTO throttle (key, count, reset) VALUES (?1, 1, ?2)
         ON CONFLICT(key) DO UPDATE SET
            count = CASE WHEN throttle.reset < ?3 THEN 1 ELSE throttle.count + 1 END,
            reset = CASE WHEN throttle.reset < ?3 THEN ?2 ELSE throttle.reset END
         RETURNING count`
    ).bind(key, now + windowSeconds * 1000, now).first();
    if (row.count > max) throw new HttpError(429, message);
}

async function hashPassword(password, saltHex) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', hash: 'SHA-256', salt: hexToBytes(saltHex), iterations: PBKDF2_ITERATIONS }, key, 256
    );
    return bytesToHex(new Uint8Array(bits));
}

async function verifyPassword(password, user) {
    const candidate = hexToBytes(await hashPassword(password, user.salt));
    const stored = hexToBytes(user.pass_hash);
    if (candidate.byteLength !== stored.byteLength) return false;
    return crypto.subtle.timingSafeEqual(candidate, stored);
}

async function sha256(text) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return bytesToHex(new Uint8Array(digest));
}

function cleanUsername(value) {
    const email = String(value || '').trim().toLowerCase();
    if (email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new HttpError(400, 'Escribe un correo válido');
    return email;
}

async function readJson(request, maxBytes) {
    const length = Number(request.headers.get('Content-Length') || 0);
    if (length > maxBytes) throw new HttpError(413, 'Demasiado grande');
    const text = await request.text();
    if (text.length > maxBytes) throw new HttpError(413, 'Demasiado grande');
    try {
        const value = JSON.parse(text || '{}');
        return value && typeof value === 'object' ? value : {};
    } catch {
        throw new HttpError(400, 'El cuerpo no es JSON válido');
    }
}

function readCookie(request, name) {
    for (const part of (request.headers.get('Cookie') || '').split(';')) {
        const [key, ...rest] = part.trim().split('=');
        if (key === name) return rest.join('=');
    }
    return '';
}

function sessionCookie(token) {
    return `${COOKIE}=${token}; Path=${BASE}; Max-Age=${YEAR}; HttpOnly; Secure; SameSite=Lax`;
}

function clearCookie() {
    return `${COOKIE}=; Path=${BASE}; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
}

function withCookie(response, cookie) {
    response.headers.append('Set-Cookie', cookie);
    return response;
}

function clientIp(request) {
    return request.headers.get('CF-Connecting-IP') || '0.0.0.0';
}

function randomHex(bytes) {
    return bytesToHex(crypto.getRandomValues(new Uint8Array(bytes)));
}

function bytesToHex(bytes) {
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
    const bytes = new Uint8Array(hex.length / 2);
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = parseInt(hex.slice(index * 2, index * 2 + 2), 16);
    return bytes;
}

function json(payload, status = 200) {
    return new Response(JSON.stringify(payload), {
        status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    });
}

function withHeaders(response) {
    if (response.status === 101) return response;
    const copy = new Response(response.body, response);
    copy.headers.set('X-Content-Type-Options', 'nosniff');
    copy.headers.set('Referrer-Policy', 'same-origin');
    if (!copy.headers.has('Cache-Control')) copy.headers.set('Cache-Control', 'no-store');
    return copy;
}
