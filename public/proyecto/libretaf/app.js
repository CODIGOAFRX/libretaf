// LibretAF: tareas y notas rápidas. Todo el estado vive en memoria y se mantiene al día por WebSocket,
// así que lo que escribe un agente por la API aparece aquí sin recargar.

import { agitar, cambiarTexto, copiado, mirar, ponerCifra, repintarFilas, salir } from './transiciones.js';

const API = new URL('api', location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '')).pathname;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

const state = {
    user: null,
    today: '',
    tasks: new Map(),
    notes: new Map(),
    keys: [],
    view: 'hoy',
    day: '',
    noteQuery: ''
};

// ---------- API ----------

class ApiError extends Error {
    constructor(status, message) { super(message); this.status = status; }
}

async function api(path, { method = 'GET', body } = {}) {
    const headers = { 'X-LibretAF': '1' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    let response;
    try {
        response = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), credentials: 'same-origin' });
    } catch {
        throw new ApiError(0, 'Sin conexión. Comprueba la red y prueba otra vez.');
    }
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && state.user) {
        showGate();
        throw new ApiError(401, data.error || 'Tu sesión se ha cerrado');
    }
    if (!response.ok) throw new ApiError(response.status, data.error || 'Algo ha fallado. Prueba otra vez.');
    return data;
}

// ---------- fechas ----------

