"""Server lokal: py server.py  lalu buka http://localhost:8000"""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).parent
sys.path.insert(0, str(ROOT / "api"))
from predict import handler as Api  # noqa: E402


class Lokal(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}
    _kirim = Api._kirim

    def do_POST(self):
        if self.path == "/api/predict":
            Api.do_POST(self)
        else:
            self.send_error(404)


print("Buka http://localhost:8000  (Ctrl+C untuk berhenti)")
ThreadingHTTPServer(("127.0.0.1", 8000), partial(Lokal, directory=str(ROOT / "public"))).serve_forever()
