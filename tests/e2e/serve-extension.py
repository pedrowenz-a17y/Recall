from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class ExtensionHandler(SimpleHTTPRequestHandler):
    # Windows can associate .js with a non-module MIME type in its registry.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}


if __name__ == "__main__":
    handler = partial(ExtensionHandler, directory="apps/browser-extension/dist")
    ThreadingHTTPServer(("127.0.0.1", 4174), handler).serve_forever()