function localToday(tz) {
    try {
        return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch {
        return new Date().toISOString().slice(0, 10);
    }
}
function parseIso(iso) { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); }
function addDays(iso, days) { const date = parseIso(iso); date.setUTCDate(date.getUTCDate() + days); return date.toISOString().slice(0, 10); }
function fmt(iso, options) { return new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', ...options }).format(parseIso(iso)); }
function dayParts(iso) {
    return {
        num: String(parseIso(iso).getUTCDate()),
        month: fmt(iso, { month: 'long' }),
        weekday: fmt(iso, { weekday: 'long' }),
        year: String(parseIso(iso).getUTCFullYear()),
        sunday: parseIso(iso).getUTCDay() === 0
    };
}
function dueLabel(iso) {
    if (!iso) return '';
    if (iso === state.today) return 'Hoy';
    if (iso === addDays(state.today, 1)) return 'Mañana';
    if (iso === addDays(state.today, -1)) return 'Ayer';
    const sameYear = iso.slice(0, 4) === state.today.slice(0, 4);
    const diff = (parseIso(iso) - parseIso(state.today)) / 86400000;
    if (diff > 0 && diff < 7) return capitalize(fmt(iso, { weekday: 'long' }));
    return fmt(iso, sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');
}
function ago(ms) {
    const minutes = Math.round((Date.now() - ms) / 60000);
    if (minutes < 1) return 'ahora';
    if (minutes < 60) return `hace ${minutes} min`;
    const hours = Math.round(minutes / 60);
    if (hours < 24 && new Date(ms).toDateString() === new Date().toDateString()) return `hace ${hours} h`;
    const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
    if (new Date(ms).toDateString() === yesterday.toDateString()) return 'ayer';
    const date = new Date(ms);
    const sameYear = date.getFullYear() === new Date().getFullYear();
    return new Intl.DateTimeFormat('es-ES', sameYear ? { weekday: 'short', day: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' }).format(date).replace('.', '');
}
// La letra pequeña del taco: semana del año (ISO), día del año y los que quedan.
function fineprint(iso) {
    const date = parseIso(iso);
    const year = date.getUTCFullYear();
    const start = Date.UTC(year, 0, 1);
    const dayOfYear = Math.round((date - start) / 86400000) + 1;
    const left = Math.round((Date.UTC(year + 1, 0, 1) - start) / 86400000) - dayOfYear;
    const thursday = new Date(date);
    thursday.setUTCDate(date.getUTCDate() + 3 - ((date.getUTCDay() + 6) % 7));
    const week = 1 + Math.round((thursday - Date.UTC(thursday.getUTCFullYear(), 0, 1)) / 86400000 / 7 - 0.5 + 1 / 14);
    return `semana ${week} · día ${dayOfYear} · ${left === 1 ? 'queda 1' : `quedan ${left}`}`;
}
function capitalize(text) { return text.charAt(0).toUpperCase() + text.slice(1); }
function agentName(source) { return source && source.startsWith('agente:') ? source.slice(7) : ''; }

// ---------- selección de tareas ----------

const byPosition = (a, b) => a.position - b.position || a.id - b.id;
const allTasks = () => [...state.tasks.values()];

function dayTasks(day) {
    const isToday = day === state.today;
    const tasks = allTasks();
    const overdue = isToday ? tasks.filter(task => !task.done && task.due && task.due < day).sort((a, b) => a.due.localeCompare(b.due) || byPosition(a, b)) : [];
    const pending = tasks.filter(task => !task.done && task.due === day).sort(byPosition);
    const done = tasks.filter(task => task.done && task.due === day).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
    return { overdue, pending, done };
}

function counts() {
    let today = 0, late = 0, upcoming = 0, nodate = 0;
    for (const task of state.tasks.values()) {
        if (task.done) continue;
        if (!task.due) nodate += 1;
        else if (task.due <= state.today) { today += 1; if (task.due < state.today) late += 1; }
        else upcoming += 1;
    }
    return { today, late, upcoming, nodate, notes: state.notes.size };
}

// ---------- pintar ----------

function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (value === undefined || value === null || value === false) continue;
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = value;
        else if (key === 'dataset') Object.assign(node.dataset, value);
        else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
        else node.setAttribute(key, value === true ? '' : value);
    }
    for (const child of children.flat()) if (child) node.append(child);
    return node;
}

let ticked = { id: 0, at: 0 };
function taskItem(task, { showDue = false, draggable = false, late = false } = {}) {
    const agent = agentName(task.source);
    const checkbox = el('input', { type: 'checkbox', class: 'ck', 'aria-label': task.done ? `Marcar como pendiente: ${task.title}` : `Completar: ${task.title}`, dataset: { focus: `ck-${task.id}` } });
    checkbox.checked = task.done;
    // La fila se pinta de nuevo al marcarla (y otra vez al contestar el servidor): el trazo sigue por donde iba.
    const age = performance.now() - ticked.at;
    if (ticked.id === task.id && task.done && age < 400) {
        checkbox.classList.add('recien');
        checkbox.style.setProperty('--check-edad', `${-Math.round(age)}ms`);
    }
    checkbox.addEventListener('change', () => toggleTask(task.id, checkbox.checked));
    const meta = el('div', { class: 'task-meta' },
        task.priority && !task.done ? el('span', { class: 'prio', text: 'Prioridad' }) : null,
        showDue || late ? el('span', { class: `due${late ? ' late' : ''}`, text: dueLabel(task.due) }) : null,
        agent ? el('span', { class: 'agent', title: `Lo añadió ${agent}` }, el('span', { text: agent })) : null
    );
    const item = el('li', {
        class: `task${task.done ? ' done' : ''}`, dataset: { id: task.id, fila: `t${task.id}` },
        draggable: draggable ? 'true' : null
    },
    checkbox,
    el('div', { class: 'task-body' },
        el('button', { type: 'button', class: 'task-title', text: task.title, 'aria-label': `Editar: ${task.title}`, dataset: { focus: `t-${task.id}` }, onclick: () => openTask(task.id) }),
        task.detail ? el('p', { class: 'task-detail', text: task.detail }) : null
    ),
    meta.childElementCount ? meta : null);
    if (draggable) wireDrag(item);
    return item;
}

function fillList(list, tasks, options) {
    list.replaceChildren(...tasks.map(task => taskItem(task, options)));
}

function renderDay() {
    const day = state.day || state.today;
    const parts = dayParts(day);
    const isToday = day === state.today;
    const { overdue, pending, done } = dayTasks(day);
    const section = $('#v-day');

    $('#day-num').textContent = parts.num;
    $('#day-month').textContent = parts.month;
    $('#day-week').textContent = isToday ? `${parts.weekday} · hoy` : `${parts.weekday} · ${parts.year}`;
    $('#day-fine').textContent = fineprint(day);
    section.classList.toggle('is-sunday', parts.sunday);
    const total = overdue.length + pending.length + done.length;
    section.classList.toggle('is-complete', total > 0 && overdue.length + pending.length === 0);
    $('#day-tally').replaceChildren(el('b', { text: `${done.length}/${total}` }), total === 1 ? 'hecha' : 'hechas');
    $('#day-tally').setAttribute('aria-label', `${done.length} de ${total} hechas`);
    $('#day-today').hidden = isToday;
    $('#day-title').setAttribute('aria-label', isToday ? `Hoy, ${parts.weekday} ${parts.num} de ${parts.month}` : `${parts.weekday} ${parts.num} de ${parts.month} de ${parts.year}`);

    const input = $('[data-add="day"] input');
    input.placeholder = isToday ? 'Añadir tarea para hoy' : day === addDays(state.today, 1) ? 'Añadir tarea para mañana' : `Añadir tarea para el ${parts.num} de ${parts.month}`;

    $('#day-overdue').hidden = overdue.length === 0;
    const pendingTitle = $('#day-pending-title');
    pendingTitle.hidden = overdue.length === 0 || pending.length === 0;
    pendingTitle.textContent = isToday ? 'Para hoy' : 'Para este día';
    fillList($('[data-list="overdue"]'), overdue, { late: true });
    fillList($('[data-list="day"]'), pending, { draggable: true });
    $('#day-done').hidden = done.length === 0;
    fillList($('[data-list="day-done"]'), done);

    const empty = $('#day-empty');
    empty.hidden = pending.length + overdue.length > 0;
    if (!empty.hidden) {
        empty.replaceChildren(
            el('strong', { text: done.length ? 'Día terminado.' : isToday ? 'Nada para hoy.' : 'Nada para este día.' }),
            done.length ? 'Lo has tachado todo. Lo que añadas, o lo que añada tu agente, aparecerá aquí.' : 'Escribe arriba para añadir una tarea, o deja que tu agente organice el día con su clave de API.'
        );
    }
}

// Desplegable de día en Próximas: mañana, pasado y las dos semanas siguientes, más «Otra fecha…».
let daySelectFor = '';
function fillDaySelect() {
    if (daySelectFor === state.today) return;
    daySelectFor = state.today;
    const select = $('#up-day');
    const previous = select.value;
    const options = [];
    for (let offset = 1; offset <= 14; offset += 1) {
        const iso = addDays(state.today, offset);
        const parts = dayParts(iso);
        const label = offset === 1 ? `Mañana · ${parts.weekday.slice(0, 3)} ${parts.num}`
            : offset === 2 ? `Pasado mañana · ${parts.weekday.slice(0, 3)} ${parts.num}`
            : `${capitalize(parts.weekday)} ${parts.num}${offset > 7 ? ` de ${parts.month}` : ''}`;
        options.push(el('option', { value: iso, text: label }));
    }
    options.push(el('option', { value: 'other', text: 'Otra fecha…' }));
    select.replaceChildren(...options);
    select.value = [...select.options].some(option => option.value === previous) ? previous : addDays(state.today, 1);
    $('#up-date').min = addDays(state.today, 1);
    syncDayDate();
}

function syncDayDate() {
    const other = $('#up-day').value === 'other';
    const date = $('#up-date');
    date.hidden = !other;
    if (other && !date.value) date.value = addDays(state.today, 15);
}

function upcomingDue() {
    const value = $('#up-day').value;
    if (value !== 'other') return value || addDays(state.today, 1);
    return $('#up-date').value || addDays(state.today, 1);
}

function renderUpcoming() {
    fillDaySelect();
    const groups = new Map();
    for (const task of allTasks()) {
        if (!task.due || task.due <= state.today) continue;
        if (!groups.has(task.due)) groups.set(task.due, []);
        groups.get(task.due).push(task);
    }
    const days = [...groups.keys()].sort();
    const pendingCount = allTasks().filter(task => !task.done && task.due > state.today).length;
    $('#up-tally').textContent = pendingCount ? `${pendingCount} pendientes` : '';
    $('#up-groups').replaceChildren(...days.map(day => {
        const parts = dayParts(day);
        const tasks = groups.get(day).sort((a, b) => Number(a.done) - Number(b.done) || byPosition(a, b));
        const list = el('ul', { class: 'tasks' });
        fillList(list, tasks);
        const label = day === addDays(state.today, 1) ? `mañana · ${parts.weekday}` : parts.weekday;
        return el('section', { class: `day-group${parts.sunday ? ' is-sunday' : ''}`, 'aria-label': `${parts.weekday} ${parts.num} de ${parts.month}` },
            el('h2', { class: 'day-head' },
                el('a', { href: `#hoy/${day}` },
                    el('span', { class: 'numeral', text: parts.num }),
                    el('span', { class: 'day-head-meta' }, el('span', { class: 'month', text: parts.month }), el('span', { class: 'weekday', text: label }))
                )
            ),
            list
        );
    }));
    const empty = $('#up-empty');
    empty.hidden = days.length > 0;
    if (!empty.hidden) empty.replaceChildren(el('strong', { text: 'Nada programado.' }), 'Las tareas con fecha a partir de mañana aparecen aquí, agrupadas por día.');
}

function renderNodate() {
    const tasks = allTasks().filter(task => !task.due);
    const pending = tasks.filter(task => !task.done).sort(byPosition);
    const done = tasks.filter(task => task.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
    $('#nd-tally').textContent = pending.length ? `${pending.length} pendientes` : '';
    fillList($('[data-list="nodate"]'), pending, { draggable: true });
    $('#nd-done').hidden = done.length === 0;
    fillList($('[data-list="nodate-done"]'), done);
    const empty = $('#nd-empty');
    empty.hidden = pending.length > 0;
    if (!empty.hidden) empty.replaceChildren(el('strong', { text: 'Todo tiene fecha.' }), 'Aquí van las cosas que harás algún día, sin prisa.');
}

function noteItem(note, full = false) {
    const agent = agentName(note.source);
    return el('li', { class: 'note', dataset: { id: note.id, fila: `n${full ? 'f' : ''}${note.id}` } },
        el('button', { type: 'button', onclick: () => openNote(note.id), dataset: { focus: `n-${note.id}` } },
            el('span', { class: 'note-text', text: note.text }),
            el('span', { class: 'note-meta' },
                note.pinned ? el('span', { class: 'pin', text: 'Fijada' }) : null,
                el('span', { text: ago(note.updated) }),
                agent ? el('span', { class: 'agent' }, el('span', { text: agent })) : null
            )
        )
    );
}

function sortedNotes() {
    return [...state.notes.values()].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated - a.updated);
}

function renderNotes() {
    const notes = sortedNotes();
    const side = notes.slice(0, 12);
    $('[data-notes="side"]').replaceChildren(...side.map(note => noteItem(note)));
    $('#notes-more').hidden = notes.length <= side.length;
    if (state.view === 'notas') {
        const q = state.noteQuery.trim().toLowerCase();
        const shown = q ? notes.filter(note => note.text.toLowerCase().includes(q)) : notes;
        $('[data-notes="full"]').replaceChildren(...shown.map(note => noteItem(note, true)));
        const empty = $('#notes-empty');
        empty.hidden = shown.length > 0;
        if (!empty.hidden) {
            empty.replaceChildren(
                el('strong', { text: q ? 'Ninguna nota lo menciona.' : 'Sin notas todavía.' }),
                q ? 'Prueba con otra palabra.' : 'Apunta arriba lo que no quieras olvidar. Intro guarda.'
            );
        }
    }
}

function renderKeys() {
    const list = $('#keys');
    list.replaceChildren(...state.keys.map(key => el('li', { class: 'key' },
        el('div', {},
            el('div', { class: 'key-name', text: key.label }),
            el('div', { class: 'key-info', text: `laf_…${key.hint} · creada ${ago(key.created)} · ${key.lastUsed ? `usada ${ago(key.lastUsed)}` : 'sin usar'}` })
        ),
        el('button', { type: 'button', class: 'btn danger-quiet small', text: 'Revocar', onclick: () => revokeKey(key) })
    )));
    if (!state.keys.length) list.replaceChildren(el('li', { class: 'empty', text: 'Todavía no hay claves. Crea una por cada agente: así sabrás quién ha escrito cada cosa.' }));
}

function renderCounts() {
    const c = counts();
    for (const node of $$('[data-count]')) {
        const value = c[node.dataset.count];
        ponerCifra(node, value ? String(value) : '');
        node.classList.toggle('late', node.dataset.count === 'today' && c.late > 0);
    }
    document.title = c.today ? `(${c.today}) LibretAF` : 'LibretAF';
}

function render() {
    // Devuelve el foco al mismo control tras repintar (el checkbox que se acaba de tocar, por ejemplo).
    const focusKey = document.activeElement?.dataset?.focus;
    renderCounts();
    repintarFilas($('#app'), () => {
        if (state.view === 'hoy') renderDay();
        if (state.view === 'proximas') renderUpcoming();
        if (state.view === 'sin-fecha') renderNodate();
        renderNotes();
    });
    if (focusKey) $(`[data-focus="${focusKey}"]`)?.focus({ preventScroll: true });
}

// ---------- vistas ----------

const VIEWS = { hoy: '#v-day', proximas: '#v-upcoming', 'sin-fecha': '#v-nodate', notas: '#v-notes', ajustes: '#v-settings' };
const TITLES = { hoy: '#day-title', proximas: '#up-title', 'sin-fecha': '#nd-title', notas: '#notes-title', ajustes: '#set-title' };

function readHash() {
    const [view, arg] = location.hash.slice(1).split('/');
    return { view: VIEWS[view] ? view : 'hoy', day: /^\d{4}-\d{2}-\d{2}$/.test(arg || '') ? arg : '' };
}

function applyRoute({ focus = true } = {}) {
    const { view, day } = readHash();
    const previous = { view: state.view, day: state.day || state.today };
    state.view = view;
    state.day = day && day !== state.today ? day : '';
    const nextDay = state.day || state.today;

    const switchView = () => {
        const order = Object.keys(VIEWS), forward = order.indexOf(view) >= order.indexOf(previous.view);
        for (const [name, selector] of Object.entries(VIEWS)) {
            const node = $(selector);
            node.hidden = name !== view;
            node.classList.remove('pasa-adelante', 'pasa-atras');
            if (previous.view && previous.view !== view && name === view) node.classList.add(forward ? 'pasa-adelante' : 'pasa-atras');
        }
        $('#app').dataset.view = view;
        for (const link of $$('[data-nav]')) {
            if (link.dataset.nav === view) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        }
        if (view === 'ajustes') loadKeys();
        render();
    };

    // Cambiar de día dentro de la hoja: la de antes se arranca (o vuelve, si se va hacia atrás).
    const dayChange = previous.view === 'hoy' && view === 'hoy' && previous.day !== nextDay;
    if (dayChange && document.startViewTransition && !reduceMotion.matches) {
        const forward = nextDay > previous.day;
        const root = document.documentElement;
        root.classList.add(forward ? 'tear-forward' : 'tear-back');
        const transition = document.startViewTransition(switchView);
        transition.finished.finally(() => {
            root.classList.remove('tear-forward', 'tear-back');
        });
    } else {
        switchView();
        if (focus && previous.view !== view) $(TITLES[view])?.focus({ preventScroll: true });
        if (previous.view !== view) window.scrollTo(0, 0);
    }
}

function goDay(offset) {
    const base = state.day || state.today;
    const next = offset === 0 ? state.today : addDays(base, offset);
    location.hash = next === state.today ? '#hoy' : `#hoy/${next}`;
}

// ---------- acciones ----------

function upsertTask(task) { state.tasks.set(task.id, task); }

async function addTask(form) {
    const input = form.querySelector('input');
    let title = input.value.trim();
    if (!title) return;
    // «!» al final marca la prioridad.
    let priority = false;
    if (/\s!$/.test(title) || title === '!') { priority = true; title = title.replace(/\s*!$/, '').trim(); }
    if (!title) return;
    const where = form.dataset.add;
    const due = where === 'day' ? (state.day || state.today) : where === 'upcoming' ? upcomingDue() : null;
    input.value = '';
    try {
        const { task } = await api('/tasks', { method: 'POST', body: { title, due, priority } });
        upsertTask(task);
        render();
        if (where === 'upcoming') toast(task.due === state.today ? `Añadida a hoy: «${task.title}»` : `Añadida para ${dueLabel(task.due).toLowerCase()}: «${task.title}»`);
    } catch (error) {
        input.value = title;
        toast(error.message);
    }
}

async function toggleTask(id, done) {
    const task = state.tasks.get(id);
    if (!task) return;
    ticked = { id, at: performance.now() };
    const body = { done };
    // Una atrasada que se completa hoy pasa a hoy: así aparece en las hechas del día.
    if (done && task.due && task.due < state.today && state.view === 'hoy' && !state.day) body.due = state.today;
    upsertTask({ ...task, done, doneAt: done ? Date.now() : null, due: body.due || task.due });
    render();
    try {
        const { task: saved } = await api(`/tasks/${id}`, { method: 'PATCH', body });
        upsertTask(saved);
        render();
    } catch (error) {
        upsertTask(task);
        render();
        toast(error.message);
    }
}

async function addNote(form) {
    const area = form.querySelector('textarea');
    const text = area.value.trim();
    if (!text) return;
    area.value = '';
    try {
        const { note } = await api('/notes', { method: 'POST', body: { text } });
        state.notes.set(note.id, note);
        render();
    } catch (error) {
        area.value = text;
        toast(error.message);
    }
}

// ---------- editar tarea ----------

let editing = null;
let editingDue = null;

function setDueChips(due) {
    editingDue = due;
    const today = state.today;
    const tomorrow = addDays(today, 1);
    for (const chip of $$('#task-dlg .chip')) {
        const value = chip.dataset.due;
        const on = (value === 'today' && due === today) || (value === 'tomorrow' && due === tomorrow) || (value === 'none' && !due);
        chip.setAttribute('aria-pressed', String(on));
    }
    $('#t-due').value = due || '';
}

function openTask(id) {
    const task = state.tasks.get(id);
    if (!task) return;
    editing = id;
    $('#t-title').value = task.title;
    $('#t-detail').value = task.detail;
    $('#t-priority').checked = Boolean(task.priority);
    setDueChips(task.due);
    const agent = agentName(task.source);
    $('#task-source').textContent = `${agent ? `La añadió ${agent}` : 'La añadiste tú'} ${ago(task.created)}${task.done && task.doneAt ? ` · hecha ${ago(task.doneAt)}` : ''}.`;
    $('#task-dlg').showModal();
}

async function saveTask() {
    const task = state.tasks.get(editing);
    if (!task) return;
    const title = $('#t-title').value.trim();
    if (!title) return;
    const body = { title, detail: $('#t-detail').value, due: editingDue, priority: $('#t-priority').checked };
    try {
        const { task: saved } = await api(`/tasks/${task.id}`, { method: 'PATCH', body });
        upsertTask(saved);
        render();
    } catch (error) {
        toast(error.message);
    }
}

async function deleteTask() {
    const task = state.tasks.get(editing);
    $('#task-dlg').close();
    if (!task) return;
    await salir($(`.task[data-id="${task.id}"]`));
    state.tasks.delete(task.id);
    render();
    try {
        await api(`/tasks/${task.id}`, { method: 'DELETE' });
        toast(`Tarea borrada: «${task.title}»`);
    } catch (error) {
        upsertTask(task);
        render();
        toast(error.message);
    }
}

// ---------- editar nota ----------

let editingNote = null;

function openNote(id) {
    const note = state.notes.get(id);
    if (!note) return;
    editingNote = id;
    $('#n-text').value = note.text;
    $('#n-pinned').checked = note.pinned;
    const agent = agentName(note.source);
    $('#note-source').textContent = `${agent ? `La apuntó ${agent}` : 'La apuntaste tú'} ${ago(note.created)}${note.updated - note.created > 60000 ? ` · editada ${ago(note.updated)}` : ''}.`;
    $('#note-dlg').showModal();
}

async function saveNote() {
    const note = state.notes.get(editingNote);
    const text = $('#n-text').value.trim();
    if (!note || !text) return;
    try {
        const { note: saved } = await api(`/notes/${note.id}`, { method: 'PATCH', body: { text, pinned: $('#n-pinned').checked } });
        state.notes.set(saved.id, saved);
        render();
    } catch (error) {
        toast(error.message);
    }
}

async function deleteNote() {
    const note = state.notes.get(editingNote);
    $('#note-dlg').close();
    if (!note) return;
    await Promise.all($$(`.note[data-id="${note.id}"]`).map(salir));
    state.notes.delete(note.id);
    render();
    try {
        await api(`/notes/${note.id}`, { method: 'DELETE' });
        toast('Nota borrada');
    } catch (error) {
        state.notes.set(note.id, note);
        render();
        toast(error.message);
    }
}

// ---------- reordenar ----------

let dragId = null;

function wireDrag(item) {
    item.addEventListener('dragstart', event => {
        dragId = Number(item.dataset.id);
        item.classList.add('dragging');
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', item.dataset.id);
    });
    item.addEventListener('dragend', () => {
        item.classList.remove('dragging');
        $$('.drop-before, .drop-after').forEach(node => node.classList.remove('drop-before', 'drop-after'));
        dragId = null;
    });
    item.addEventListener('dragover', event => {
        if (dragId === null || Number(item.dataset.id) === dragId || item.parentElement !== $(`[data-id="${dragId}"]`)?.parentElement) return;
        event.preventDefault();
        const box = item.getBoundingClientRect();
        const after = event.clientY > box.top + box.height / 2;
        item.classList.toggle('drop-after', after);
        item.classList.toggle('drop-before', !after);
    });
    item.addEventListener('dragleave', () => item.classList.remove('drop-before', 'drop-after'));
    item.addEventListener('drop', event => {
        event.preventDefault();
        const after = item.classList.contains('drop-after');
        item.classList.remove('drop-before', 'drop-after');
        const list = item.parentElement;
        const ids = $$(':scope > .task', list).map(node => Number(node.dataset.id)).filter(id => id !== dragId);
        const index = ids.indexOf(Number(item.dataset.id)) + (after ? 1 : 0);
        ids.splice(index, 0, dragId);
        reorder(ids);
    });
}

async function reorder(ids) {
    // Se recolocan en memoria con las posiciones que ya ocupaban, igual que hará el servidor.
    const slots = ids.map(id => state.tasks.get(id).position).sort((a, b) => a - b);
    const before = ids.map(id => ({ ...state.tasks.get(id) }));
    ids.forEach((id, index) => upsertTask({ ...state.tasks.get(id), position: slots[index] }));
    render();
    try {
        const { tasks } = await api('/tasks/reorder', { method: 'POST', body: { ids } });
        tasks.forEach(upsertTask);
        render();
    } catch (error) {
        before.forEach(upsertTask);
        render();
        toast(error.message);
    }
}

// Alt + flecha mueve la tarea con teclado.
document.addEventListener('keydown', event => {
    if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    const item = event.target.closest?.('.task[draggable]');
    if (!item) return;
    event.preventDefault();
    const ids = $$(':scope > .task', item.parentElement).map(node => Number(node.dataset.id));
    const id = Number(item.dataset.id);
    const from = ids.indexOf(id);
    const to = from + (event.key === 'ArrowUp' ? -1 : 1);
    if (to < 0 || to >= ids.length) return;
    ids.splice(from, 1);
    ids.splice(to, 0, id);
    reorder(ids);
});

// ---------- claves ----------

async function loadKeys() {
    try {
        const { keys } = await api('/keys');
        state.keys = keys;
        renderKeys();
    } catch (error) {
        toast(error.message);
    }
}

async function createKey(form) {
    const input = form.querySelector('input');
    const label = input.value.trim();
    $('#key-error').textContent = '';
    if (!label) { $('#key-error').textContent = 'Ponle un nombre a la clave.'; input.focus(); return; }
    const button = form.querySelector('button');
    button.disabled = true;
    try {
        const { key, info } = await api('/keys', { method: 'POST', body: { label } });
        state.keys.unshift(info);
        renderKeys();
        input.value = '';
        $('#key-value').textContent = key;
        $('#key-copy span').textContent = 'Copiar';
        $('#key-dlg').showModal();
    } catch (error) {
        $('#key-error').textContent = error.message;
    } finally {
        button.disabled = false;
    }
}

async function revokeKey(key) {
    const ok = await confirmAction({
        title: `¿Revocar «${key.label}»?`,
        text: 'El agente que la use dejará de poder entrar al momento. No se puede deshacer.',
        action: 'Revocar'
    });
    if (!ok) return;
    try {
        await api(`/keys/${key.id}`, { method: 'DELETE' });
        state.keys = state.keys.filter(item => item.id !== key.id);
        renderKeys();
        toast(`Clave «${key.label}» revocada`);
    } catch (error) {
        toast(error.message);
    }
}

// ---------- confirmar ----------

function confirmAction({ title, text, action, password = false }) {
    const dialog = $('#confirm-dlg');
    $('#confirm-title').textContent = title;
    $('#confirm-text').textContent = text;
    $('#confirm-ok').textContent = action;
    $('#confirm-pass-field').hidden = !password;
    $('#confirm-pass').value = '';
    dialog.returnValue = '';
    dialog.showModal();
    if (password) $('#confirm-pass').focus();
    return new Promise(resolve => {
        dialog.addEventListener('close', () => {
            const ok = dialog.returnValue === 'ok';
            dialog.returnValue = '';
            resolve(ok ? (password ? $('#confirm-pass').value : true) : false);
        }, { once: true });
    });
}

// ---------- aviso ----------

let toastTimer;
function toast(message) {
    const node = $('#toast');
    node.textContent = message;
    node.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        node.classList.remove('show');
        setTimeout(() => { if (!node.classList.contains('show')) node.textContent = ''; }, 300);
    }, 3800);
}

