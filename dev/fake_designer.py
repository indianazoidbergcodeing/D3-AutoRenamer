"""Fake Designer for testing the Layer_Renamer plugin in a normal browser.

Serves the plugin folder and implements POST /api/session/python/execute by
running the plugin's embedded scripts against mock d3 objects (guisystem etc.).
The scripts are Python 2.7 compatible and also run on Python 3.
"""
import json, os, sys, textwrap, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PLUGIN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "plugin", "Layer_Renamer")


class P:  # mock Path
    def __init__(self, f): self.filenameAndExtension = f; self.filename = f.rsplit(".", 2)[0]
    def __str__(self): return "objects/videoclip/" + self.filenameAndExtension

class Clip:
    def __init__(self, f): self.path = P(f)

class HardError(BaseException):
    """Like Designer: a missing attribute raises something `except Exception` does not catch."""

class Screen:
    def __init__(self, d): self.description = d

class PerspectiveProjectionObject: pass
class CylindricalProjectionObject: pass

class PerspectiveProjection:
    def __init__(self, screens, obj=None):
        self.screens = screens; self.description = "Mapping 1"; self.projectionObject = obj

class Module:
    def __init__(self, clip, mapping=None):
        self.video = clip
        if mapping is not None: self.mapping = mapping
    def __getattr__(self, name): raise HardError(name)

class EffectModule:      # a non-video module: has no video/clip attribute at all
    def __getattr__(self, name): raise HardError(name)

class Layer:
    _n = 0
    def __init__(self, name, media=None):
        Layer._n += 1
        self.uid = 10_000_000_000_000_000 + Layer._n   # > 2**53 on purpose
        self.name = name
        self.media = media

class Group:
    def __init__(self, name, layers): self.name = name; self.layers = layers; self.uid = 1

class Track:
    def __init__(self): self.layers = []

class PlayHead:
    def getModuleForLayer(self, layer):
        if layer.media == "EFFECT": return EffectModule()
        if not layer.media: return Module(None)
        mp = getattr(layer, 'mp', None)
        return Module(Clip(layer.media), mp)

class Player: playHead = PlayHead()

class GuiSystem:
    def __init__(self):
        self.track = Track(); self.player = Player(); self.selectedLayers = []

STATE = GuiSystem()
MAPPINGS = {   # by original layer name
    "Layer 1": PerspectiveProjection([Screen("LED Main")], PerspectiveProjectionObject()),
    "Layer 2": PerspectiveProjection([Screen("LED L"), Screen("LED R"), Screen("Floor"), Screen("Roof")], CylindricalProjectionObject()),
}
LOCK = threading.Lock()

def reset():
    g = STATE
    a = Layer("Layer 1", "intro_video.mp4.apx")
    b = Layer("Layer 2", "logo.png.apx")
    c = Layer("Layer 3", None)                 # no media yet
    inner = Layer("Layer 4", "clip_in_group.mov.apx")
    a.mp = MAPPINGS["Layer 1"]; b.mp = MAPPINGS["Layer 2"]
    fx = Layer("Blur", "EFFECT")
    g.track.layers = [a, b, c, fx, Group("Group", [inner])]
    g.selectedLayers = [a, c]
    return g

reset()

def run_script(script):
    body = "def __run():\n" + textwrap.indent(script, "    ")
    env = {"guisystem": STATE}
    exec(body, env)
    return env["__run"]()


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=PLUGIN, **k)

    def do_POST(self):
        n = int(self.headers["Content-Length"])
        data = json.loads(self.rfile.read(n))
        if self.path == "/test/reset":
            reset(); return self._send({"ok": True})
        if self.path == "/test/add":      # simulate user adding a layer
            with LOCK:
                STATE.track.layers.append(Layer("Layer new", data["media"]))
            return self._send({"ok": True})
        if self.path == "/test/names":
            out = []
            def walk(x):
                if hasattr(x, "layers"): [walk(c) for c in x.layers]
                else: out.append(x.name)
            [walk(x) for x in STATE.track.layers]
            return self._send(out)
        assert self.path == "/api/session/python/execute", self.path
        try:
            with LOCK:
                rv = run_script(data["script"])
            self._send({"status": {"code": 0, "message": ""}, "d3Log": "", "pythonLog": "", "returnValue": json.dumps(rv)})
        except Exception as e:
            self._send({"status": {"code": 1, "message": "%s: %s" % (type(e).__name__, e)}, "pythonLog": ""})

    def _send(self, obj):
        b = json.dumps(obj).encode()
        self.send_response(200); self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)

    def log_message(self, *a): pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8100
    print("fake Designer on http://127.0.0.1:%d/index.html" % port, flush=True)
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()

