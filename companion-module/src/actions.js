import { InstanceStatus } from '@companion-module/base'
import { runScript, RENAME_SELECTED, RENAME_ALL } from './designer.js'

export function UpdateActions(self) {
	const nameOptions = [
		{
			id: 'keep_ext',
			type: 'checkbox',
			label: 'Keep file extension (clip.mp4 instead of clip)',
			default: false,
		},
		{ id: 'add_screen', type: 'checkbox', label: 'Add mapping screen(s) to the name', default: false },
		{ id: 'add_type', type: 'checkbox', label: 'Add mapping type to the name (Perspective, Mesh, ...)', default: false },
		{ id: 'sep', type: 'textinput', label: 'Separator', default: ' - ', useVariables: false },
	]

	const run = (script, what) => async (event) => {
		const { host, port } = self.config
		try {
			const r = await runScript(host, port, script, {
				keep_ext: !!event.options.keep_ext,
				add_screen: !!event.options.add_screen,
				add_type: !!event.options.add_type,
				sep: event.options.sep || ' - ',
			})
			self.updateStatus(InstanceStatus.Ok)
			if (r.count === 0) self.log('info', `${what}: no content layers found`)
			for (const [from, to] of r.renamed) self.log('info', `Renamed "${from}" -> "${to}"`)
			if (r.empty.length) self.log('info', `No clip loaded (left as is): ${r.empty.join(', ')}`)
			if (r.ignored) self.log('debug', `${r.ignored} non-content layer(s) ignored`)
		} catch (e) {
			self.updateStatus(InstanceStatus.ConnectionFailure, e.message)
			self.log('error', e.message)
		}
	}

	self.setActionDefinitions({
		rename_selected: {
			name: 'Rename selected layers to their media file name',
			options: nameOptions,
			callback: run(RENAME_SELECTED, 'Rename selected'),
		},
		rename_all: {
			name: 'Rename ALL layers on the track to their media file name',
			options: nameOptions,
			callback: run(RENAME_ALL, 'Rename all'),
		},
	})
}