function svgUse(id) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `#${id}`);
    svg.append(use);
    return svg;
}

// ---------- tiempo real ----------

let socket = null;
let retry = 0;
let pingTimer = null;
let reconnectTimer = null;

function connect() {
    clearTimeout(reconnectTimer);
    const url = new URL(`${API}/live`, location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(url);
    socket = ws;
    ws.addEventListener('open', () => {
        const wasDown = retry > 0;
        retry = 0;
        $('#conn').hidden = true;
        clearInterval(pingTimer);
        pingTimer = setInterval(() => { if (ws.readyState === 1) ws.send('ping'); }, 30000);
        // Tras un corte se recarga todo: algún cambio pudo pasar mientras.
        if (wasDown) loadAll().catch(() => {});
    });
    ws.addEventListener('message', event => {
        if (event.data === 'pong') return;
        try { onEvent(JSON.parse(event.data)); } catch { /* mensaje raro: se ignora */ }
    });
    ws.addEventListener('close', event => {
        clearInterval(pingTimer);
        if (socket !== ws) return;
        socket = null;
        if (event.code === 4001 || !state.user) { if (state.user) showGate(); return; }
        retry += 1;
        if (retry > 1) $('#conn').hidden = false;
        reconnectTimer = setTimeout(connect, Math.min(30000, 1000 * 2 ** Math.min(retry, 5)));
    });
}

function onEvent(event) {
    const agent = agentName(event.by);
    let freshSelector = null;
    if (event.type === 'task') {
        const known = state.tasks.has(event.task.id);
        upsertTask(event.task);
        if (agent) {
            freshSelector = `.task[data-id="${event.task.id}"]`;
            toast(known ? `${agent} ha cambiado «${event.task.title}»` : `${agent} ha añadido «${event.task.title}»${event.task.due ? ` para ${dueLabel(event.task.due).toLowerCase()}` : ''}`);
        }
    } else if (event.type === 'reorder') {
        event.tasks.forEach(upsertTask);
    } else if (event.type === 'task-removed') {
        const task = state.tasks.get(event.id);
        state.tasks.delete(event.id);
        if (agent && task) toast(`${agent} ha borrado «${task.title}»`);
    } else if (event.type === 'note') {
        const known = state.notes.has(event.note.id);
        state.notes.set(event.note.id, event.note);
        if (agent) {
            freshSelector = `.note[data-id="${event.note.id}"]`;
            toast(known ? `${agent} ha editado una nota` : `${agent} ha apuntado una nota`);
        }
    } else if (event.type === 'note-removed') {
        state.notes.delete(event.id);
    }
    render();
    if (freshSelector) {
        for (const node of $$(freshSelector)) {
            node.classList.add('fresh');
            setTimeout(() => node.classList.remove('fresh'), 2400);
        }
    }
}

// ---------- arranque ----------

async function loadAll() {
    const [me, tasks, notes] = await Promise.all([api('/me'), api('/tasks?view=all'), api('/notes')]);
    state.user = me.user;
    state.today = localToday(me.user.tz);
    state.tasks = new Map(tasks.tasks.map(task => [task.id, task]));
    state.notes = new Map(notes.notes.map(note => [note.id, note]));
    $('#who').textContent = me.user.name || me.user.username;
    $('#acc-name').value = me.user.name || '';
    $('#acc-email').textContent = `Entras con ${me.user.username}.`;
    $('#confirm-user').value = me.user.username;
    for (const node of $$('[data-tz]')) node.textContent = me.user.tz;
    render();
}

async function boot() {
    const origin = `${location.origin}${API}`;
    for (const node of $$('[data-origin]')) node.textContent = origin;
    fillGateDate();
    try {
        await loadAll();
    } catch (error) {
        if (error.status === 401 || !state.user) { showGate(); return; }
    }
    // Si la zona horaria del navegador cambió (viaje), se actualiza para que «hoy» sea el de aquí.
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && state.user.tz !== tz) {
        api('/me', { method: 'PATCH', body: { tz } }).then(({ user }) => {
            state.user = user;
            state.today = localToday(user.tz);
            for (const node of $$('[data-tz]')) node.textContent = user.tz;
            render();
        }).catch(() => {});
    }
    showApp();
}

