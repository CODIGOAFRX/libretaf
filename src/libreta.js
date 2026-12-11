import { DurableObject } from 'cloudflare:workers';

// Una libreta por cuenta: tareas y notas en el SQLite del Durable Object, y los cambios
// se mandan por WebSocket a cada pestaña abierta, venga de la web o de un agente.

export const LIMITS = {
    tasks: 3000,
    notes: 3000,
    titleChars: 500,
    detailChars: 5000,
    noteChars: 20000
};

export class Libreta extends DurableObject {
    constructor(ctx, env) {
        super(ctx, env);
        this.sql = ctx.storage.sql;
        ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
        ctx.blockConcurrencyWhile(async () => {
            this.sql.exec(`
                CREATE TABLE IF NOT EXISTS tasks (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    title TEXT NOT NULL,
                    detail TEXT NOT NULL DEFAULT '',
                    due TEXT,
                    priority INTEGER NOT NULL DEFAULT 0,
                    position REAL NOT NULL,
                    done_at INTEGER,
                    source TEXT NOT NULL,
                    created INTEGER NOT NULL,
                    updated INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS tasks_due ON tasks(due);
                CREATE TABLE IF NOT EXISTS notes (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    text TEXT NOT NULL,
                    pinned INTEGER NOT NULL DEFAULT 0,
                    source TEXT NOT NULL,
                    created INTEGER NOT NULL,
                    updated INTEGER NOT NULL
                );
            `);
        });
    }

    // ---- tareas ----

    // today es la fecha local de la cuenta (AAAA-MM-DD); la calcula el Worker con la zona horaria del usuario.
    listTasks(view, today) {
        let rows;
        if (view === 'today') {
            // Lo de hoy, lo que se quedó atrás sin hacer y lo que se completó hoy aunque fuera de otro día.
            rows = this.sql.exec(
                `SELECT * FROM tasks WHERE (due IS NOT NULL AND due <= ? AND done_at IS NULL) OR due = ?
                 ORDER BY done_at IS NOT NULL, due < ? DESC, position`, today, today, today
            ).toArray();
        } else if (view === 'upcoming') {
            rows = this.sql.exec(
                'SELECT * FROM tasks WHERE due > ? ORDER BY due, done_at IS NOT NULL, position', today
            ).toArray();
        } else if (view === 'nodate') {
            rows = this.sql.exec(
                'SELECT * FROM tasks WHERE due IS NULL ORDER BY done_at IS NOT NULL, position'
            ).toArray();
        } else if (view === 'done') {
            rows = this.sql.exec(
                'SELECT * FROM tasks WHERE done_at IS NOT NULL ORDER BY done_at DESC LIMIT 200'
            ).toArray();
        } else {
            rows = this.sql.exec('SELECT * FROM tasks ORDER BY due IS NULL, due, position').toArray();
        }
        return rows.map(publicTask);
    }

    counts(today) {
        const row = this.sql.exec(
            `SELECT
                SUM(CASE WHEN done_at IS NULL AND due IS NOT NULL AND due <= ?1 THEN 1 ELSE 0 END) AS today,
                SUM(CASE WHEN done_at IS NULL AND due > ?1 THEN 1 ELSE 0 END) AS upcoming,
                SUM(CASE WHEN done_at IS NULL AND due IS NULL THEN 1 ELSE 0 END) AS nodate
             FROM tasks`, today
        ).one();
        const notes = this.sql.exec('SELECT COUNT(*) AS n FROM notes').one().n;
        return { today: row.today || 0, upcoming: row.upcoming || 0, nodate: row.nodate || 0, notes };
    }

    getTask(id) {
        const row = this.sql.exec('SELECT * FROM tasks WHERE id = ?', id).toArray()[0];
        return row ? publicTask(row) : null;
    }

