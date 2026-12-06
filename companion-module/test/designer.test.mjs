// Tests src/designer.js against a fake Designer endpoint (no Companion needed).
import http from 'node:http'
import assert from 'node:assert/strict'
import { runScript, RENAME_SELECTED, RENAME_ALL } from '../src/designer.js'

let last
const server = http.createServer((req, res) => {
	let body = ''
	req.on('data', (c) => (body += c))
	req.on('end', () => {
		last = { url: req.url, method: req.method, body: JSON.parse(body) }
		const reply = last.body.script.includes('FAIL')
			? { status: { code: 1, message: 'boom' }, pythonLog: 'trace' }
			: { status: { code: 0 }, returnValue: JSON.stringify({ count: 2, renamed: [['Layer 1', 'clip']], skipped: ['x'] }) }
		res.setHeader('Content-Type', 'application/json')
		res.end(JSON.stringify(reply))
	})
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const port = server.address().port

const r = await runScript('127.0.0.1', port, RENAME_SELECTED, { keep_ext: true })
assert.equal(last.url, '/api/session/python/execute')
assert.equal(last.method, 'POST')
assert.ok(last.body.script.startsWith(`OPTS = '{"keep_ext":true}'\n`))
assert.ok(last.body.script.includes('guisystem.selectedLayers'))
assert.deepEqual(r.renamed, [['Layer 1', 'clip']])

await runScript('127.0.0.1', port, RENAME_ALL)
assert.ok(last.body.script.includes('guisystem.track.layers'))

await assert.rejects(runScript('127.0.0.1', port, 'FAIL'), /boom trace/)
server.close()
await assert.rejects(runScript('127.0.0.1', port, RENAME_ALL), /Cannot reach Designer/)
console.log('all tests passed')
