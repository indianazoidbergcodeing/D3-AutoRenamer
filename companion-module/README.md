# Disguise Layer Renamer: Companion module

Bitfocus Companion module (v0.4.0) that renames Disguise Designer (d3) layers to the file name
of the video or image they play, from a button press.

It is the Companion half of [D3 AutoRenamer](../README.md). It talks directly to Designer, so the
Designer plugin does not need to be installed or open.

## Actions

| Action | What it does |
|---|---|
| **Rename selected layers to their media file name** | Renames the layers currently selected in Designer |
| **Rename ALL layers on the track to their media file name** | Renames every content layer on the track (including layers in groups) |

Both actions share these options:

| Option | Effect |
|---|---|
| Keep file extension | `clip.mp4` instead of `clip` |
| Add mapping screen(s) to the name | `clip - LED Main` (several screens joined with `+`; four or more become `4 screens`) |
| Add mapping type to the name | `clip - LED Main - Perspective` |
| Separator | Text between the parts (default ` - `) |

Only layers that play a video or image are renamed. Effects and other layers are ignored, and a
content layer with no clip loaded keeps its name. Results (what was renamed, what was skipped)
appear in Companion's log.

## Configuration

| Field | Default | Meaning |
|---|---|---|
| Designer IP / hostname | `127.0.0.1` | Machine running Designer |
| Designer API port | `80` | Designer's HTTP port |

A Designer session must be open (Designer Pro or a Disguise server). If Designer can't be
reached, the connection shows an error and the log says why.

## Install

1. Download **`disguise-layer-renamer-0.4.0.tgz`** from the release zip, or from [`../dist`](../dist).
2. In Companion, go to **Modules** and import the module package (`.tgz`).
3. Go to **Connections → Add connection**, choose **Disguise Layer Renamer**, and enter the
   Designer IP address.
4. On a button, add an action: **Rename selected layers…** or **Rename ALL layers…**, and set
   the options you want.

> Importing a newer package with the same module id replaces the old one. If Companion keeps the
> old version, remove the existing connection and import again.

## Typical use

Select the layers you just dropped in Designer, then press the Companion button. For a
whole-track tidy-up, use *Rename ALL*. Add two buttons with different options, for
example one that keeps the plain file name and one that also adds screen and mapping type.

## Build from source

```
npm install --ignore-scripts
npx companion-module-check
npx companion-module-build     # writes disguise-layer-renamer-<version>.tgz
node test/designer.test.mjs    # tests the Designer calls against a fake endpoint
```

The module targets the Companion module API 2.x (`@companion-module/base` ~2.1) and declares a
Node 26 runtime.

## Limits

- Action callbacks must finish within Companion's 5-second limit; the Designer request times
  out after 4 seconds.
- The module renames on demand only. It does not watch for new layers (use the Designer plugin's
  auto-rename for that).

## License

MIT.