    addTask(input, source) {
        const total = this.sql.exec('SELECT COUNT(*) AS n FROM tasks').one().n;
        if (total >= LIMITS.tasks) throw new LimitError('La libreta ya tiene demasiadas tareas: borra las hechas antes');
        const now = Date.now();
        // Las nuevas van al final de su lista, salvo que pidan ir arriba.
        const edge = this.sql.exec(
            input.top ? 'SELECT COALESCE(MIN(position), 0) - 1 AS p FROM tasks' : 'SELECT COALESCE(MAX(position), 0) + 1 AS p FROM tasks'
        ).one().p;
        const row = this.sql.exec(
            `INSERT INTO tasks (title, detail, due, priority, position, done_at, source, created, updated)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
            input.title, input.detail || '', input.due ?? null, input.priority ? 1 : 0, edge,
            input.done ? now : null, source, now, now
        ).one();
        const task = publicTask(row);
        this.#broadcast({ type: 'task', task, by: source });
        return task;
    }

    updateTask(id, patch, source) {
        const current = this.sql.exec('SELECT * FROM tasks WHERE id = ?', id).toArray()[0];
        if (!current) return null;
        const next = {
            title: patch.title ?? current.title,
            detail: patch.detail ?? current.detail,
            due: patch.due !== undefined ? patch.due : current.due,
            priority: patch.priority !== undefined ? (patch.priority ? 1 : 0) : current.priority,
            position: patch.position ?? current.position,
            done_at: patch.done === undefined ? current.done_at : (patch.done ? (current.done_at || Date.now()) : null)
        };
        const row = this.sql.exec(
            `UPDATE tasks SET title = ?, detail = ?, due = ?, priority = ?, position = ?, done_at = ?, updated = ?
             WHERE id = ? RETURNING *`,
            next.title, next.detail, next.due, next.priority, next.position, next.done_at, Date.now(), id
        ).one();
        const task = publicTask(row);
        this.#broadcast({ type: 'task', task, by: source });
        return task;
    }

    // Recoloca las tareas en el orden dado, dentro de las posiciones que ya ocupaban.
    reorder(ids, source) {
        const unique = [...new Set(ids)];
        const rows = this.sql.exec(
            `SELECT id, position FROM tasks WHERE id IN (${unique.map(() => '?').join(',')}) ORDER BY position`, ...unique
        ).toArray();
        if (rows.length !== unique.length) return null;
        const slots = rows.map(row => row.position);
        const now = Date.now();
        unique.forEach((id, index) => {
            this.sql.exec('UPDATE tasks SET position = ?, updated = ? WHERE id = ?', slots[index], now, id);
        });
        const tasks = unique.map(id => publicTask(this.sql.exec('SELECT * FROM tasks WHERE id = ?', id).one()));
        this.#broadcast({ type: 'reorder', tasks, by: source });
        return tasks;
    }

    removeTask(id, source) {
        const gone = this.sql.exec('DELETE FROM tasks WHERE id = ? RETURNING id', id).toArray().length > 0;
        if (gone) this.#broadcast({ type: 'task-removed', id, by: source });
        return gone;
    }

    clearDone(source) {
        const ids = this.sql.exec('DELETE FROM tasks WHERE done_at IS NOT NULL RETURNING id').toArray().map(row => row.id);
        for (const id of ids) this.#broadcast({ type: 'task-removed', id, by: source });
        return ids.length;
    }

    // ---- notas ----

    listNotes(query, limit = 500) {
        const q = String(query || '').trim();
        const rows = q
            ? this.sql.exec(
                "SELECT * FROM notes WHERE text LIKE ? ESCAPE '\\' ORDER BY pinned DESC, updated DESC LIMIT ?",
                `%${q.replace(/[\\%_]/g, char => `\\${char}`)}%`, limit
            ).toArray()
            : this.sql.exec('SELECT * FROM notes ORDER BY pinned DESC, updated DESC LIMIT ?', limit).toArray();
        return rows.map(publicNote);
    }

    getNote(id) {
        const row = this.sql.exec('SELECT * FROM notes WHERE id = ?', id).toArray()[0];
        return row ? publicNote(row) : null;
    }

    addNote(input, source) {
        const total = this.sql.exec('SELECT COUNT(*) AS n FROM notes').one().n;
        if (total >= LIMITS.notes) throw new LimitError('La libreta ya tiene demasiadas notas: borra alguna antes');
        const now = Date.now();
        const row = this.sql.exec(
            'INSERT INTO notes (text, pinned, source, created, updated) VALUES (?, ?, ?, ?, ?) RETURNING *',
            input.text, input.pinned ? 1 : 0, source, now, now
        ).one();
        const note = publicNote(row);
        this.#broadcast({ type: 'note', note, by: source });
        return note;
    }

    updateNote(id, patch, source) {
        const current = this.sql.exec('SELECT * FROM notes WHERE id = ?', id).toArray()[0];
        if (!current) return null;
        const row = this.sql.exec(
            'UPDATE notes SET text = ?, pinned = ?, updated = ? WHERE id = ? RETURNING *',
            patch.text ?? current.text,
            patch.pinned !== undefined ? (patch.pinned ? 1 : 0) : current.pinned,
            Date.now(), id
        ).one();
        const note = publicNote(row);
        this.#broadcast({ type: 'note', note, by: source });
        return note;
    }

    removeNote(id, source) {
        const gone = this.sql.exec('DELETE FROM notes WHERE id = ? RETURNING id', id).toArray().length > 0;
        if (gone) this.#broadcast({ type: 'note-removed', id, by: source });
        return gone;
    }

    // ---- cuenta ----

    async wipe() {
        for (const ws of this.ctx.getWebSockets()) ws.close(4001, 'Cuenta borrada');
        await this.ctx.storage.deleteAll();
    }

    closeSession(sessionId) {
        for (const ws of this.ctx.getWebSockets(sessionId)) ws.close(4001, 'Sesión cerrada');
    }

    // ---- WebSocket con hibernación ----

    async fetch(request) {
        const url = new URL(request.url);
        if (url.pathname === '/live') {
            const session = request.headers.get('X-Libreta-Session') || 'anon';
            const pair = new WebSocketPair();
            this.ctx.acceptWebSocket(pair[1], [session]);
            return new Response(null, { status: 101, webSocket: pair[0] });
        }
        return Response.json({ error: 'No existe' }, { status: 404 });
    }

    webSocketMessage(ws, message) {
        if (message === 'ping') ws.send('pong');
    }

    webSocketClose(ws, code) {
        try { ws.close(code === 1005 ? 1000 : code, 'Adiós'); } catch { /* ya cerrado */ }
    }

    #broadcast(event) {
        const data = JSON.stringify(event);
        for (const ws of this.ctx.getWebSockets()) {
            try { ws.send(data); } catch { /* se limpia al cerrarse */ }
        }
    }
}

export class LimitError extends Error {}

function publicTask(row) {
    return {
        id: row.id,
        title: row.title,
        detail: row.detail || '',
        due: row.due || null,
        priority: row.priority ? 1 : 0,
        position: row.position,
        done: row.done_at !== null && row.done_at !== undefined,
        doneAt: row.done_at || null,
        source: row.source,
        created: row.created,
        updated: row.updated
    };
}

function publicNote(row) {
    return {
        id: row.id,
        text: row.text,
        pinned: Boolean(row.pinned),
        source: row.source,
        created: row.created,
        updated: row.updated
    };
}
