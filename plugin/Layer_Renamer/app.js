(function () {
  'use strict';

  // ---- Python 2.7 snippets that run INSIDE Designer (via /api/session/python/execute).
  // Each is a function body: `return` hands a JSON value back as `returnValue`.
  const HELPERS = String.raw`
import json
opts = json.loads(OPTS)

def collect(sl, out):
    # Flatten group layers into the real (leaf) layers.
    if hasattr(sl, 'layers'):
        for child in sl.layers:
            collect(child, out)
    else:
        out.append(sl)

def attrs(o):
    try:
        return dir(o)
    except:
        return []

def suffix_parts(mod):
    # Optional extras taken from the module's mapping: (screen text, mapping type).
    screen = None
    mtype = None
    if not (opts.get('add_screen') or opts.get('add_type')):
        return (None, None)
    if 'mapping' not in attrs(mod):
        return (None, None)
    mp = mod.mapping
    if mp is None:
        return (None, None)
    mnames = attrs(mp)
    if opts.get('add_type'):
        t = None
        if 'projectionObject' in mnames:
            po = mp.projectionObject
            if po is not None:
                t = type(po).__name__
        if not t or t == 'ProjectionObject':
            t = type(mp).__name__
        for suffix in ('ProjectionObject', 'Projection'):
            if t.endswith(suffix) and len(t) > len(suffix):
                t = t[:-len(suffix)]
        mtype = t
    if opts.get('add_screen') and 'screens' in mnames:
        names = []
        for sc in list(mp.screens):
            if 'description' in attrs(sc):
                names.append(str(sc.description))
        if len(names) == 1 or (names and len(names) <= 3):
            screen = ' + '.join(names)
        elif names:
            screen = '%d screens' % len(names)
    return (screen, mtype)

def inspect_layer(layer):
    # Returns (is_content, new_name). A "content" layer is one whose module has a
    # video/clip slot (video and image players). Effects, lights, etc. are not.
    # Designer raises hard errors on missing attributes, so check dir() first.
    try:
        mod = guisystem.player.playHead.getModuleForLayer(layer)
    except:
        return (False, None)
    if mod is None:
        return (False, None)
    names = attrs(mod)
    is_content = False
    for attr in ('video', 'clip'):
        if attr not in names:
            continue
        is_content = True
        res = getattr(mod, attr)
        if res is None or 'path' not in attrs(res):
            continue
        n = res.path.filenameAndExtension
        if not n:
            continue
        if n.lower().endswith('.apx'):
            n = n[:-4]
        if not opts.get('keep_ext'):
            i = n.rfind('.')
            if i > 0 and 1 <= len(n) - i - 1 <= 5:
                n = n[:i]
        screen, mtype = suffix_parts(mod)
        parts = [n]
        if screen:
            parts.append(screen)
        if mtype:
            parts.append(mtype)
        return (True, opts.get('sep', ' - ').join(parts))
    return (is_content, None)

def rename_layers(layers):
    renamed = []
    empty = []
    ignored = 0
    content = 0
    for l in layers:
        is_content, n = inspect_layer(l)
        if not is_content:
            ignored += 1
            continue
        content += 1
        if not n:
            empty.append(l.name)
            continue
        if l.name != n:
            old = l.name
            l.name = n
            renamed.append([old, n])
    return {'count': content, 'ignored': ignored, 'renamed': renamed, 'empty': empty}
`;

  const RENAME_SELECTED = HELPERS + String.raw`
layers = []
for s in list(guisystem.selectedLayers):
    collect(s, layers)
return rename_layers(layers)
`;

  const RENAME_ALL = HELPERS + String.raw`
layers = []
for s in guisystem.track.layers:
    collect(s, layers)
return rename_layers(layers)
`;

  // Auto mode: rename layers whose uid is not in SEEN yet. Layers with no media
  // yet are left unseen so they are retried on the next scan.
  const AUTO_SCAN = HELPERS + String.raw`
import traceback
def scan():
    seen = set(json.loads(SEEN))
    layers = []
    for s in guisystem.track.layers:
        collect(s, layers)
    uids = []
    renamed = []
    for l in layers:
        uid = str(l.uid)
        if opts.get('baseline') or uid in seen:
            uids.append(uid)
            continue
        is_content, n = inspect_layer(l)
        if not is_content:
            uids.append(uid)    # not a content layer: never touch it
            continue
        if not n:
            continue            # content layer with no clip yet: retry next scan
        if l.name != n:
            old = l.name
            l.name = n
            renamed.append([old, n])
        uids.append(uid)
    return {'uids': uids, 'renamed': renamed}
try:
    return scan()
except Exception:
    return {'error': traceback.format_exc()}
`;

  const PROBE = String.raw`
sel = list(guisystem.selectedLayers)
info = []
for s in sel:
    d = {'type': type(s).__name__, 'name': s.name}
    try:
        mod = guisystem.player.playHead.getModuleForLayer(s)
    except:
        mod = None
    if mod is None:
        d['module'] = None
    else:
        d['module'] = type(mod).__name__
        names = dir(mod)
        d['media_related_attributes'] = [n for n in names if any(k in n.lower() for k in ('video', 'clip', 'file', 'image', 'media', 'source'))]
        for attr in ('video', 'clip'):
            if attr not in names:
                continue
            res = getattr(mod, attr)
            if res is None:
                d[attr] = None
            elif 'path' in dir(res):
                d[attr] = {'type': type(res).__name__, 'path': str(res.path),
                           'filenameAndExtension': res.path.filenameAndExtension,
                           'filename': res.path.filename}
            else:
                d[attr] = {'type': type(res).__name__, 'attributes': [n for n in dir(res) if not n.startswith('_')][:60]}
        if 'mapping' in names:
            mp = mod.mapping
            if mp is None:
                d['mapping'] = None
            else:
                mn = dir(mp)
                md = {'type': type(mp).__name__}
                if 'description' in mn:
                    md['description'] = str(mp.description)
                if 'projectionObject' in mn:
                    po = mp.projectionObject
                    md['projectionObject'] = None if po is None else type(po).__name__
                if 'screens' in mn:
                    md['screens'] = [[type(sc).__name__, str(sc.description) if 'description' in dir(sc) else None] for sc in list(mp.screens)]
                d['mapping'] = md
    info.append(d)
return {'selected': len(sel), 'layers': info}
`;

  // ---- Designer bridge (same endpoint the plugin framework documents).
  const raw = new URLSearchParams(location.search).get('director') || location.host || 'localhost';
  const base = new URL(/^https?:\/\//i.test(raw) ? raw : 'http://' + raw);

  async function execute(script, vars) {
    const q = (v) => JSON.stringify(JSON.stringify(v)).slice(1, -1).replace(/'/g, "\\'");
    let header = '';
    for (const k of Object.keys(vars || {})) header += `${k} = '${q(vars[k])}'\n`;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 15000);
    try {
      const res = await fetch(new URL('/api/session/python/execute', base), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ moduleName: '', script: header + script }),
        signal: ctl.signal,
      });
      if (!res.ok) {
        let body = '';
        try { body = (await res.text()).slice(0, 600); } catch (_) {}
        throw new Error('Designer HTTP ' + res.status + (body ? ': ' + body : ''));
      }
      const data = await res.json();
      if (data.status && data.status.code !== 0) {
        throw new Error((data.status.message || 'Script failed') + (data.pythonLog ? ' ' + data.pythonLog : ''));
      }
      return typeof data.returnValue === 'string' ? JSON.parse(data.returnValue) : data.returnValue;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('Designer did not answer in time');
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- UI
  const $ = (id) => document.getElementById(id);
  const logEl = $('log');
  function log(text, cls) {
    const li = document.createElement('li');
    li.textContent = new Date().toLocaleTimeString() + '  ' + text;
    if (cls) li.className = cls;
    logEl.prepend(li);
    while (logEl.children.length > 200) logEl.lastChild.remove();
    // One-line status that stays visible while the panel is collapsed.
    const last = $('last');
    last.textContent = text.split('\n')[0];
    last.title = text;
    last.className = 'last ' + (cls || 'dim');
  }

  // ---- Collapse / expand (remembered between sessions; starts collapsed)
  function setCompact(compact, resize) {
    document.body.classList.toggle('compact', compact);
    $('toggle').textContent = compact ? '▸ More' : '▾ Less';
    $('toggle').setAttribute('aria-expanded', String(!compact));
    try { localStorage.setItem('layerRenamerCompact', compact ? '1' : '0'); } catch (_) {}
    // Best effort: some embedded browsers let a page resize its own window.
    if (resize) { try { window.resizeTo(compact ? 360 : 520, compact ? 150 : 520); } catch (_) {} }
  }
  $('toggle').addEventListener('click', () => setCompact(!document.body.classList.contains('compact'), true));
  let startCompact = true;
  try { startCompact = localStorage.getItem('layerRenamerCompact') !== '0'; } catch (_) {}
  setCompact(startCompact);
  function setConn(ok, text) {
    const c = $('conn');
    c.textContent = text;
    c.className = 'pill ' + (ok ? 'ok' : 'bad');
  }

  let busy = false;
  async function guarded(fn) {
    if (busy) return;
    busy = true;
    try { await fn(); } finally { busy = false; }
  }
  const opts = () => ({
    keep_ext: $('keepExt').checked,
    add_screen: $('addScreen').checked,
    add_type: $('addType').checked,
    sep: $('sep').value || ' - ',
  });

  // Remember the naming options between sessions.
  const SAVED = ['keepExt', 'addScreen', 'addType', 'sep'];
  try {
    const saved = JSON.parse(localStorage.getItem('layerRenamerOpts') || '{}');
    for (const id of SAVED) {
      if (!(id in saved)) continue;
      if (id === 'sep') $(id).value = saved[id]; else $(id).checked = !!saved[id];
    }
  } catch (_) {}
  for (const id of SAVED) {
    $(id).addEventListener('change', () => {
      try {
        const o = {};
        for (const k of SAVED) o[k] = k === 'sep' ? $(k).value : $(k).checked;
        localStorage.setItem('layerRenamerOpts', JSON.stringify(o));
      } catch (_) {}
    });
  }

  function report(r, what) {
    setConn(true, 'Connected');
    // The last line logged is what the collapsed view shows, so log the summary last.
    if (r.ignored) log(r.ignored + ' non-content layer(s) ignored.', 'dim');
    for (const [from, to] of r.renamed) log('"' + from + '"  →  "' + to + '"', 'ok');
    if (r.empty.length) log('No clip loaded (left as is): ' + r.empty.join(', '), 'dim');
    if (r.renamed.length) log(what + ': renamed ' + r.renamed.length + ' layer(s).', 'ok');
    else if (!r.count) log(what + ': no content layers found.', 'dim');
    else if (!r.empty.length) log(what + ': already named correctly.', 'dim');
  }

  async function renameCmd(script, what) {
    await guarded(async () => {
      try { report(await execute(script, { OPTS: opts() }), what); }
      catch (e) { setConn(false, 'Error'); log(e.message, 'bad'); }
    });
  }

  $('renameSelected').addEventListener('click', () => renameCmd(RENAME_SELECTED, 'Selected'));
  $('renameAll').addEventListener('click', () => renameCmd(RENAME_ALL, 'All layers'));
  $('clear').addEventListener('click', () => { logEl.textContent = ''; });
  $('probe').addEventListener('click', () => guarded(async () => {
    try {
      const r = await execute(PROBE, {});
      setConn(true, 'Connected');
      log('Diagnose: ' + r.selected + ' layer(s) selected\n' + JSON.stringify(r.layers, null, 2));
    } catch (e) { setConn(false, 'Error'); log(e.message, 'bad'); }
  }));

  // ---- Auto-rename (polling)
  let seen = null;          // null = baseline not taken yet
  let timer = null;
  let failures = 0;

  async function scan() {
    await guarded(async () => {
      try {
        const baseline = seen === null;
        const r = await execute(AUTO_SCAN, { OPTS: Object.assign(opts(), { baseline }), SEEN: seen ? Array.from(seen) : [] });
        if (r.error) throw new Error('Auto scan failed in Designer:\n' + r.error);
        seen = new Set(r.uids);
        setConn(true, 'Connected');
        failures = 0;
        for (const [from, to] of r.renamed) log('auto: "' + from + '"  →  "' + to + '"', 'ok');
      } catch (e) {
        setConn(false, 'Error');
        log(e.message, 'bad');
        if (++failures >= 3) {      // don't keep hammering Designer with a failing script
          $('auto').checked = false;
          applyAuto();
          log('Auto-rename switched off after 3 failures. Tick it to retry.', 'bad');
        }
      }
    });
  }

  function applyAuto() {
    clearInterval(timer);
    timer = null;
    if (!$('auto').checked) { seen = null; return; }
    const s = Math.min(60, Math.max(1, Number($('interval').value) || 3));
    scan();                                   // first scan records existing layers
    timer = setInterval(scan, s * 1000);
  }
  $('auto').addEventListener('change', applyAuto);
  $('interval').addEventListener('change', applyAuto);
  applyAuto();
})();
