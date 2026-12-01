from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from functools import partial
import argparse
p=argparse.ArgumentParser(description="Serve the fictional VasooliBhai workspace locally")
p.add_argument('--port',type=int,default=3000)
a=p.parse_args()
root=Path(__file__).resolve().parent.parent
print(f'VasooliBhai workspace: http://127.0.0.1:{a.port}/',flush=True)
with ThreadingHTTPServer(('127.0.0.1',a.port),partial(SimpleHTTPRequestHandler,directory=str(root))) as server:
    try: server.serve_forever()
    except KeyboardInterrupt: pass