function showApp() {
    $('#gate').hidden = true;
    $('#app').hidden = false;
    applyRoute({ focus: false });
    connect();
}

function showGate() {
    state.user = null;
    if (socket) { const ws = socket; socket = null; ws.close(); }
    $('#app').hidden = true;
    $('#gate').hidden = false;
    $('#g-email').focus();
}

function fillGateDate() {
    const today = localToday(Intl.DateTimeFormat().resolvedOptions().timeZone);
    const parts = dayParts(today);
    $('[data-today-num]').textContent = parts.num;
    $('[data-today-month]').textContent = parts.month;
    $('[data-today-week]').textContent = parts.weekday;
    $('.gate-date').classList.toggle('is-sunday', parts.sunday);
}

// El día cambia a medianoche aunque la pestaña siga abierta.
setInterval(() => {
    if (!state.user) return;
    const today = localToday(state.user.tz);
    if (today !== state.today) { state.today = today; render(); }
}, 60000);

// ---------- eventos ----------

let gateMode = 'login';
for (const button of $$('.seg-btn')) {
    button.addEventListener('click', () => {
        gateMode = button.dataset.mode;
        for (const other of $$('.seg-btn')) other.setAttribute('aria-pressed', String(other === button));
        for (const node of $$('[data-only="signup"]')) node.hidden = gateMode !== 'signup';
        $('#g-pass').autocomplete = gateMode === 'signup' ? 'new-password' : 'current-password';
        $('#gate-submit').textContent = gateMode === 'signup' ? 'Crear cuenta' : 'Entrar';
        $('#gate-error').textContent = '';
    });
}

