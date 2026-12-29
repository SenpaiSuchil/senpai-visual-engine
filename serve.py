"""Local static server for SENPAI VISUAL ENGINE. Standard library only, loopback only.

ES modules do not load from file://, so the app needs an http origin.
Usage: python serve.py [--port 8137] [--open]
"""
import argparse
import os
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))


class Handler(SimpleHTTPRequestHandler):
    # Set explicitly: Windows can map .js to text/plain in the registry, which breaks modules.
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".html": "text/html; charset=utf-8",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        if len(args) > 1 and str(args[1]).startswith(("4", "5")):
            super().log_message(fmt, *args)


class Server(ThreadingHTTPServer):
    # Windows lets two processes share a port when this is on, which hides a stale server.
    # Elsewhere it only allows restarting right after a stop.
    allow_reuse_address = os.name != "nt"
    # The page asks for about 90 small files at once. The default of 5 waiting connections makes
    # Windows refuse some of them, and the app then stays blank.
    request_queue_size = 256


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8137)
    parser.add_argument("--open", action="store_true", help="open the default browser")
    args = parser.parse_args()

    url = f"http://localhost:{args.port}/"
    try:
        server = Server(("127.0.0.1", args.port), Handler)
    except OSError as error:
        raise SystemExit(f"Port {args.port} is not available ({error}). Try --port {args.port + 1}.")
    print(f"SENPAI VISUAL ENGINE  {url}  (Ctrl+C to stop)", flush=True)
    if args.open:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
