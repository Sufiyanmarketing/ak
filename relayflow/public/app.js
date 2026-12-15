/* Relayflow editor — vanilla JS, no dependencies.
 * All DOM is built with createElement/textContent; never innerHTML with data. */
(function () {
  'use strict';

  // ---------- tiny DOM helpers ----------
  function h(tag, attrs) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const k of Object.keys(attrs)) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'value') el.value = v;
        else if (k === 'checked' || k === 'disabled' || k === 'hidden') el[k] = !!v;
        else el.setAttribute(k, v === true ? '' : String(v));
      }
    }
    for (let i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach((x) => append(el, x)); return; }
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  const $ = (id) => document.getElementById(id);

  const SVGNS = 'http://www.w3.org/2000/svg';
  // Icons: lists of [tag, attrs] on a 24x24 stroke grid (static, trusted).
  const ICONS = {
    webhook: [['path', { d: 'M13 2 4.5 13.5H11L10 22l8.5-11.5H12z' }]],
    schedule: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'M12 7v5l3.5 2' }]],
    manual: [['path', { d: 'M7 4.5v15L19 12z' }]],
    filter: [['path', { d: 'M3.5 5h17l-6.5 8v6l-4 1.5V13z' }]],
    http: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'M3 12h18M12 3c3.2 3.4 3.2 14.6 0 18M12 3c-3.2 3.4-3.2 14.6 0 18' }]],
    formatter: [['path', { d: 'M5 7V5h14v2M12 5v14M9 19h6' }]],
    set: [['path', { d: 'M9 6h11M9 12h11M9 18h11' }], ['circle', { cx: 4.5, cy: 6, r: 1 }], ['circle', { cx: 4.5, cy: 12, r: 1 }], ['circle', { cx: 4.5, cy: 18, r: 1 }]],
    delay: [['path', { d: 'M6 3h12M6 21h12M7 3c0 6 10 5 10 9s-10 3-10 9M17 3c0 6-10 5-10 9s10 3 10 9' }]],
    storage: [['ellipse', { cx: 12, cy: 6, rx: 7.5, ry: 3 }], ['path', { d: 'M4.5 6v12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3' }]],
    choose: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'M12 8v8M8 12h8' }]],
    step: [['rect', { x: 4, y: 4, width: 16, height: 16, rx: 3 }]],
    up: [['path', { d: 'M6 15l6-6 6 6' }]],
    down: [['path', { d: 'M6 9l6 6 6-6' }]],
    trash: [['path', { d: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3' }]],
    close: [['path', { d: 'M6 6l12 12M18 6 6 18' }]],
    plus: [['path', { d: 'M12 5v14M5 12h14' }]],
    braces: [['path', { d: 'M8 4c-2 0-3 1-3 3v2c0 1.5-1 3-2 3 1 0 2 1.5 2 3v2c0 2 1 3 3 3M16 4c2 0 3 1 3 3v2c0 1.5 1 3 2 3-1 0-2 1.5-2 3v2c0 2-1 3-3 3' }]],
    copy: [['rect', { x: 8, y: 8, width: 12, height: 12, rx: 2 }], ['path', { d: 'M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3' }]],
    refresh: [['path', { d: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7' }]],
    app: [['rect', { x: 4, y: 4, width: 7, height: 7, rx: 2 }], ['rect', { x: 13, y: 4, width: 7, height: 7, rx: 2 }], ['rect', { x: 4, y: 13, width: 7, height: 7, rx: 2 }], ['rect', { x: 13, y: 13, width: 7, height: 7, rx: 2 }]],
  };
  function icon(name, size) {
    const s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('width', size || 18);
    s.setAttribute('height', size || 18);
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '1.8');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    for (const [tag, attrs] of ICONS[name] || ICONS.step) {
      const e = document.createElementNS(SVGNS, tag);
      for (const k of Object.keys(attrs)) e.setAttribute(k, attrs[k]);
      s.appendChild(e);
    }
    return s;
  }
  function logoMark(size) {
    // Relayflow mark: two nodes joined by a relay curve.
    const s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', '0 0 32 32');
    s.setAttribute('width', size);
    s.setAttribute('height', size);
    s.setAttribute('aria-hidden', 'true');
    const parts = [
      ['rect', { width: 32, height: 32, rx: 9, class: 'logo-bg' }],
      ['path', { d: 'M10 13.5v3a5.5 5.5 0 0 0 5.5 5.5h3', fill: 'none', stroke: '#fff', 'stroke-width': 2.4, 'stroke-linecap': 'round' }],
      ['circle', { cx: 10, cy: 10, r: 3.5, fill: '#fff' }],
      ['circle', { cx: 22, cy: 22, r: 3.5, class: 'logo-accent' }],
    ];
    for (const [tag, attrs] of parts) {
      const e = document.createElementNS(SVGNS, tag);
      for (const k of Object.keys(attrs)) e.setAttribute(k, attrs[k]);
      s.appendChild(e);
    }
    return s;
  }

  // ---------- state ----------
  const state = {
    meta: { triggers: [], steps: [] },
    workflows: [],
    cur: null,            // workflow being edited (local copy)
    selected: null,       // 'trigger' | stepId | null
    tab: 'editor',
    saveState: 'saved',
    editVersion: 0,
    savedVersion: 0,
    saveTimer: null,
    saveChain: Promise.resolve(),
    stepOutputs: {},      // stepId -> output from most recent run that produced it
    stepStatus: {},       // stepId -> status in most recent run that reached it
    lastRunStatus: null,
    testResults: {},      // stepId -> { run, step } for inline display
    testing: null,
    runs: [],
    runDetail: null,
    selectedRunId: null,
    runsTimer: null,
    insertAt: null,       // index where the "add step" chooser will insert
    triggerChosen: new Set(),
    view: 'workflows',    // 'workflows' | 'apps'
    connections: [],      // masked connections from /api/connections
    appsPage: { mode: 'list' }, // apps page: { mode: 'list' | 'grid' | 'form', app?, conn? }
    connTesting: new Set(),
    inlineConnect: null,  // stepId whose panel shows the inline connect form
  };

  // ---------- API ----------
  async function api(method, url, body) {
    let res;
    try {
      res = await fetch(url, {
        method,
        headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      throw new Error('Cannot reach the Relayflow server');
    }
    let data = null;
    const text = await res.text();
    if (text) { try { data = JSON.parse(text); } catch (e) { data = null; } }
    if (!res.ok) {
      const msg = data && data.error ? data.error : 'Request failed (' + res.status + ')';
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  // ---------- toasts ----------
  function toast(msg, kind) {
    const t = h('div', { class: 'toast toast-' + (kind || 'info'), role: kind === 'error' ? 'alert' : 'status' }, msg);
    $('toasts').appendChild(t);
    setTimeout(() => { t.classList.add('toast-out'); setTimeout(() => t.remove(), 300); }, kind === 'error' ? 6000 : 2800);
  }
  function fail(e) { toast(e && e.message ? e.message : String(e), 'error'); }

  // In-page confirmation (native confirm() is blocked in some embeds).
  function askConfirm(message, okLabel) {
    return new Promise((resolve) => {
      const prev = document.activeElement;
      let done = false;
      const finish = (v) => {
        if (done) return;
        done = true;
        document.removeEventListener('keydown', onKey, true);
        back.remove();
        if (prev && prev.focus) prev.focus();
        resolve(v);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
      };
      const cancel = h('button', { type: 'button', class: 'btn', text: 'Cancel' });
      const ok = h('button', { type: 'button', class: 'btn btn-primary btn-danger-solid', text: okLabel || 'OK' });
      cancel.addEventListener('click', () => finish(false));
      ok.addEventListener('click', () => finish(true));
      const box = h('div', { class: 'modal', role: 'alertdialog', 'aria-modal': 'true' },
        h('p', { class: 'modal-text', text: message }),
        h('div', { class: 'modal-actions' }, cancel, ok));
      const back = h('div', { class: 'modal-back' }, box);
      back.addEventListener('click', (e) => { if (e.target === back) finish(false); });
      document.addEventListener('keydown', onKey, true);
      document.body.appendChild(back);
      ok.focus();
    });
  }

  // ---------- meta helpers ----------
  const triggerMeta = (type) => state.meta.triggers.find((t) => t.type === type);
  const stepMeta = (type) => state.meta.steps.find((t) => t.type === type);
  function optList(options) {
    return (options || []).map((o) => (o && typeof o === 'object')
      ? { value: String(o.value), label: o.label != null ? String(o.label) : String(o.value) }
      : { value: String(o), label: humanize(String(o)) });
  }
  function humanize(s) { return s.replace(/_/g, ' '); }
  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function emptyFor(field) {
    switch (field.kind) {
      case 'keyvalue': return [];
      case 'conditions': return [{ left: '', op: 'equals', right: '' }];
      case 'checkbox': return false;
      case 'select': { const o = optList(field.options); return o.length ? o[0].value : ''; }
      case 'number': return '';
      default: return '';
    }
  }
  function defaultConfig(m) {
    const cfg = {};
    if (!m) return cfg;
    const keys = new Set(m.fields.map((f) => f.key));
    for (const f of m.fields) {
      cfg[f.key] = f.default !== undefined ? clone(f.default) : emptyFor(f);
      if (f.kind === 'conditions' && !keys.has('match')) cfg.match = 'all';
    }
    return cfg;
  }
  function uid(prefix) {
    const a = new Uint8Array(4);
    crypto.getRandomValues(a);
    return prefix + Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 6);
  }
  function triggerUnset(wf) {
    const sp = wf.trigger.config && wf.trigger.config.samplePayload;
    const emptySample = !sp || /^\s*(\{\s*\})?\s*$/.test(String(sp));
    return wf.trigger.type === 'manual' && emptySample &&
      wf.steps.length === 0 && !state.triggerChosen.has(wf.id);
  }

  // ---------- summaries ----------
  function short(s, n) { s = String(s == null ? '' : s); return s.length > (n || 60) ? s.slice(0, (n || 60) - 1) + '…' : s; }
  function triggerSummary(wf) {
    const c = wf.trigger.config || {};
    if (triggerUnset(wf)) return 'Pick what starts this workflow';
    switch (wf.trigger.type) {
      case 'webhook': return 'When a request hits /hooks/' + short(wf.webhookToken, 10);
      case 'schedule': return c.everyMinutes ? 'Every ' + c.everyMinutes + ' minute' + (Number(c.everyMinutes) === 1 ? '' : 's') : 'Set an interval';
      case 'manual': return 'Started with Run now';
      default: { const m = triggerMeta(wf.trigger.type); return m ? m.description || '' : ''; }
    }
  }
  function stepSummary(st) {
    const c = st.config || {};
    switch (st.type) {
      case 'filter': {
        const conds = (c.conditions || []).filter((x) => x && (x.left || x.right));
        if (!conds.length) return 'No conditions yet';
        const f = conds[0];
        const first = short(f.left, 22) + ' ' + humanize(f.op || '') + (/exists$/.test(f.op || '') ? '' : ' ' + short(f.right, 16));
        return conds.length > 1 ? 'Match ' + (c.match || 'all') + ': ' + first + ' +' + (conds.length - 1) : 'Only if ' + first;
      }
      case 'http': return c.url ? (c.method || 'GET') + ' ' + short(c.url, 48) : 'Set a URL';
      case 'formatter': return c.operation ? humanize(c.operation) + (c.input ? ' · ' + short(c.input, 40) : '') : 'Pick an operation';
      case 'set': {
        const keys = (c.fields || []).map((f) => f.key).filter(Boolean);
        return keys.length ? keys.length + ' field' + (keys.length === 1 ? '' : 's') + ': ' + short(keys.join(', '), 44) : 'No fields yet';
      }
      case 'delay': return 'Wait ' + (c.seconds || 0) + ' s';
      case 'storage': return c.key ? (c.action || 'get') + ' “' + short(c.key, 30) + '”' : 'Set a key';
      case 'app': {
        const am = appMeta(c.app);
        const act = actionMeta(am, c.action);
        const label = act ? act.label : (c.action ? humanize(String(c.action)) : 'App action');
        if (act && actionBlocked(act)) return label + ' · ' + SERVER_ONLY;
        if (!c.connectionId) return label + ' · Choose a connection';
        const f = act && (act.fields || []).find((x) => x.kind !== 'select' && typeof c[x.key] === 'string' && c[x.key]);
        return f ? label + ' · ' + short(c[f.key], 40) : label;
      }
      default: {
        for (const k of Object.keys(c)) if (typeof c[k] === 'string' && c[k]) return short(c[k], 50);
        return '';
      }
    }
  }

  // ---------- run outputs (for variable picker & status dots) ----------
  function absorbRun(run) {
    if (!run || !run.steps) return;
    for (const s of run.steps) {
      if (s.status === 'skipped') continue;
      state.stepStatus[s.stepId] = s.status;
      if (s.output != null && (s.status === 'success' || s.status === 'filtered')) state.stepOutputs[s.stepId] = s.output;
    }
    state.lastRunStatus = run.status;
  }
  function absorbRuns(runsNewestFirst) {
    state.stepOutputs = {};
    state.stepStatus = {};
    state.lastRunStatus = null;
    runsNewestFirst.slice().reverse().forEach(absorbRun);
  }

  function flatten(value, prefix, out, depth) {
    out = out || [];
    depth = depth || 0;
    if (out.length > 300) return out;
    if (value !== null && typeof value === 'object' && depth < 8) {
      const keys = Array.isArray(value) ? value.map((_, i) => String(i)) : Object.keys(value);
      if (!keys.length) { out.push({ path: prefix, value }); return out; }
      for (const k of keys.slice(0, 60)) flatten(value[k], prefix + '.' + k, out, depth + 1);
    } else {
      out.push({ path: prefix, value });
    }
    return out;
  }
  function preview(v) {
    if (v === undefined) return '';
    if (typeof v === 'string') return short(v, 40);
    return short(JSON.stringify(v), 40);
  }
  function variableGroups() {
    const wf = state.cur;
    const groups = [];
    const sample = wf.sample && typeof wf.sample === 'object' ? wf.sample : {};
    groups.push({ title: 'Trigger', icon: wf.trigger.type, items: Object.keys(sample).length ? flatten(sample, 'trigger') : [] , empty: 'No sample yet — send a test request or Run now.' });
    const selIdx = wf.steps.findIndex((s) => s.id === state.selected);
    const upto = state.selected === 'trigger' ? 0 : (selIdx < 0 ? wf.steps.length : selIdx);
    for (let i = 0; i < upto; i++) {
      const st = wf.steps[i];
      const out = state.stepOutputs[st.id];
      groups.push({ title: (i + 1) + '. ' + (st.name || st.type), icon: st.type, items: out !== undefined ? flatten(out, 'steps.' + (i + 1)) : [], empty: 'No output yet — test this step.' });
    }
    groups.push({ title: 'Other', icon: 'schedule', items: [{ path: 'now', value: 'current time (ISO)' }] });
    return groups;
  }

  // ---------- variable picker popover ----------
  let popover = null;
  function closePopover() { if (popover) { popover.remove(); popover = null; } }
  function openVarPicker(btn, target) {
    if (popover && popover.dataset.for === btn.dataset.pid) { closePopover(); return; }
    closePopover();
    const search = h('input', { class: 'pop-search', type: 'search', placeholder: 'Search variables…', 'aria-label': 'Search variables' });
    const list = h('div', { class: 'pop-list' });
    const groups = variableGroups();
    function draw() {
      clear(list);
      const q = search.value.trim().toLowerCase();
      for (const g of groups) {
        const items = g.items.filter((it) => !q || it.path.toLowerCase().includes(q) || preview(it.value).toLowerCase().includes(q));
        if (q && !items.length) continue;
        list.appendChild(h('div', { class: 'pop-group' }, icon(g.icon, 14), h('span', { text: g.title })));
        if (!items.length) list.appendChild(h('div', { class: 'pop-empty', text: g.empty || 'Nothing here' }));
        for (const it of items) {
          list.appendChild(h('button', {
            type: 'button', class: 'pop-item', 'data-path': it.path,
            onmousedown: (e) => e.preventDefault(),
            onclick: () => { insertAtCursor(target, '{{' + it.path + '}}'); closePopover(); },
          }, h('code', { text: it.path }), h('span', { class: 'pop-val', text: preview(it.value) })));
        }
      }
    }
    search.addEventListener('input', draw);
    refreshSample().then((changed) => {
      if (changed && popover && popover.contains(list)) { groups.splice(0, groups.length, ...variableGroups()); draw(); }
    });
    search.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closePopover(); target.focus(); } });
    draw();
    popover = h('div', { class: 'popover', role: 'dialog', 'aria-label': 'Insert variable', dataset: { for: btn.dataset.pid } },
      h('div', { class: 'pop-head', text: 'Insert variable' }), search, list);
    document.body.appendChild(popover);
    const r = btn.getBoundingClientRect();
    const w = 320;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w));
    const below = window.innerHeight - r.bottom;
    popover.style.left = left + 'px';
    popover.style.width = w + 'px';
    if (below < 280 && r.top > below) popover.style.bottom = (window.innerHeight - r.top + 6) + 'px';
    else popover.style.top = (r.bottom + 6) + 'px';
    search.focus();
  }
  // Pull the latest trigger sample (webhooks may have fired since we loaded).
  async function refreshSample() {
    const wf = state.cur;
    if (!wf) return false;
    try {
      const fresh = await api('GET', '/api/workflows/' + encodeURIComponent(wf.id));
      if (state.cur !== wf || !fresh) return false;
      const before = JSON.stringify(wf.sample || {});
      wf.sample = fresh.sample || {};
      return JSON.stringify(wf.sample) !== before;
    } catch (e) { return false; }
  }
  function insertAtCursor(el, text) {
    const start = el.selectionStart != null ? el.selectionStart : el.value.length;
    const end = el.selectionEnd != null ? el.selectionEnd : el.value.length;
    el.focus();
    el.setRangeText(text, start, end, 'end');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  let pidSeq = 0;
  function withPicker(input) {
    const pid = 'p' + (++pidSeq);
    const btn = h('button', {
      type: 'button', class: 'var-btn', title: 'Insert variable', 'aria-label': 'Insert variable', dataset: { pid },
      onmousedown: (e) => e.preventDefault(),
      onclick: (e) => { e.stopPropagation(); openVarPicker(btn, input); },
    }, icon('braces', 15));
    return h('div', { class: 'with-picker' + (input.tagName === 'TEXTAREA' ? ' is-area' : '') }, input, btn);
  }

  // ---------- saving ----------
  function setSaveState(s) {
    state.saveState = s;
    const el = $('save-state');
    el.dataset.state = s;
    el.textContent = s === 'saved' ? 'Saved' : s === 'saving' ? 'Saving…' : s === 'error' ? 'Save failed' : 'Unsaved';
  }
  function markDirty() {
    state.editVersion++;
    setSaveState('unsaved');
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(() => { save(); }, 1000);
  }
  function save() {
    clearTimeout(state.saveTimer);
    const wf = state.cur;
    if (!wf) return state.saveChain;
    state.saveChain = state.saveChain.then(() => doSave(wf), () => doSave(wf));
    return state.saveChain;
  }
  async function doSave(wf) {
    if (wf !== state.cur) return;
    const ver = state.editVersion;
    if (ver === state.savedVersion && state.saveState === 'saved') return;
    setSaveState('saving');
    try {
      const body = {
        name: wf.name, enabled: !!wf.enabled,
        trigger: clone(wf.trigger),
        steps: wf.steps.map((s) => ({ id: s.id, type: s.type, name: s.name, config: clone(s.config) })),
      };
      const res = await api('PUT', '/api/workflows/' + encodeURIComponent(wf.id), body);
      if (res) {
        if (res.webhookToken) wf.webhookToken = res.webhookToken;
        if (res.sample !== undefined) wf.sample = res.sample;
        wf.updatedAt = res.updatedAt;
        if (Array.isArray(res.steps) && res.steps.length === wf.steps.length) {
          res.steps.forEach((rs, i) => {
            const ls = wf.steps[i];
            if (rs.id && ls.id !== rs.id) { if (state.selected === ls.id) state.selected = rs.id; ls.id = rs.id; }
          });
        }
      }
      state.savedVersion = ver;
      const entry = state.workflows.find((w) => w.id === wf.id);
      if (entry) { entry.name = wf.name; entry.enabled = wf.enabled; }
      if (wf === state.cur) {
        if (state.editVersion === ver) setSaveState('saved');
        else { setSaveState('unsaved'); clearTimeout(state.saveTimer); state.saveTimer = setTimeout(save, 1000); }
        renderSidebar();
      }
    } catch (e) {
      if (wf === state.cur) setSaveState('error');
      fail(new Error('Could not save: ' + e.message));
      throw e;
    }
  }
  async function ensureSaved() {
    if (state.saveState === 'saved') { await state.saveChain.catch(() => {}); return true; }
    try { await save(); return state.saveState === 'saved'; } catch (e) { return false; }
  }

  // ---------- loading ----------
  async function loadWorkflows() {
    state.workflows = await api('GET', '/api/workflows') || [];
    renderSidebar();
  }
  async function openWorkflow(id, opts) {
    if (state.cur && state.cur.id !== id && state.saveState !== 'saved') await ensureSaved();
    try {
      const wf = await api('GET', '/api/workflows/' + encodeURIComponent(id));
      wf.trigger = wf.trigger || { type: 'manual', config: {} };
      wf.trigger.config = wf.trigger.config || {};
      wf.steps = (wf.steps || []).map((s) => Object.assign({}, s, { config: s.config || {} }));
      state.cur = wf;
      state.view = 'workflows';
      state.inlineConnect = null;
      state.editVersion = state.savedVersion = 0;
      setSaveState('saved');
      state.testResults = {};
      state.runDetail = null;
      state.selectedRunId = null;
      state.selected = (opts && opts.select) || (triggerUnset(wf) ? 'trigger' : null);
      if (location.hash !== '#/wf/' + wf.id) history.replaceState(null, '', '#/wf/' + wf.id);
      absorbRuns([]);
      renderAll();
      const runs = await api('GET', '/api/runs?workflowId=' + encodeURIComponent(wf.id) + '&limit=25').catch(() => []);
      if (state.cur === wf) { state.runs = runs || []; absorbRuns(state.runs); renderCanvas(); if (state.tab === 'runs') renderRuns(); }
    } catch (e) {
      fail(e);
      if (e.status === 404) { history.replaceState(null, '', '#'); state.cur = null; renderAll(); }
    }
  }
  async function createWorkflow() {
    try {
      if (state.cur && state.saveState !== 'saved') await ensureSaved();
      const wf = await api('POST', '/api/workflows', { name: 'Untitled workflow' });
      await loadWorkflows();
      state.tab = 'editor';
      await openWorkflow(wf.id, { select: 'trigger' });
      const name = $('wf-name');
      name.focus();
      name.select();
    } catch (e) { fail(e); }
  }
  async function deleteWorkflow() {
    const wf = state.cur;
    if (!wf) return;
    if (!(await askConfirm('Delete “' + (wf.name || 'Untitled') + '” and all of its runs? This cannot be undone.', 'Delete workflow'))) return;
    try {
      clearTimeout(state.saveTimer);
      await api('DELETE', '/api/workflows/' + encodeURIComponent(wf.id));
      state.cur = null;
      state.selected = null;
      setSaveState('saved');
      history.replaceState(null, '', '#');
      toast('Workflow deleted');
      await loadWorkflows();
      if (state.workflows.length) await openWorkflow(state.workflows[0].id);
      else renderAll();
    } catch (e) { fail(e); }
  }
  async function toggleListEnabled(w) {
    if (state.cur && state.cur.id === w.id) { setEnabled(!state.cur.enabled); return; }
    try {
      const full = await api('GET', '/api/workflows/' + encodeURIComponent(w.id));
      const saved = await api('PUT', '/api/workflows/' + encodeURIComponent(w.id),
        { name: full.name, enabled: !full.enabled, trigger: full.trigger, steps: full.steps });
      w.enabled = saved ? saved.enabled : !full.enabled;
      renderSidebar();
    } catch (e) { fail(e); }
  }
  function setEnabled(on) {
    state.cur.enabled = on;
    renderHeader();
    renderSidebar();
    markDirty();
    save();
  }

  // ---------- render: sidebar ----------
  function statusDot(status, title) {
    return h('span', { class: 'dot dot-' + (status || 'none'), title: title || (status ? 'Last run: ' + status : 'No runs yet') });
  }
  function switchEl(on, label, onToggle) {
    return h('button', {
      type: 'button', role: 'switch', class: 'switch switch-sm', 'aria-checked': on ? 'true' : 'false', 'aria-label': label,
      onclick: (e) => { e.stopPropagation(); onToggle(); },
    }, h('span'));
  }
  function renderSidebar() {
    const ul = $('wf-list');
    const nav = $('nav-apps');
    nav.hidden = !hasApps();
    if (state.view === 'apps') nav.setAttribute('aria-current', 'page'); else nav.removeAttribute('aria-current');
    clear(ul);
    if (!state.workflows.length) {
      ul.appendChild(h('li', { class: 'side-empty', text: 'No workflows yet.' }));
      return;
    }
    for (const w of state.workflows) {
      const active = state.view !== 'apps' && state.cur && state.cur.id === w.id;
      const name = active ? state.cur.name : w.name;
      const enabled = active ? state.cur.enabled : w.enabled;
      const lastStatus = active && state.lastRunStatus ? state.lastRunStatus : (w.lastRun && w.lastRun.status);
      ul.appendChild(h('li', { class: 'wf-item' + (active ? ' active' : '') },
        h('button', { type: 'button', class: 'wf-link', 'aria-current': active ? 'page' : null, onclick: () => { if (!active) { state.tab = 'editor'; openWorkflow(w.id); } } },
          statusDot(lastStatus),
          h('span', { class: 'wf-link-name', text: name || 'Untitled workflow' })),
        switchEl(enabled, 'Turn ' + (name || 'workflow') + (enabled ? ' off' : ' on'), () => toggleListEnabled(w))));
    }
  }

  // ---------- render: header ----------
  function renderHeader() {
    const wf = state.cur;
    $('topbar').hidden = !wf || state.view === 'apps';
    if (!wf) return;
    const name = $('wf-name');
    if (document.activeElement !== name) name.value = wf.name || '';
    const sw = $('wf-enabled');
    sw.setAttribute('aria-checked', wf.enabled ? 'true' : 'false');
    $('wf-enabled-label').textContent = wf.enabled ? 'On' : 'Off';
    $('tab-editor').setAttribute('aria-selected', state.tab === 'editor' ? 'true' : 'false');
    $('tab-runs').setAttribute('aria-selected', state.tab === 'runs' ? 'true' : 'false');
  }

  // ---------- render: canvas ----------
  function renderAll() {
    renderSidebar();
    renderHeader();
    if (state.view === 'apps') renderAppsPage();
    else if (state.tab === 'runs' && state.cur) renderRuns(); else renderCanvas();
    renderPanel();
  }
  function renderEmpty() {
    const content = $('content');
    clear(content);
    content.className = 'content content-empty';
    const has = state.workflows.length > 0;
    content.appendChild(h('div', { class: 'empty' },
      h('div', { class: 'empty-mark' }, logoMark(56)),
      h('h1', { text: has ? 'Pick a workflow' : 'Automate your first relay' }),
      h('p', { text: has ? 'Choose a workflow on the left, or start a new one.' : 'A workflow starts with a trigger — a webhook, a schedule or a button — and then runs your steps in order.' }),
      h('button', { type: 'button', class: 'btn btn-primary btn-lg', onclick: createWorkflow, text: '+ New workflow' })));
  }
  function addButton(index, final) {
    if (final) {
      return h('button', { type: 'button', class: 'add-final', 'data-insert': index, onclick: (e) => openStepChooser(e.currentTarget, index) },
        icon('plus', 16), h('span', { text: 'Add step' }));
    }
    return h('div', { class: 'connector' },
      h('button', { type: 'button', class: 'add-between', title: 'Insert a step here', 'aria-label': 'Insert step at position ' + (index + 1), 'data-insert': index,
        onclick: (e) => openStepChooser(e.currentTarget, index) }, icon('plus', 14)));
  }
  function renderCanvas() {
    const content = $('content');
    if (state.view === 'apps') return;
    if (state.tab === 'runs' && state.cur) return;
    if (!state.cur) { renderEmpty(); return; }
    clear(content);
    content.className = 'content';
    const wf = state.cur;
    const chain = h('div', { class: 'chain' });
    // trigger card
    const unset = triggerUnset(wf);
    const tm = triggerMeta(wf.trigger.type);
    chain.appendChild(card({
      id: 'trigger', kind: unset ? 'choose' : wf.trigger.type, badge: 'Trigger',
      title: unset ? 'Choose a trigger' : (tm ? tm.label : wf.trigger.type),
      summary: triggerSummary(wf), status: unset ? null : state.lastRunStatus, isTrigger: true, unset,
    }));
    wf.steps.forEach((st, i) => {
      chain.appendChild(addButton(i));
      const m = stepMeta(st.type);
      const am = isAppStep(st) ? appMeta(st.config.app) : null;
      const typeLabel = isAppStep(st) ? (am ? am.label : 'App') : (m ? m.label : st.type);
      chain.appendChild(card({
        id: st.id, kind: st.type, badge: String(i + 1), title: st.name || typeLabel,
        typeLabel, summary: stepSummary(st), status: state.stepStatus[st.id], index: i,
        iconEl: isAppStep(st) ? appTile(am || { app: st.config.app, label: st.config.app || '?' }, 'md') : null,
      }));
    });
    chain.appendChild(h('div', { class: 'connector connector-end' }));
    chain.appendChild(addButton(wf.steps.length, true));
    content.appendChild(chain);
  }
  function card(o) {
    const wf = state.cur;
    const sel = state.selected === o.id;
    const actions = [];
    if (!o.isTrigger) {
      actions.push(h('div', { class: 'card-actions' },
        h('button', { type: 'button', class: 'icon-btn', title: 'Move up', 'aria-label': 'Move step up', disabled: o.index === 0, onclick: (e) => { e.stopPropagation(); moveStep(o.index, -1); } }, icon('up', 16)),
        h('button', { type: 'button', class: 'icon-btn', title: 'Move down', 'aria-label': 'Move step down', disabled: o.index === wf.steps.length - 1, onclick: (e) => { e.stopPropagation(); moveStep(o.index, 1); } }, icon('down', 16)),
        h('button', { type: 'button', class: 'icon-btn icon-danger', title: 'Delete step', 'aria-label': 'Delete step', onclick: (e) => { e.stopPropagation(); deleteStep(o.index); } }, icon('trash', 16))));
    }
    return h('div', {
      class: 'card' + (sel ? ' selected' : '') + (o.unset ? ' card-unset' : '') + (o.isTrigger ? ' card-trigger' : ''),
      role: 'button', tabindex: 0, 'data-card': o.id, 'aria-pressed': sel ? 'true' : 'false',
      onclick: () => select(o.id),
      onkeydown: (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); select(o.id); } },
    },
      o.iconEl || h('div', { class: 'card-icon icon-' + o.kind }, icon(o.kind, 20)),
      h('div', { class: 'card-body' },
        h('div', { class: 'card-top' },
          h('span', { class: 'card-badge', text: o.isTrigger ? 'Trigger' : 'Step ' + o.badge }),
          o.typeLabel && o.typeLabel !== o.title ? h('span', { class: 'card-type', text: o.typeLabel }) : null),
        h('div', { class: 'card-title', text: o.title }),
        h('div', { class: 'card-summary', text: o.summary || ' ' })),
      o.unset ? null : statusDot(o.status, o.status ? 'Last run: ' + o.status : 'Not run yet'),
      actions);
  }
  function select(id) {
    state.selected = id;
    closePopover();
    renderCanvas();
    renderPanel();
  }

  // ---------- step chooser ----------
  function openStepChooser(btn, index) {
    closePopover();
    const list = h('div', { class: 'pop-list chooser' });
    const head = h('div', { class: 'pop-head', text: 'Add a step' });
    let appSel = null;
    const focusFirst = () => { const f = list.querySelector('button:not(:disabled)'); if (f) f.focus(); };
    function draw() {
      clear(list);
      if (hasApps() && appSel) {
        const am = appSel;
        list.appendChild(h('div', { class: 'chooser-app-head' },
          h('button', { type: 'button', class: 'btn btn-small btn-ghost chooser-back', onclick: () => { appSel = null; draw(); focusFirst(); } }, '‹ All apps'),
          appTile(am, 'sm'), h('strong', { text: am.label })));
        const acts = am.actions || [];
        if (!acts.length) list.appendChild(h('div', { class: 'pop-empty', text: 'No actions for this app yet.' }));
        for (const act of acts) {
          const blocked = actionBlocked(act);
          list.appendChild(h('button', {
            type: 'button', class: 'chooser-item' + (blocked ? ' is-blocked' : ''), 'data-action': act.action, disabled: blocked,
            title: blocked ? SERVER_ONLY : null,
            onclick: () => { if (blocked) return; closePopover(); addAppStep(index, am, act); },
          }, appTile(am, 'sm'),
          h('span', { class: 'chooser-text' }, h('strong', { text: act.label || act.action }),
            h('span', { class: blocked ? 'chooser-note' : null, text: blocked ? SERVER_ONLY : (act.description || '') }))));
        }
        return;
      }
      if (hasApps()) {
        list.appendChild(h('div', { class: 'pop-group', text: 'Apps' }));
        const grid = h('div', { class: 'chooser-apps' });
        for (const am of state.meta.apps) {
          grid.appendChild(h('button', {
            type: 'button', class: 'chooser-app', 'data-app': am.app, title: am.description || am.label,
            onclick: () => { appSel = am; draw(); focusFirst(); },
          }, appTile(am, 'md'), h('span', { class: 'chooser-app-label', text: am.label })));
        }
        list.appendChild(grid);
        list.appendChild(h('div', { class: 'pop-group', text: 'Built-in tools' }));
      }
      for (const m of state.meta.steps) {
        if (m.type === 'app') continue;
        list.appendChild(h('button', { type: 'button', class: 'chooser-item', 'data-type': m.type, onclick: () => { closePopover(); addStep(index, m.type); } },
          h('span', { class: 'card-icon icon-' + m.type }, icon(m.type, 18)),
          h('span', { class: 'chooser-text' }, h('strong', { text: m.label }), h('span', { text: m.description || '' }))));
      }
    }
    draw();
    popover = h('div', { class: 'popover popover-chooser', role: 'dialog', 'aria-label': 'Choose a step type', dataset: { for: 'chooser' + index } }, head, list);
    document.body.appendChild(popover);
    const r = btn.getBoundingClientRect();
    const w = 320;
    popover.style.width = w + 'px';
    popover.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    const below = window.innerHeight - r.bottom;
    const above = below < 320 && r.top > below;
    if (above) popover.style.bottom = (window.innerHeight - r.top + 6) + 'px';
    else popover.style.top = (r.bottom + 6) + 'px';
    popover.style.maxHeight = Math.max(200, Math.min(460, (above ? r.top : below) - 14)) + 'px';
    focusFirst();
  }
  document.addEventListener('mousedown', (e) => {
    if (popover && !popover.contains(e.target) && !e.target.closest('.add-between,.add-final,.var-btn')) closePopover();
  });
  function addStep(index, type) {
    const m = stepMeta(type);
    insertStep(index, { id: uid('st_'), type, name: m ? m.label : type, config: defaultConfig(m) });
  }
  function addAppStep(index, am, act) {
    const first = appConnections(am.app)[0];
    const config = Object.assign(defaultConfig({ fields: act.fields || [] }), { app: am.app, action: act.action, connectionId: first ? first.id : '' });
    insertStep(index, { id: uid('st_'), type: 'app', name: am.label + ': ' + (act.label || act.action), config });
  }
  function insertStep(index, st) {
    state.cur.steps.splice(index, 0, st);
    state.triggerChosen.add(state.cur.id);
    state.selected = st.id;
    markDirty();
    renderCanvas();
    renderPanel();
  }
  function moveStep(i, d) {
    const steps = state.cur.steps;
    const j = i + d;
    if (j < 0 || j >= steps.length) return;
    const t = steps[i]; steps[i] = steps[j]; steps[j] = t;
    markDirty();
    renderCanvas();
    renderPanel();
  }
  async function deleteStep(i) {
    const st = state.cur.steps[i];
    if (!(await askConfirm('Delete step ' + (i + 1) + ' “' + (st.name || st.type) + '”?', 'Delete step'))) return;
    if (state.cur.steps[i] !== st) return;
    state.cur.steps.splice(i, 1);
    if (state.selected === st.id) state.selected = null;
    delete state.testResults[st.id];
    markDirty();
    renderCanvas();
    renderPanel();
  }

  // ---------- render: settings panel ----------
  function renderPanel() {
    const panel = $('panel');
    const app = $('app');
    closePopover();
    clear(panel);
    const wf = state.cur;
    const show = wf && state.view !== 'apps' && state.tab === 'editor' && state.selected &&
      (state.selected === 'trigger' || wf.steps.some((s) => s.id === state.selected));
    app.classList.toggle('panel-closed', !show);
    if (!show) { panel.hidden = true; return; }
    panel.hidden = false;
    if (state.selected === 'trigger') {
      renderTriggerPanel(panel, wf);
      if (!panel.dataset.sampleFor || panel.dataset.sampleFor !== wf.id) {
        panel.dataset.sampleFor = wf.id;
        refreshSample().then((changed) => { if (changed && state.selected === 'trigger') renderPanel(); });
      }
    } else {
      panel.dataset.sampleFor = '';
      renderStepPanel(panel, wf, wf.steps.find((s) => s.id === state.selected));
    }
  }
  function panelHead(kind, eyebrow, title) {
    return h('div', { class: 'panel-head' },
      h('div', { class: 'card-icon icon-' + kind }, icon(kind, 18)),
      h('div', { class: 'panel-titles' }, h('div', { class: 'panel-eyebrow', text: eyebrow }), h('div', { class: 'panel-title', text: title })),
      h('button', { type: 'button', class: 'icon-btn', title: 'Close (Esc)', 'aria-label': 'Close settings', onclick: () => select(null) }, icon('close', 16)));
  }
  function renderTriggerPanel(panel, wf) {
    const unset = triggerUnset(wf);
    const tm = triggerMeta(wf.trigger.type);
    panel.appendChild(panelHead(unset ? 'choose' : wf.trigger.type, 'Trigger', unset ? 'Choose a trigger' : (tm ? tm.label : wf.trigger.type)));
    const body = h('div', { class: 'panel-body' });
    body.appendChild(h('div', { class: 'field-label', text: 'What starts this workflow?' }));
    const grid = h('div', { class: 'type-grid', role: 'radiogroup', 'aria-label': 'Trigger type' });
    for (const t of state.meta.triggers) {
      const on = !unset && wf.trigger.type === t.type;
      grid.appendChild(h('button', {
        type: 'button', role: 'radio', 'aria-checked': on ? 'true' : 'false', class: 'type-opt' + (on ? ' on' : ''), 'data-trigger': t.type,
        onclick: () => {
          state.triggerChosen.add(wf.id);
          if (wf.trigger.type !== t.type) wf.trigger = { type: t.type, config: defaultConfig(t) };
          markDirty();
          renderCanvas();
          renderPanel();
        },
      }, h('span', { class: 'card-icon icon-' + t.type }, icon(t.type, 18)), h('strong', { text: t.label }), h('span', { class: 'type-desc', text: t.description || '' })));
    }
    body.appendChild(grid);
    if (!unset) {
      if (wf.trigger.type === 'webhook') body.appendChild(webhookBox(wf));
      if (tm && tm.fields.length) body.appendChild(fieldsForm(tm.fields, wf.trigger.config, { pickers: false }));
      const sample = wf.sample && typeof wf.sample === 'object' && Object.keys(wf.sample).length ? wf.sample : null;
      body.appendChild(h('div', { class: 'section' },
        h('div', { class: 'section-title', text: 'Latest trigger data' }),
        sample ? jsonBlock('Sample payload', sample, false)
          : h('p', { class: 'muted', text: wf.trigger.type === 'webhook' ? 'Nothing received yet. Send a request to the URL above (with the workflow switched on) or use Run now.' : 'No data yet. Use Run now to fire the trigger once.' })));
    }
    panel.appendChild(body);
  }
  function webhookBox(wf) {
    const url = location.origin + '/hooks/' + (wf.webhookToken || '');
    const input = h('input', { class: 'mono', readonly: true, value: url, id: 'webhook-url', 'aria-label': 'Webhook URL', onfocus: (e) => e.target.select() });
    return h('div', { class: 'webhook-box' },
      h('div', { class: 'field-label', text: 'Webhook URL' }),
      h('div', { class: 'copy-row' }, input,
        h('button', { type: 'button', class: 'btn', id: 'copy-webhook', onclick: () => copyText(url, input) }, icon('copy', 15), ' Copy')),
      h('p', { class: wf.enabled ? 'note' : 'note note-warn', text: wf.enabled
        ? 'Send any HTTP request (GET, POST, …) with JSON or form data to this URL to start the workflow.'
        : 'The workflow must be switched on before this URL accepts requests. Use the On/Off switch at the top.' }));
  }
  async function copyText(text, input) {
    try {
      await navigator.clipboard.writeText(text);
      toast('Webhook URL copied');
    } catch (e) {
      input.focus();
      input.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
      toast(ok ? 'Webhook URL copied' : 'Press Ctrl+C to copy the selected URL', ok ? 'info' : 'warn');
    }
  }

  function renderStepPanel(panel, wf, st) {
    if (isAppStep(st)) { renderAppStepPanel(panel, wf, st); return; }
    const idx = wf.steps.indexOf(st);
    const m = stepMeta(st.type);
    panel.appendChild(panelHead(st.type, 'Step ' + (idx + 1) + ' · ' + (m ? m.label : st.type), st.name || (m ? m.label : st.type)));
    const body = h('div', { class: 'panel-body' });
    const nameIn = h('input', { type: 'text', value: st.name || '', id: 'step-name', maxlength: 120,
      oninput: (e) => { st.name = e.target.value; markDirty(); renderCanvas(); panel.querySelector('.panel-title').textContent = st.name || (m ? m.label : st.type); } });
    body.appendChild(h('label', { class: 'field' }, h('span', { class: 'field-label', text: 'Step name' }), nameIn));
    if (m && m.description) body.appendChild(h('p', { class: 'muted small', text: m.description }));
    if (!m) body.appendChild(h('p', { class: 'note note-warn', text: 'Unknown step type “' + st.type + '”.' }));
    else body.appendChild(fieldsForm(m.fields, st.config, { pickers: true }));
    body.appendChild(testSection(st, idx));
    panel.appendChild(body);
  }
  function testSection(st, idx) {
    const res = state.testResults[st.id];
    const testBtn = h('button', { type: 'button', class: 'btn btn-primary', id: 'test-step', disabled: state.testing === st.id, onclick: () => testStep(st) },
      state.testing === st.id ? 'Testing…' : 'Test this step');
    const section = h('div', { class: 'section test-section' },
      h('div', { class: 'section-title' }, 'Test', h('span', { class: 'muted small', text: ' — runs the trigger sample through ' + (idx === 0 ? 'step 1' : 'steps 1–' + (idx + 1)) })),
      testBtn);
    if (res) section.appendChild(stepResultView(res.step, res.run, true));
    return section;
  }

  // ---------- apps & connections ----------
  const SERVER_ONLY = 'Needs the server version';
  const isBrowserEdition = () => window.RELAYFLOW_EDITION === 'browser';
  const hasApps = () => Array.isArray(state.meta.apps) && state.meta.apps.length > 0;
  const appMeta = (app) => (state.meta.apps || []).find((a) => a.app === app) || null;
  const actionMeta = (am, action) => (am && (am.actions || []).find((x) => x.action === action)) || null;
  const appConnections = (app) => state.connections.filter((c) => c.app === app);
  const actionBlocked = (act) => isBrowserEdition() && !!act && act.browser === false;
  const isAppStep = (st) => st && st.type === 'app' && hasApps();
  const enc = encodeURIComponent;

  function appInitials(am) {
    if (am && am.initials) return String(am.initials).slice(0, 2);
    const label = String((am && (am.label || am.app)) || '?').trim();
    const words = label.split(/[\s_.-]+/).filter(Boolean);
    if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
    const caps = label.match(/[A-Z]/g);
    if (caps && caps.length === 2 && label[0] === caps[0]) return caps.join('');
    return label.charAt(0).toUpperCase() || '?';
  }
  function safeColor(c) { return typeof c === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c) ? c : null; }
  function isLightColor(hex) {
    let x = hex.slice(1);
    if (x.length === 3) x = x.split('').map((ch) => ch + ch).join('');
    const lin = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2] > 0.36;
  }
  // Rounded square in the app's colour with its initials. Never a logo.
  function appTile(am, size) {
    const t = h('span', { class: 'app-tile app-tile-' + (size || 'md'), 'aria-hidden': 'true', 'data-app': am ? am.app : null, text: appInitials(am) });
    const color = safeColor(am && am.color);
    if (color) { t.style.background = color; t.style.color = isLightColor(color) ? '#17211e' : '#ffffff'; }
    return t;
  }
  function maskedText(conn) {
    const am = appMeta(conn.app);
    const creds = conn.credentials && typeof conn.credentials === 'object' ? conn.credentials : {};
    const fields = am && am.credentialFields.length ? am.credentialFields : Object.keys(creds).map((k) => ({ key: k, label: k }));
    return fields.filter((f) => creds[f.key] != null && creds[f.key] !== '')
      .map((f) => (f.label || f.key) + ' ' + String(creds[f.key])).join(' · ');
  }
  function connLabel(conn) {
    const am = appMeta(conn.app);
    return conn.name || (am ? am.label : conn.app) || 'Connection';
  }
  function upsertConnection(conn) {
    const i = state.connections.findIndex((c) => c.id === conn.id);
    if (i >= 0) state.connections[i] = conn; else state.connections.push(conn);
  }
  async function loadConnections() {
    if (!hasApps()) return;
    try { state.connections = (await api('GET', '/api/connections')) || []; } catch (e) { fail(e); }
  }

  // ----- Apps page -----
  async function openApps(page) {
    if (!hasApps()) return;
    if (state.cur && state.saveState !== 'saved') await ensureSaved();
    closePopover();
    clearInterval(state.runsTimer);
    state.runsTimer = null;
    state.tab = 'editor';
    state.view = 'apps';
    state.appsPage = page || { mode: 'list' };
    if (location.hash !== '#/apps') history.replaceState(null, '', '#/apps');
    renderAll();
    await loadConnections();
    if (state.view === 'apps') renderAppsPage();
  }
  function setAppsPage(page) {
    state.appsPage = page;
    renderAppsPage();
    $('content').scrollTop = 0;
    const first = $('content').querySelector('.connect-form input, .app-opt');
    if (first && page.mode !== 'list') first.focus();
  }
  function renderAppsPage() {
    if (state.view !== 'apps') return;
    const content = $('content');
    clear(content);
    content.className = 'content content-apps';
    const pg = state.appsPage || { mode: 'list' };
    const page = h('div', { class: 'apps-page', 'data-mode': pg.mode });
    const am = pg.app ? appMeta(pg.app) : null;
    if (pg.mode === 'form' && am) {
      page.appendChild(h('div', { class: 'apps-head' },
        h('button', { type: 'button', class: 'btn btn-small btn-ghost back-btn', onclick: () => setAppsPage(pg.conn ? { mode: 'list' } : { mode: 'grid' }) }, '‹ Back'),
        h('div', { class: 'apps-titles' }, h('h1', { text: pg.conn ? 'Edit connection' : 'Connect ' + am.label }))));
      page.appendChild(h('div', { class: 'apps-form-card' }, connectForm(am, pg.conn || null, {
        onSaved: () => setAppsPage({ mode: 'list' }),
        onCancel: () => setAppsPage(pg.conn ? { mode: 'list' } : { mode: 'grid' }),
      })));
    } else if (pg.mode === 'grid') {
      page.appendChild(h('div', { class: 'apps-head' },
        h('button', { type: 'button', class: 'btn btn-small btn-ghost back-btn', onclick: () => setAppsPage({ mode: 'list' }) }, '‹ Back'),
        h('div', { class: 'apps-titles' }, h('h1', { text: 'Connect an app' }),
          h('p', { class: 'muted', text: 'Pick a service. You will paste an API key or webhook URL from your own account.' }))));
      const grid = h('div', { class: 'app-grid' });
      for (const a of state.meta.apps) {
        grid.appendChild(h('button', { type: 'button', class: 'app-opt', 'data-app': a.app, onclick: () => setAppsPage({ mode: 'form', app: a.app }) },
          appTile(a, 'lg'),
          h('span', { class: 'app-opt-text' }, h('strong', { text: a.label }), h('span', { text: a.description || '' }))));
      }
      page.appendChild(grid);
    } else {
      page.appendChild(h('div', { class: 'apps-head' },
        h('div', { class: 'apps-titles' }, h('h1', { text: 'Apps' }),
          h('p', { class: 'muted', text: 'Connect an account once, then use it in any workflow step.' })),
        h('button', { type: 'button', class: 'btn btn-primary', id: 'connect-app', onclick: () => setAppsPage({ mode: 'grid' }) }, '+ Connect an app')));
      if (!state.connections.length) {
        page.appendChild(h('div', { class: 'apps-empty' },
          h('p', { text: 'No apps connected yet.' }),
          h('p', { class: 'muted', text: 'Connect an app to send messages, create records and more from your workflows.' })));
      }
      const order = state.meta.apps.map((a) => a.app);
      for (const c of state.connections) if (!order.includes(c.app)) order.push(c.app);
      for (const app of order) {
        const conns = appConnections(app);
        if (!conns.length) continue;
        const a = appMeta(app) || { app, label: app, credentialFields: [] };
        const group = h('section', { class: 'conn-group', 'data-app': app },
          h('div', { class: 'conn-group-head' }, appTile(a, 'md'), h('strong', { text: a.label }),
            appMeta(app) ? h('button', { type: 'button', class: 'btn btn-small btn-ghost', onclick: () => setAppsPage({ mode: 'form', app }) }, '+ Add another') : null));
        for (const c of conns) group.appendChild(connectionRow(c, a));
        page.appendChild(group);
      }
    }
    content.appendChild(page);
  }
  function testMessage(r) {
    return r.ok ? (r.message || 'Connected') : 'Test failed' + (r.message ? ': ' + r.message : '');
  }
  function lastTestView(c, am) {
    const t = c.lastTest;
    if (!t) return h('div', { class: 'conn-test muted' }, am && am.canTest === false ? 'This app has no connection test' : 'Not tested yet');
    const at = t.at ? relTime(t.at) : '';
    return h('div', { class: 'conn-test ' + (t.ok ? 'conn-test-ok' : 'conn-test-err') },
      statusDot(t.ok ? 'success' : 'error', t.ok ? 'Test passed' : 'Test failed'),
      h('span', { class: 'conn-test-msg', text: testMessage(t) }),
      at ? h('span', { class: 'muted', title: new Date(t.at).toLocaleString(), text: '· ' + at }) : null);
  }
  function connectionRow(c, am) {
    const testing = state.connTesting.has(c.id);
    return h('div', { class: 'conn-row', 'data-conn': c.id },
      h('div', { class: 'conn-main' },
        h('div', { class: 'conn-name', text: connLabel(c) }),
        h('div', { class: 'conn-cred', text: maskedText(c) || 'No credentials stored' }),
        lastTestView(c, am)),
      h('div', { class: 'conn-actions' },
        am.canTest ? h('button', { type: 'button', class: 'btn btn-small', 'data-act': 'test', disabled: testing, onclick: () => testConnection(c) }, testing ? 'Testing…' : 'Test') : null,
        appMeta(c.app) ? h('button', { type: 'button', class: 'btn btn-small', 'data-act': 'edit', onclick: () => setAppsPage({ mode: 'form', app: c.app, conn: c }) }, 'Edit') : null,
        h('button', { type: 'button', class: 'btn btn-small btn-ghost btn-danger', 'data-act': 'delete', onclick: () => deleteConnection(c) }, 'Delete')));
  }
  async function runConnectionTest(conn) {
    let r;
    try { r = await api('POST', '/api/connections/' + enc(conn.id) + '/test', {}); } catch (e) { r = { ok: false, message: e.message }; }
    r = { ok: !!(r && r.ok), message: r && r.message ? String(r.message) : '' };
    conn.lastTest = { ok: r.ok, message: r.message, at: new Date().toISOString() };
    return r;
  }
  async function testConnection(c) {
    state.connTesting.add(c.id);
    renderAppsPage();
    const r = await runConnectionTest(c);
    state.connTesting.delete(c.id);
    toast(testMessage(r), r.ok ? 'info' : 'error');
    renderAppsPage();
  }
  async function deleteConnection(c) {
    if (!(await askConfirm('Delete the connection “' + connLabel(c) + '”? Steps can no longer use it.', 'Delete connection'))) return;
    try {
      await api('DELETE', '/api/connections/' + enc(c.id));
      state.connections = state.connections.filter((x) => x.id !== c.id);
      toast('Connection deleted');
    } catch (e) { fail(e); }
    renderAppsPage();
  }

  // ----- connect form (Apps page and inline in a step panel) -----
  function connectForm(am, existing, opts) {
    const values = {};
    const form = h('form', { class: 'connect-form', 'data-app': am.app, novalidate: true });
    form.appendChild(h('div', { class: 'connect-head' }, appTile(am, 'md'),
      h('div', { class: 'connect-titles' },
        h('strong', { text: existing ? connLabel(existing) : 'Connect ' + am.label }),
        am.description ? h('span', { class: 'muted small', text: am.description }) : null)));
    const inputs = {};
    for (const f of am.credentialFields) {
      const id = 'cred_' + f.key + '_' + (++pidSeq);
      const secret = f.kind === 'secret';
      const inp = h('input', {
        id, type: secret ? 'password' : 'text', 'data-cred': f.key, spellcheck: 'false',
        autocomplete: secret ? 'new-password' : 'off',
        placeholder: existing ? 'Leave blank to keep current' : (f.placeholder || ''),
        oninput: (e) => { values[f.key] = e.target.value; },
      });
      inputs[f.key] = inp;
      let control = inp;
      if (secret) {
        const name = f.label || f.key;
        const tog = h('button', { type: 'button', class: 'btn btn-small secret-toggle', 'aria-pressed': 'false', 'aria-label': 'Show ' + name, text: 'Show' });
        tog.addEventListener('click', () => {
          const show = inp.type === 'password';
          inp.type = show ? 'text' : 'password';
          tog.textContent = show ? 'Hide' : 'Show';
          tog.setAttribute('aria-pressed', show ? 'true' : 'false');
          tog.setAttribute('aria-label', (show ? 'Hide ' : 'Show ') + name);
        });
        control = h('div', { class: 'secret-row' }, inp, tog);
      }
      form.appendChild(h('div', { class: 'field', 'data-cred-field': f.key },
        h('label', { class: 'field-label', for: id, text: f.label || f.key }), control,
        f.help ? h('div', { class: 'help', text: f.help }) : null));
    }
    if (typeof am.helpUrl === 'string' && /^https?:\/\//i.test(am.helpUrl)) {
      form.appendChild(h('a', { class: 'help-link', href: am.helpUrl, target: '_blank', rel: 'noopener', text: 'Where do I find this?' }));
    }
    const nameId = 'conn_name_' + (++pidSeq);
    const nameIn = h('input', { id: nameId, type: 'text', 'data-conn-name': '', maxlength: 80, value: existing ? existing.name || '' : '', placeholder: 'e.g. My ' + am.label + ' account' });
    form.appendChild(h('div', { class: 'field' }, h('label', { class: 'field-label', for: nameId, text: 'Name (optional)' }), nameIn));
    const status = h('div', { class: 'connect-status', role: 'status' });
    const idle = am.canTest ? 'Save & test' : 'Save';
    const submit = h('button', { type: 'submit', class: 'btn btn-primary', 'data-act': 'save-connection', text: idle });
    const cancel = h('button', { type: 'button', class: 'btn', text: 'Cancel', onclick: () => { if (opts.onCancel) opts.onCancel(); } });
    form.appendChild(status);
    form.appendChild(h('div', { class: 'connect-actions' }, submit, cancel));
    const showError = (msg) => { clear(status); status.appendChild(h('div', { class: 'error-text', text: msg })); };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submit.disabled) return;
      const creds = {};
      for (const f of am.credentialFields) { const v = String(values[f.key] || '').trim(); if (v) creds[f.key] = v; }
      if (!existing) {
        const missing = am.credentialFields.filter((f) => !creds[f.key] && f.optional !== true && f.required !== false);
        if (missing.length) {
          showError('Fill in ' + missing.map((f) => f.label || f.key).join(', ') + '.');
          inputs[missing[0].key].focus();
          return;
        }
      }
      clear(status);
      submit.disabled = true;
      submit.textContent = 'Saving…';
      let conn;
      try {
        const body = {};
        const nm = nameIn.value.trim();
        if (nm || existing) body.name = nm;
        if (existing) {
          if (Object.keys(creds).length) body.credentials = creds;
          conn = await api('PUT', '/api/connections/' + enc(existing.id), body);
        } else {
          body.app = am.app;
          body.credentials = creds;
          conn = await api('POST', '/api/connections', body);
        }
      } catch (err) {
        submit.disabled = false;
        submit.textContent = idle;
        showError(err.message);
        return;
      }
      upsertConnection(conn);
      let result = null;
      if (am.canTest) {
        submit.textContent = 'Testing…';
        result = await runConnectionTest(conn);
      }
      if (!result) toast('Connection saved');
      else if (result.ok) toast(testMessage(result));
      else toast('Saved, but the test failed' + (result.message ? ': ' + result.message : ''), 'error');
      if (opts.onSaved) opts.onSaved(conn, result);
    });
    return form;
  }

  // ----- app step settings -----
  function renderAppStepPanel(panel, wf, st) {
    const idx = wf.steps.indexOf(st);
    const c = st.config;
    const am = appMeta(c.app);
    const act = actionMeta(am, c.action);
    const fallback = am ? am.label + ': ' + (act ? act.label : c.action) : 'App step';
    panel.appendChild(h('div', { class: 'panel-head' },
      appTile(am || { app: c.app, label: c.app || '?' }, 'md'),
      h('div', { class: 'panel-titles' },
        h('div', { class: 'panel-eyebrow', text: 'Step ' + (idx + 1) + ' · ' + (am ? am.label : 'App') }),
        h('div', { class: 'panel-title', text: st.name || fallback })),
      h('button', { type: 'button', class: 'icon-btn', title: 'Close (Esc)', 'aria-label': 'Close settings', onclick: () => select(null) }, icon('close', 16))));
    const body = h('div', { class: 'panel-body' });
    const nameIn = h('input', { type: 'text', value: st.name || '', id: 'step-name', maxlength: 120,
      oninput: (e) => { st.name = e.target.value; markDirty(); renderCanvas(); panel.querySelector('.panel-title').textContent = st.name || fallback; } });
    body.appendChild(h('label', { class: 'field' }, h('span', { class: 'field-label', text: 'Step name' }), nameIn));
    if (!am || !act) {
      body.appendChild(h('p', { class: 'note note-warn', text: 'Unknown app action “' + (c.app || '?') + ' / ' + (c.action || '?') + '”. The server may not support it.' }));
    } else {
      body.appendChild(h('p', { class: 'muted small' }, h('strong', { text: act.label }), act.description ? ' — ' + act.description : ''));
      if (actionBlocked(act)) {
        body.appendChild(h('p', { class: 'note note-warn server-only', text: SERVER_ONLY + ': ' + am.label + ' does not accept requests from a web page, so this step cannot run in the browser edition.' }));
      }
      body.appendChild(connectionField(st, am));
      body.appendChild(fieldsForm(act.fields, c, { pickers: true }));
    }
    body.appendChild(testSection(st, idx));
    panel.appendChild(body);
  }
  function connectionField(st, am) {
    const conns = appConnections(am.app);
    const cur = st.config.connectionId || '';
    const id = 'conn_' + (++pidSeq);
    const sel = h('select', { id, 'data-key': 'connectionId',
      onchange: (e) => { st.config.connectionId = e.target.value; markDirty(); renderCanvas(); } });
    if (!cur) sel.appendChild(h('option', { value: '', text: conns.length ? 'Choose a connection…' : 'No ' + am.label + ' connections yet' }));
    for (const c of conns) {
      const last4 = Object.values(c.credentials || {})[0];
      sel.appendChild(h('option', { value: c.id, text: connLabel(c) + (last4 ? ' (' + last4 + ')' : '') }));
    }
    if (cur && !conns.some((c) => c.id === cur)) sel.appendChild(h('option', { value: cur, text: 'Missing connection (deleted?)' }));
    sel.value = cur;
    const open = state.inlineConnect === st.id;
    const newBtn = h('button', { type: 'button', class: 'btn btn-small', id: 'new-connection', 'aria-expanded': open ? 'true' : 'false',
      onclick: () => {
        state.inlineConnect = open ? null : st.id;
        renderPanel();
        const first = $('panel').querySelector(open ? '#new-connection' : '.inline-connect input');
        if (first) first.focus();
      } }, '+ New connection');
    const field = h('div', { class: 'field', 'data-field': 'connectionId' },
      h('label', { class: 'field-label', for: id, text: am.label + ' connection' }),
      h('div', { class: 'conn-pick' }, sel, newBtn));
    if (!cur && !open) field.appendChild(h('div', { class: 'help', text: conns.length ? 'Pick the account this step uses.' : 'Connect your ' + am.label + ' account to use this step.' }));
    if (open) {
      field.appendChild(h('div', { class: 'inline-connect' }, connectForm(am, null, {
        onSaved: (conn) => {
          state.inlineConnect = null;
          st.config.connectionId = conn.id;
          markDirty();
          renderCanvas();
          renderPanel();
        },
        onCancel: () => { state.inlineConnect = null; renderPanel(); },
      })));
    }
    return field;
  }

  // ---------- generic form ----------
  // showIf: { field, in: [...] } | { field, equals } | { field, value } | { field, notIn: [...] }
  function fieldVisible(f, cfg) {
    const c = f.showIf;
    if (!c || typeof c !== 'object' || !c.field) return true;
    const v = cfg[c.field];
    const sv = v == null ? '' : String(v);
    if (Array.isArray(c.in)) return c.in.map(String).includes(sv);
    if (Array.isArray(c.notIn)) return !c.notIn.map(String).includes(sv);
    if ('equals' in c) return sv === String(c.equals);
    if ('value' in c) return sv === String(c.value);
    return true;
  }
  function fieldsForm(fields, cfg, opts) {
    const form = h('div', { class: 'form' });
    const keys = new Set(fields.map((f) => f.key));
    const applyShowIf = () => {
      for (const f of fields) {
        const el = form.querySelector('[data-field="' + CSS.escape(f.key) + '"]');
        if (el) el.hidden = !fieldVisible(f, cfg);
      }
    };
    for (const f of fields) {
      const id = 'f_' + f.key + '_' + (++pidSeq);
      let label = h('label', { class: 'field-label', for: id, text: f.label || f.key });
      const help = f.help ? h('div', { class: 'help', text: f.help }) : null;
      const update = (v) => { cfg[f.key] = v; markDirty(); renderCanvas(); applyShowIf(); };
      let control;
      switch (f.kind) {
        case 'textarea': {
          const ta = h('textarea', { id, rows: 4, placeholder: f.placeholder || '', value: cfg[f.key] == null ? '' : String(cfg[f.key]), 'data-key': f.key,
            oninput: (e) => update(e.target.value) });
          control = opts.pickers ? withPicker(ta) : ta;
          break;
        }
        case 'number': {
          control = h('input', { id, type: 'number', placeholder: f.placeholder || '', value: cfg[f.key] == null ? '' : String(cfg[f.key]), 'data-key': f.key,
            min: f.min, max: f.max, step: f.step,
            oninput: (e) => { const v = e.target.value; update(v === '' ? '' : (isNaN(Number(v)) ? v : Number(v))); } });
          break;
        }
        case 'select': {
          const options = optList(f.options);
          const curV = cfg[f.key] == null ? '' : String(cfg[f.key]);
          const sel = h('select', { id, 'data-key': f.key, onchange: (e) => update(e.target.value) },
            options.map((o) => h('option', { value: o.value, text: o.label })));
          if (curV && !options.some((o) => o.value === curV)) sel.appendChild(h('option', { value: curV, text: curV }));
          sel.value = curV || (options[0] ? options[0].value : '');
          control = sel;
          break;
        }
        case 'checkbox': {
          const cb = h('input', { id, type: 'checkbox', checked: !!cfg[f.key], 'data-key': f.key, onchange: (e) => update(e.target.checked) });
          form.appendChild(h('div', { class: 'field field-check', 'data-field': f.key }, h('label', { class: 'check' }, cb, h('span', { text: f.label || f.key })), help));
          continue;
        }
        case 'keyvalue': {
          if (!Array.isArray(cfg[f.key])) cfg[f.key] = [];
          control = keyValueEditor(cfg[f.key], f, opts);
          label = h('div', { class: 'field-label', text: f.label || f.key });
          break;
        }
        case 'conditions': {
          if (!Array.isArray(cfg[f.key])) cfg[f.key] = [];
          control = conditionsEditor(cfg, f, opts, !keys.has('match'));
          label = h('div', { class: 'field-label', text: f.label || f.key });
          break;
        }
        default: {
          const inp = h('input', { id, type: 'text', placeholder: f.placeholder || '', value: cfg[f.key] == null ? '' : String(cfg[f.key]), 'data-key': f.key,
            oninput: (e) => update(e.target.value) });
          control = opts.pickers ? withPicker(inp) : inp;
        }
      }
      form.appendChild(h('div', { class: 'field', 'data-field': f.key }, label, control, help));
    }
    applyShowIf();
    return form;
  }
  function keyValueEditor(rows, f, opts) {
    const wrap = h('div', { class: 'rows', 'data-key': f.key });
    function draw() {
      clear(wrap);
      rows.forEach((row, i) => {
        const k = h('input', { type: 'text', class: 'kv-key', placeholder: f.placeholder || 'key', value: row.key || '', 'aria-label': 'Key ' + (i + 1),
          oninput: (e) => { row.key = e.target.value; markDirty(); renderCanvas(); } });
        const v = h('input', { type: 'text', class: 'kv-value', placeholder: f.valuePlaceholder || 'value', value: row.value == null ? '' : String(row.value), 'aria-label': 'Value ' + (i + 1),
          oninput: (e) => { row.value = e.target.value; markDirty(); renderCanvas(); } });
        wrap.appendChild(h('div', { class: 'row kv-row' }, k, opts.pickers ? withPicker(v) : v,
          h('button', { type: 'button', class: 'icon-btn icon-danger', title: 'Remove row', 'aria-label': 'Remove row ' + (i + 1),
            onclick: () => { rows.splice(i, 1); markDirty(); renderCanvas(); draw(); } }, icon('close', 14))));
      });
      wrap.appendChild(h('button', { type: 'button', class: 'btn btn-small btn-ghost add-row', onclick: () => { rows.push({ key: '', value: '' }); markDirty(); draw(); const ins = wrap.querySelectorAll('.kv-key'); if (ins.length) ins[ins.length - 1].focus(); } },
        icon('plus', 14), ' Add row'));
    }
    draw();
    return wrap;
  }
  const DEFAULT_OPS = ['equals', 'not_equals', 'contains', 'not_contains', 'starts_with', 'gt', 'lt', 'exists', 'not_exists'];
  const OP_LABELS = { equals: 'equals', not_equals: 'does not equal', contains: 'contains', not_contains: 'does not contain', starts_with: 'starts with', gt: 'is greater than', lt: 'is less than', exists: 'exists', not_exists: 'does not exist' };
  function conditionsEditor(cfg, f, opts, ownMatch) {
    const rows = cfg[f.key];
    const src = (f.ops && f.ops.length) ? f.ops : (f.options && f.options.length) ? f.options
      : (state.meta.filterOps && state.meta.filterOps.length) ? state.meta.filterOps : DEFAULT_OPS;
    const ops = optList(src).map((o) => ({ value: o.value, label: o.label && o.label !== humanize(o.value) ? o.label : (OP_LABELS[o.value] || o.label) }));
    const unary = Array.isArray(f.unaryOps) ? f.unaryOps.map(String) : ['exists', 'not_exists'];
    const wrap = h('div', { class: 'conds', 'data-key': f.key });
    function draw() {
      clear(wrap);
      if (ownMatch) {
        if (cfg.match !== 'any') cfg.match = 'all';
        wrap.appendChild(h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Match' },
          h('span', { class: 'seg-label', text: 'Continue if' }),
          ['all', 'any'].map((mv) => h('button', { type: 'button', role: 'radio', class: 'seg-btn' + (cfg.match === mv ? ' on' : ''), 'aria-checked': cfg.match === mv ? 'true' : 'false', 'data-match': mv,
            onclick: () => { cfg.match = mv; markDirty(); renderCanvas(); draw(); } }, mv === 'all' ? 'all match' : 'any matches'))));
      }
      rows.forEach((row, i) => {
        const left = h('input', { type: 'text', class: 'cond-left', placeholder: f.placeholder || 'value or {{variable}}', value: row.left == null ? '' : String(row.left), 'aria-label': 'Condition ' + (i + 1) + ' left',
          oninput: (e) => { row.left = e.target.value; markDirty(); renderCanvas(); } });
        const noRight = unary.includes(row.op);
        const right = h('input', { type: 'text', class: 'cond-right', placeholder: 'compare to', value: row.right == null ? '' : String(row.right), 'aria-label': 'Condition ' + (i + 1) + ' right',
          oninput: (e) => { row.right = e.target.value; markDirty(); renderCanvas(); } });
        const op = h('select', { class: 'cond-op', 'aria-label': 'Condition ' + (i + 1) + ' operator',
          onchange: (e) => { row.op = e.target.value; markDirty(); renderCanvas(); draw(); } }, ops.map((o) => h('option', { value: o.value, text: o.label })));
        op.value = row.op || ops[0].value;
        if (!row.op) row.op = op.value;
        wrap.appendChild(h('div', { class: 'cond' },
          i > 0 ? h('div', { class: 'cond-join', text: cfg.match === 'any' ? 'or' : 'and' }) : null,
          h('div', { class: 'cond-box' },
            opts.pickers ? withPicker(left) : left,
            h('div', { class: 'row' }, op,
              h('button', { type: 'button', class: 'icon-btn icon-danger', title: 'Remove condition', 'aria-label': 'Remove condition ' + (i + 1),
                onclick: () => { rows.splice(i, 1); markDirty(); renderCanvas(); draw(); } }, icon('close', 14))),
            noRight ? null : (opts.pickers ? withPicker(right) : right))));
      });
      wrap.appendChild(h('button', { type: 'button', class: 'btn btn-small btn-ghost add-row', onclick: () => { rows.push({ left: '', op: ops[0].value, right: '' }); markDirty(); renderCanvas(); draw(); } },
        icon('plus', 14), ' Add condition'));
    }
    draw();
    return wrap;
  }

  // ---------- JSON views ----------
  function jsonBlock(title, value, open) {
    const pre = h('pre', { class: 'json', text: value === undefined ? 'undefined' : JSON.stringify(value, null, 2) });
    return h('details', { class: 'json-block', open: open !== false }, h('summary', { text: title }), pre);
  }
  function statusPill(status) { return h('span', { class: 'pill pill-' + (status || 'none'), text: status || 'unknown' }); }
  function stepResultView(step, run, inline) {
    const box = h('div', { class: 'result result-' + (step ? step.status : 'none') });
    if (!step) {
      box.appendChild(h('p', { class: 'muted', text: 'The step did not run' + (run ? ' (run ' + run.status + ').' : '.') }));
      return box;
    }
    box.appendChild(h('div', { class: 'result-head' }, statusPill(step.status), h('span', { class: 'muted small', text: (step.ms != null ? step.ms + ' ms' : '') })));
    if (step.error) box.appendChild(h('div', { class: 'error-text', text: step.error }));
    if (step.output !== undefined && step.output !== null) box.appendChild(jsonBlock('Output', step.output, true));
    if (step.input !== undefined && step.input !== null) box.appendChild(jsonBlock('Input (variables filled in)', step.input, !inline));
    return box;
  }

  // ---------- test / run ----------
  async function testStep(st) {
    const wf = state.cur;
    if (!(await ensureSaved())) return;
    state.testing = st.id;
    renderPanel();
    try {
      const run = await api('POST', '/api/workflows/' + encodeURIComponent(wf.id) + '/test-step/' + encodeURIComponent(st.id), {});
      if (state.cur !== wf) return;
      const step = (run.steps || []).find((s) => s.stepId === st.id) || null;
      state.testResults[st.id] = { run, step };
      if (run.trigger && run.trigger.payload !== undefined) wf.sample = run.trigger.payload;
      absorbRun(run);
      state.runs.unshift(run);
      if (step && step.status === 'error') toast('Step ' + (wf.steps.indexOf(st) + 1) + ' failed: ' + (step.error || 'error'), 'error');
    } catch (e) { fail(e); }
    finally {
      state.testing = null;
      if (state.cur === wf) { renderCanvas(); renderPanel(); renderSidebar(); }
    }
  }
  async function runNow() {
    const wf = state.cur;
    if (!wf) return;
    if (!(await ensureSaved())) return;
    const btn = $('run-btn');
    btn.disabled = true;
    btn.textContent = 'Running…';
    try {
      const run = await api('POST', '/api/workflows/' + encodeURIComponent(wf.id) + '/run', {});
      if (state.cur !== wf) return;
      if (run.trigger && run.trigger.payload !== undefined) wf.sample = run.trigger.payload;
      absorbRun(run);
      toast('Run finished: ' + run.status, run.status === 'error' ? 'error' : 'info');
      state.selectedRunId = run.id;
      state.runDetail = run;
      const entry = state.workflows.find((w) => w.id === wf.id);
      if (entry) entry.lastRun = { id: run.id, status: run.status, startedAt: run.startedAt };
      setTab('runs');
    } catch (e) { fail(e); }
    finally { btn.disabled = false; btn.textContent = 'Run now'; }
  }

  // ---------- runs tab ----------
  function setTab(tab) {
    state.tab = tab;
    clearInterval(state.runsTimer);
    state.runsTimer = null;
    if (tab === 'runs') {
      state.runsTimer = setInterval(() => { if (!document.hidden) refreshRuns(true); }, 5000);
      renderRuns();
      refreshRuns();
    } else {
      renderCanvas();
    }
    renderHeader();
    renderSidebar();
    renderPanel();
  }
  async function refreshRuns(quiet) {
    const wf = state.cur;
    if (!wf) return;
    try {
      const runs = await api('GET', '/api/runs?workflowId=' + encodeURIComponent(wf.id) + '&limit=50');
      if (state.cur !== wf) return;
      state.runs = runs || [];
      absorbRuns(state.runs);
      if (state.selectedRunId) {
        const listed = state.runs.find((r) => r.id === state.selectedRunId);
        if (listed && listed.steps) state.runDetail = listed;
        else if (!state.runDetail || state.runDetail.id !== state.selectedRunId || state.runDetail.status === 'running') {
          state.runDetail = await api('GET', '/api/runs/' + encodeURIComponent(state.selectedRunId));
        }
      }
      const entry = state.workflows.find((w) => w.id === wf.id);
      if (entry && state.runs[0]) entry.lastRun = { id: state.runs[0].id, status: state.runs[0].status, startedAt: state.runs[0].startedAt };
      if (state.tab === 'runs') { renderRuns(); renderSidebar(); }
    } catch (e) { if (!quiet) fail(e); }
  }
  function relTime(iso) {
    const t = Date.parse(iso);
    if (!t) return '';
    const s = Math.round((Date.now() - t) / 1000);
    if (s < 10) return 'just now';
    if (s < 60) return s + ' s ago';
    const m = Math.round(s / 60);
    if (m < 60) return m + ' min ago';
    const hr = Math.round(m / 60);
    if (hr < 24) return hr + ' h ago';
    const d = Math.round(hr / 24);
    return d < 30 ? d + ' d ago' : new Date(t).toLocaleDateString();
  }
  function duration(run) {
    const a = Date.parse(run.startedAt), b = Date.parse(run.finishedAt);
    if (!a || !b) return run.status === 'running' ? '…' : '';
    const ms = b - a;
    return ms < 1000 ? ms + ' ms' : (ms / 1000).toFixed(1) + ' s';
  }
  function renderRuns() {
    const content = $('content');
    clear(content);
    content.className = 'content content-runs';
    const listCol = h('div', { class: 'runs-list' },
      h('div', { class: 'runs-head' }, h('strong', { text: 'Runs' }),
        h('span', { class: 'muted small', text: 'auto-refresh 5 s' }),
        h('button', { type: 'button', class: 'btn btn-small', id: 'runs-refresh', onclick: () => refreshRuns() }, icon('refresh', 14), ' Refresh')));
    if (!state.runs.length) {
      listCol.appendChild(h('div', { class: 'runs-empty' }, h('p', { text: 'No runs yet.' }), h('p', { class: 'muted', text: 'Use Run now, test a step, or fire the trigger.' })));
    }
    const ul = h('ul', { class: 'run-items' });
    for (const r of state.runs) {
      const on = r.id === state.selectedRunId;
      ul.appendChild(h('li', null, h('button', { type: 'button', class: 'run-item' + (on ? ' active' : ''), 'data-run': r.id,
        onclick: () => openRun(r.id) },
        statusDot(r.status, r.status),
        h('span', { class: 'run-status', text: r.status }),
        r.test ? h('span', { class: 'badge-test', text: 'test' }) : null,
        h('span', { class: 'run-time', title: new Date(r.startedAt).toLocaleString(), text: relTime(r.startedAt) }),
        h('span', { class: 'run-dur', text: duration(r) }))));
    }
    listCol.appendChild(ul);
    const detail = h('div', { class: 'run-detail' });
    const run = state.runDetail && state.runDetail.id === state.selectedRunId ? state.runDetail : null;
    if (!run) {
      detail.appendChild(h('div', { class: 'runs-empty' }, h('p', { class: 'muted', text: state.runs.length ? 'Select a run to see what each step did.' : '' })));
    } else {
      detail.appendChild(h('div', { class: 'detail-head' },
        statusPill(run.status), run.test ? h('span', { class: 'badge-test', text: 'test' }) : null,
        h('span', { class: 'muted small', text: new Date(run.startedAt).toLocaleString() + ' · ' + duration(run) }),
        h('code', { class: 'muted small run-id', text: run.id })));
      detail.appendChild(h('div', { class: 'detail-step' },
        h('div', { class: 'detail-step-head' }, h('span', { class: 'card-icon icon-' + (run.trigger && run.trigger.type) }, icon(run.trigger && run.trigger.type, 16)),
          h('strong', { text: 'Trigger' }), h('span', { class: 'muted small', text: run.trigger ? run.trigger.type : '' })),
        jsonBlock('Payload', run.trigger ? run.trigger.payload : null, false)));
      for (const s of run.steps || []) {
        const box = h('div', { class: 'detail-step', 'data-step': s.stepId },
          h('div', { class: 'detail-step-head' },
            s.type === 'app' && hasApps() ? appTile(appMeta(s.input && s.input.app) || { label: (s.input && s.input.app) || '?' }, 'sm')
              : h('span', { class: 'card-icon icon-' + s.type }, icon(s.type, 16)),
            h('strong', { text: s.index + '. ' + (s.name || s.type) }),
            statusPill(s.status),
            h('span', { class: 'muted small', text: s.status === 'skipped' ? '' : (s.ms != null ? s.ms + ' ms' : '') })));
        if (s.error) box.appendChild(h('div', { class: 'error-text', text: s.error }));
        if (s.input != null) box.appendChild(jsonBlock('Input', s.input, false));
        if (s.output != null) box.appendChild(jsonBlock('Output', s.output, true));
        detail.appendChild(box);
      }
    }
    content.appendChild(h('div', { class: 'runs' }, listCol, detail));
  }
  async function openRun(id) {
    state.selectedRunId = id;
    const listed = state.runs.find((r) => r.id === id);
    if (listed && listed.steps) { state.runDetail = listed; renderRuns(); return; }
    try { state.runDetail = await api('GET', '/api/runs/' + encodeURIComponent(id)); renderRuns(); } catch (e) { fail(e); }
  }

  // ---------- global events ----------
  function wire() {
    $('logo').appendChild(logoMark(28));
    $('new-wf').addEventListener('click', createWorkflow);
    $('nav-apps').insertBefore(icon('app', 17), $('nav-apps').firstChild);
    $('nav-apps').addEventListener('click', () => openApps());
    $('wf-name').addEventListener('input', (e) => { if (!state.cur) return; state.cur.name = e.target.value; markDirty(); renderSidebar(); });
    $('wf-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
    $('wf-enabled').addEventListener('click', () => { if (state.cur) setEnabled(!state.cur.enabled); });
    $('save-btn').addEventListener('click', () => { if (state.cur) { state.editVersion++; save().then(() => toast('Saved'), () => {}); } });
    $('run-btn').addEventListener('click', runNow);
    $('delete-wf').addEventListener('click', deleteWorkflow);
    $('tab-editor').addEventListener('click', () => setTab('editor'));
    $('tab-runs').addEventListener('click', () => setTab('runs'));
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        if (state.cur) { if (state.saveState !== 'saved') save().catch(() => {}); else toast('Already saved'); }
      } else if (e.key === 'Escape') {
        if (popover) { closePopover(); return; }
        if (state.selected) select(null);
      }
    });
    window.addEventListener('beforeunload', (e) => {
      if (state.saveState === 'unsaved' || state.saveState === 'saving' || state.saveState === 'error') { e.preventDefault(); e.returnValue = ''; }
    });
    window.addEventListener('resize', closePopover);
    $('content').addEventListener('scroll', closePopover, true);
    $('panel').addEventListener('scroll', closePopover);
  }

  async function init() {
    wire();
    try {
      const meta = await api('GET', '/api/meta');
      state.meta = { triggers: (meta && meta.triggers) || [], steps: (meta && meta.steps) || [], filterOps: (meta && meta.filterOps) || null };
      state.meta.triggers.forEach((t) => { t.fields = t.fields || []; });
      state.meta.steps.forEach((t) => { t.fields = t.fields || []; });
      state.meta.apps = Array.isArray(meta && meta.apps) ? meta.apps.filter((a) => a && a.app) : null;
      (state.meta.apps || []).forEach((a) => {
        a.label = a.label || a.app;
        a.credentialFields = Array.isArray(a.credentialFields) ? a.credentialFields : [];
        a.actions = (Array.isArray(a.actions) ? a.actions : []).filter((x) => x && x.action);
        a.actions.forEach((x) => { x.fields = Array.isArray(x.fields) ? x.fields : []; });
      });
      await Promise.all([loadWorkflows(), loadConnections()]);
    } catch (e) { fail(e); }
    if (/^#\/apps/.test(location.hash) && hasApps()) { await openApps(); return; }
    const m = location.hash.match(/^#\/wf\/([\w-]+)/);
    const id = m && state.workflows.some((w) => w.id === m[1]) ? m[1] : (state.workflows[0] && state.workflows[0].id);
    if (id) await openWorkflow(id);
    else renderAll();
  }
  init();
})();
