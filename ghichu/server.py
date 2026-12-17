import functools, http.server, os, threading, webbrowser

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "public")
URL = "http://127.0.0.1:5000"

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml"}
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

class Server(http.server.ThreadingHTTPServer):
    allow_reuse_address = os.name != "nt"

try:
    server = Server(("127.0.0.1", 5000), functools.partial(Handler, directory=ROOT))
except OSError:
    raise SystemExit("Cong 5000 dang bi chuong trinh khac dung. Hay tat chuong trinh do roi chay lai.")
print("Website dang chay tai", URL)
print("Dong cua so nay de tat website.")
threading.Timer(1, webbrowser.open, [URL]).start()
server.serve_forever()