$('#g-show').addEventListener('click', () => {
    const input = $('#g-pass');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    $('#g-show').setAttribute('aria-pressed', String(show));
    $('#g-show').setAttribute('aria-label', show ? 'Ocultar la contraseña' : 'Mostrar la contraseña');
});

$('#gate-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const error = $('#gate-error');
    error.textContent = '';
    const username = $('#g-email').value.trim();
    const password = $('#g-pass').value;
    if (!$('#g-email').checkValidity()) { error.textContent = 'Escribe un correo válido.'; $('#g-email').focus(); agitar($('#g-email')); return; }
    if (password.length < 8) { error.textContent = 'La contraseña tiene al menos 8 caracteres.'; $('#g-pass').focus(); agitar($('#g-pass')); return; }
    const button = $('#gate-submit');
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const body = { username, password, tz };
        if (gateMode === 'signup') body.name = $('#g-name').value.trim();
        await api(gateMode === 'signup' ? '/signup' : '/login', { method: 'POST', body });
        form.reset();
        await loadAll();
        showApp();
        if (gateMode === 'signup') toast('Cuenta creada. Empieza por la primera tarea de hoy.');
    } catch (err) {
        error.textContent = err.message;
    } finally {
        button.disabled = false;
        button.removeAttribute('aria-busy');
    }
});

