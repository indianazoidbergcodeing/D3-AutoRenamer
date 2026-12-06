# D3 AutoRenamer

**Version 0.4.0** · for Disguise Designer (d3) · [Download the zip](https://github.com/indianazoidbergcodeing/D3-AutoRenamer/releases/latest)

D3 AutoRenamer names your layers after the media they play. Drop a video or image on
the timeline and the layer is renamed to the file name, so a track full of
`Layer 1`, `Layer 2`, `Layer 3` becomes `intro_video`, `logo`, `lower_third`. Optionally it also
adds the mapping's **screen** and **mapping type**: `intro_video - LED Main - Perspective`.

It comes in two parts. Use either one or both:

| Part | What it is | Use it when |
|---|---|---|
| [**Designer plugin**](#designer-plugin) | A small window inside Designer | You want one-click renaming and optional auto-rename while you work |
| [**Companion module**](#companion-module) | A Bitfocus Companion connection | You want to rename from a Stream Deck / button, no window in Designer |

> The two parts do not depend on each other. They send the same renaming script to
> Designer's built-in Python endpoint.

---

## Designer plugin

A compact panel that lives in Designer. It starts collapsed (title, two buttons and a
one-line status) so it stays out of the way, and expands to show options and a log.

<p>
  <img src="docs/images/plugin-collapsed.jpg" alt="Layer Renamer plugin, collapsed" width="380"><br>
  <em>Collapsed: the always-visible view.</em>
</p>
<p>
  <img src="docs/images/plugin-expanded.jpg" alt="Layer Renamer plugin, expanded with options and log" width="380"><br>
  <em>Expanded: options and log (sample layers shown).</em>
</p>

### What it does

- **Rename selected**: renames the layers currently selected in Designer.
- **Rename all**: renames every content layer on the track, including layers inside groups.
- **Auto-rename**: while the window is open, layers you add are renamed as soon as they have
  media. Existing layers are left alone.
- **Content layers only**: only layers that play a video or image are touched. Effects and
  other layer types are ignored. A content layer with no clip loaded keeps its name.
- **Name options** (all remembered between sessions):
  - *Keep file extension*: `clip.mp4` instead of `clip`
  - *Mapping screen(s)*: adds the screen the layer is mapped to (`clip - LED Main`;
    several screens are joined with `+`, and four or more become `4 screens`)
  - *Mapping type*: adds the mapping type (`Perspective`, `Cylindrical`, `Mesh`, ...)
  - *Separator*: the text between the parts (default ` - `)
- **Diagnose selected layers**: prints what Designer reports for the selected layers (module,
  clip path, mapping, screens). Use it if a name comes out wrong.

### Install

1. Copy the whole **`Layer_Renamer`** folder (from the zip, or `plugin/Layer_Renamer` in this repo)
   into a Designer `plugins` folder:
   - all projects: `Documents\d3 Projects\common\plugins\`
   - one project: `Documents\d3 Projects\<your project>\plugins\`
2. In Designer, open the **Plugins** menu and choose **Layer Renamer**.
3. Click **▸ More** to see the options. The collapsed state is remembered.

To update, replace the folder and reopen the plugin.

> Designer's plugin framework requires **Designer Pro** or a Disguise server.

### Notes

- **Auto-rename polls Designer.** Designer has no "layer added" event, so the plugin checks the
  track every few seconds (default 3 s, configurable). Disguise advises against polling
  the Python endpoint during a show, so **untick auto-rename for live shows** and use the
  buttons. After three failed checks in a row, auto-rename switches itself off.
- A layer is named once when auto-rename first sees it. If you change its mapping later,
  press **Rename selected** to refresh the name.

---

## Companion module

Adds two actions to [Bitfocus Companion](https://bitfocus.io/companion) so a button can rename
layers in Designer. Full details: [companion-module/README.md](companion-module/README.md).

- **Rename selected layers to their media file name**
- **Rename ALL layers on the track to their media file name**

Each action has the same naming options as the plugin (keep extension, add screen, add
mapping type, separator). Configure the Designer IP address (port 80) on the connection.

### Install

1. Download `disguise-layer-renamer-0.4.0.tgz` (in the zip, or in `dist/`).
2. In Companion, open **Modules** and import the module package (`.tgz`).
3. **Connections → Add connection → "Disguise Layer Renamer"**, then enter the Designer IP.
4. Add a button and pick one of the rename actions.

---

## Repository layout

```
plugin/Layer_Renamer/        the Designer plugin (copy this folder into Designer)
companion-module/            Companion module source
dist/                        built Companion package (.tgz)
dev/fake_designer.py         test server that mimics Designer's Python endpoint
docs/images/                 screenshots
```

### Building the Companion package

```
cd companion-module
npm install --ignore-scripts
npx companion-module-check
npx companion-module-build      # writes disguise-layer-renamer-<version>.tgz
```

### Testing without Designer

```
python dev/fake_designer.py 8100
# open http://127.0.0.1:8100/index.html
node companion-module/test/designer.test.mjs
```

The fake Designer serves the plugin and runs its real Python against mock layers.

## How it works

Both parts POST a short Python 2.7 script to Designer's
`/api/session/python/execute` endpoint. The script reads the selected layers
(`guisystem.selectedLayers`), finds each layer's video clip, and sets `layer.name`.
Mapping names come from the layer module's `mapping`.

## Status

The plugin and Companion module have been used in Designer. The mapping screen/type names are
read from Disguise's Python API and should be checked against your own project with
**Diagnose selected layers**; if a name looks wrong, please open an issue with the
Diagnose output.

## License

MIT, see [LICENSE](LICENSE). Not affiliated with or endorsed by Disguise. "disguise",
"Designer" and "d3" are trademarks of their owners.
