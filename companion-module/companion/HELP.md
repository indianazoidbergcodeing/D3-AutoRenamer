# Disguise Layer Renamer

Renames Designer layers to the file name of the video/image they play.

Set **Designer IP** to the machine running Designer (port 80 by default).
The module sends Python to Designer's `/api/session/python/execute` endpoint, so a
Designer session must be open (Designer Pro / Disguise server).

## Actions
- **Rename selected layers**: renames the layers currently selected in Designer's GUI.
- **Rename ALL layers on the track**: renames every layer.

Both have a *Keep file extension* option. Layers with no media are skipped and
reported in the Companion log.