for (const form of $$('form.add')) {
    form.addEventListener('submit', event => { event.preventDefault(); addTask(form); });
}
for (const form of $$('form.quick')) {
    form.addEventListener('submit', event => { event.preventDefault(); addNote(form); });
    form.querySelector('textarea').addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); addNote(form); }
    });
}

$('#day-prev').addEventListener('click', () => goDay(-1));
$('#day-next').addEventListener('click', () => goDay(1));
$('#day-today').addEventListener('click', () => goDay(0));
window.addEventListener('hashchange', () => applyRoute());

document.addEventListener('keydown', event => {
    if (!state.user || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest('input, textarea, dialog, [contenteditable]')) return;
    if (state.view === 'hoy' && event.key === 'ArrowLeft' && !event.target.closest('.task')) goDay(-1);
    if (state.view === 'hoy' && event.key === 'ArrowRight' && !event.target.closest('.task')) goDay(1);
    if (event.key === 'n') { event.preventDefault(); focusAdd(); }
});

function focusAdd() {
    if (state.view === 'notas') { $('#quick-full').focus(); return; }
    if (state.view === 'ajustes') { location.hash = '#hoy'; }
    const target = { hoy: 'day', proximas: 'upcoming', 'sin-fecha': 'nodate' }[state.view] || 'day';
    requestAnimationFrame(() => $(`[data-add="${target}"] input`).focus());
}

