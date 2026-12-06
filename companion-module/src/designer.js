// Talks to Disguise Designer's Python execution endpoint:
//   POST http://<host>:<port>/api/session/python/execute  { moduleName, script }
// The scripts below run INSIDE Designer (Python 2.7 syntax). Each is a function
// body: `return` hands a JSON-serialisable value back as `returnValue`.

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
`

export const RENAME_SELECTED =
	HELPERS +
	String.raw`
layers = []
for s in list(guisystem.selectedLayers):
    collect(s, layers)
return rename_layers(layers)
`

export const RENAME_ALL =
	HELPERS +
	String.raw`
layers = []
for s in guisystem.track.layers:
    collect(s, layers)
return rename_layers(layers)
`

/**
 * Run a script in Designer and return its parsed return value.
 * Throws an Error with a readable message on any failure.
 */
export async function runScript(host, port, script, opts = {}) {
	const url = `http://${host}:${port}/api/session/python/execute`
	const body = JSON.stringify({
		moduleName: '',
		// Python single-quoted string literal: escape backslashes and quotes.
		script: `OPTS = '${JSON.stringify(opts).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'\n` + script,
	})

	let res
	try {
		res = await fetch(url, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body,
			signal: AbortSignal.timeout(4000), // Companion actions must finish in 5 s
		})
	} catch (e) {
		throw new Error(`Cannot reach Designer at ${host}:${port} (${e.cause?.code ?? e.message})`)
	}
	if (!res.ok) throw new Error(`Designer returned HTTP ${res.status}`)

	const data = await res.json()
	const code = data?.status?.code ?? 0
	if (code !== 0) {
		throw new Error(`Designer script error: ${data.status.message || code} ${data.pythonLog || ''}`.trim())
	}
	return typeof data.returnValue === 'string' ? JSON.parse(data.returnValue) : data.returnValue
}
