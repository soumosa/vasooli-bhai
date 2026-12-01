#!/usr/bin/env python3
"""Serve the built app with the same CLI options as the managed preview."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

parser = argparse.ArgumentParser(description="Serve the Vasooli Bhai development build.")
parser.add_argument("--host", default="127.0.0.1")
parser.add_argument("--port", type=int, default=3000)
parser.add_argument("--strictPort", action="store_true", help="Fail if the selected port is occupied (always enabled).")
args = parser.parse_args()
directory = Path(__file__).resolve().parent / "dist"
if not (directory / "index.html").is_file():
    parser.error("Build the app first with npm run build.")
handler = partial(SimpleHTTPRequestHandler, directory=str(directory))
with ThreadingHTTPServer((args.host, args.port), handler) as server:
    print(f"Vasooli Bhai: http://{args.host}:{args.port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