$('#up-day').addEventListener('change', () => {
    syncDayDate();
    if ($('#up-day').value === 'other') {
        const date = $('#up-date');
        date.focus();
        try { date.showPicker(); } catch { /* sin showPicker: se elige escribiendo */ }
    } else {
        $('[data-add="upcoming"] input[name="title"]').focus();
    }
});
$('#up-date').addEventListener('change', () => $('[data-add="upcoming"] input[name="title"]').focus());

$('#notes-q').addEventListener('input', event => { state.noteQuery = event.target.value; renderNotes(); });

// Diálogo de tarea
for (const chip of $$('#task-dlg .chip')) {
    chip.addEventListener('click', () => {
        const value = chip.dataset.due;
        setDueChips(value === 'today' ? state.today : value === 'tomorrow' ? addDays(state.today, 1) : null);
    });
}
$('#t-due').addEventListener('change', event => setDueChips(event.target.value || null));
$('#t-delete').addEventListener('click', deleteTask);
$('#task-dlg').addEventListener('close', () => {
    const dialog = $('#task-dlg');
    if (dialog.returnValue === 'save') saveTask();
    dialog.returnValue = '';
});

// Diálogo de nota
$('#n-delete').addEventListener('click', deleteNote);
$('#note-dlg').addEventListener('close', () => {
    const dialog = $('#note-dlg');
    if (dialog.returnValue === 'save') saveNote();
    dialog.returnValue = '';
});

// Claves
$('#key-form').addEventListener('submit', event => { event.preventDefault(); createKey(event.currentTarget); });
$('#key-copy').addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText($('#key-value').textContent);
        cambiarTexto($('#key-copy span'), 'Copiada', 1500);
    } catch {
        toast('No se ha podido copiar: selecciónala y cópiala a mano.');
    }
});
for (const button of $$('[data-copy]')) {
    button.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText($(`#${button.dataset.copy}`).textContent);
            copiado(button);
            toast('Ejemplo copiado');
        } catch {
            toast('No se ha podido copiar');
        }
    });
}

// Tema
const schemeMeta = $('meta[name="color-scheme"]');
const systemDark = matchMedia('(prefers-color-scheme: dark)');
function syncSchemeRadios() {
    const value = schemeMeta.content;
    for (const radio of $$('input[name="scheme"]')) radio.checked = radio.value === value;
    $('#scheme-now').textContent = `(ahora ${systemDark.matches ? 'oscuro' : 'claro'})`;
}
for (const radio of $$('input[name="scheme"]')) {
    radio.addEventListener('change', () => {
        schemeMeta.content = radio.value;
        try {
            if (radio.value === 'light dark') localStorage.removeItem('libretaf-scheme');
            else localStorage.setItem('libretaf-scheme', radio.value);
        } catch { /* sin almacenamiento: vale para esta visita */ }
    });
}
systemDark.addEventListener('change', syncSchemeRadios);
window.addEventListener('storage', event => {
    if (event.key !== 'libretaf-scheme') return;
    schemeMeta.content = event.newValue || 'light dark';
    syncSchemeRadios();
});
syncSchemeRadios();

// Cuenta
$('#name-form').addEventListener('submit', async event => {
    event.preventDefault();
    try {
        const { user } = await api('/me', { method: 'PATCH', body: { name: $('#acc-name').value } });
        state.user = user;
        $('#who').textContent = user.name || user.username;
        toast('Nombre guardado');
    } catch (error) {
        toast(error.message);
    }
});
$('#logout').addEventListener('click', async () => {
    try { await api('/logout', { method: 'POST' }); } catch { /* se sale igual */ }
    showGate();
});
$('#delete-account').addEventListener('click', async () => {
    const password = await confirmAction({
        title: '¿Borrar la cuenta?',
        text: 'Se borran todas tus tareas, notas y claves de API. No se puede deshacer.',
        action: 'Borrar la cuenta',
        password: true
    });
    if (!password) return;
    try {
        await api('/account', { method: 'DELETE', body: { password } });
        showGate();
        toast('Cuenta borrada');
    } catch (error) {
        toast(error.message);
    }
});

// Clic fuera para cerrar en navegadores sin closedby.
if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (event, dialog) => {
        const box = dialog.getBoundingClientRect();
        return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
    };
    for (const dialog of $$('dialog[closedby="any"]')) {
        let pressedOutside = false;
        dialog.addEventListener('pointerdown', event => { pressedOutside = outside(event, dialog); });
        dialog.addEventListener('pointerup', event => { if (pressedOutside && outside(event, dialog)) dialog.close(); });
    }
}

mirar($('#app'));
boot();
