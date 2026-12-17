"""Loopback-only Geo Journey editor. Git Credential Manager handles authentication."""
import base64
import json
import mimetypes
from pathlib import Path
import re
import secrets
import subprocess
import sys
import tempfile
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
REMOTE = "https://github.com/tunatapli/tunacan.git"
DATA = "assets/js/geojourney-data.js"
HOST = "127.0.0.1"
PORT = 49736
SESSION = secrets.token_urlsafe(32)
LIMIT = 900000
LOCK = threading.Lock()


def encode(log):
    keys = {"countries", "cities", "provinces", "districts", "passes", "customPasses"}
    if not isinstance(log, dict) or set(log) != keys:
        raise ValueError
    for key, values in log.items():
        if not isinstance(values, list):
            raise ValueError
        for v in values:
            if key == "customPasses":
                if not (isinstance(v, dict) and isinstance(v.get("id"), str)
                        and isinstance(v.get("n"), str) and abs(v["lat"]) <= 90
                        and abs(v["lng"]) <= 180):
                    raise ValueError
            elif type(v) not in (str, int):
                raise ValueError
    source = ("// Geo Journey · Additional OSM points © OpenStreetMap contributors (ODbL).\n"
              "window.GEO_DATA = " + json.dumps(log, indent=2, ensure_ascii=False, allow_nan=False) + ";\n")
    if len(source.encode()) > LIMIT:
        raise ValueError
    return source.encode()


class Repository:
    def __init__(self, folder):
        self.folder = folder
        self.head = self.sha = None
        self.git("init", "-q")
        self.git("remote", "add", "origin", REMOTE)
        self.git("config", "remote.origin.promisor", "true")
        self.git("config", "remote.origin.partialclonefilter", "blob:none")

    def git(self, *args, data=None):
        return subprocess.run(["git", *args], cwd=self.folder, input=data,
                              stdout=subprocess.PIPE, timeout=45, check=True).stdout.strip()

    def read(self):
        self.git("fetch", "-q", "--depth=1", "--no-tags", "--filter=blob:none", "origin", "refs/heads/main")
        head = self.git("rev-parse", "FETCH_HEAD").decode()
        sha = self.git("rev-parse", head + ":" + DATA).decode()
        source = self.git("cat-file", "blob", sha)
        if len(source) > LIMIT:
            raise ValueError
        self.head, self.sha = head, sha
        return {"sha": sha, "content": base64.b64encode(source).decode()}

    def save(self, body):
        if not self.sha or body["sha"] != self.sha:
            return 409, {}
        source = encode(body["data"])
        blob = self.git("hash-object", "-w", "--stdin", data=source).decode()
        self.git("read-tree", self.head)
        self.git("update-index", "--cacheinfo", "100644", blob, DATA)
        tree = self.git("write-tree").decode()
        commit = self.git("commit-tree", tree, "-p", self.head, "-m", "Update Geo Journey travel marks").decode()
        try:
            self.git("push", "--porcelain", "origin", commit + ":refs/heads/main")
        except subprocess.CalledProcessError as exc:
            return (409 if b"rejected" in exc.stdout.lower() else 403), {}
        self.head, self.sha = commit, blob
        return 200, {"commit": {"sha": commit}}


class Editor(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, status, body=b"", mime="application/json"):
        self.send_response(status)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", "frame-ancestors 'none'; script-src 'self'; base-uri 'none'")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.end_headers()
        self.wfile.write(body)

    def handle_request(self):
        address = "%s:%d" % self.server.server_address
        if self.headers.get("Host") != address:
            return self.reply(403)
        path = urlsplit(self.path).path
        if path == "/journey-log":
            if self.headers.get("X-Journey-Session") != SESSION:
                return self.reply(403)
            try:
                if self.command == "PUT":
                    if (self.headers.get("Origin") != "http://" + address
                            or self.headers.get_content_type() != "application/json"):
                        return self.reply(403)
                    size = int(self.headers.get("Content-Length", "0"))
                    if not 0 < size <= LIMIT:
                        return self.reply(413)
                    payload = json.loads(self.rfile.read(size))
                    with LOCK:
                        status, result = self.server.repo.save(payload)
                else:
                    with LOCK:
                        status, result = 200, self.server.repo.read()
                return self.reply(status, json.dumps(result).encode())
            except (ValueError, TypeError, KeyError, RecursionError):
                return self.reply(400)
            except (OSError, subprocess.SubprocessError):
                return self.reply(502)
        if self.command != "GET":
            return self.reply(405)
        if path == "/geojourney.html":
            page = (ROOT / "geojourney.html").read_text(encoding="utf-8")
            meta = '<meta name="journey-session" content="' + SESSION + '">'
            return self.reply(200, page.replace("<head>", "<head>" + meta, 1).encode(), "text/html; charset=utf-8")
        if re.fullmatch(r"/assets/[\w./-]+\.(?:js|css|png|jpg|webp|svg|woff2?|ttf|ico)", path):
            file = (ROOT / path[1:]).resolve()
            if file.is_relative_to(ROOT / "assets") and file.is_file():
                mime = "text/javascript" if file.suffix == ".js" else mimetypes.guess_type(file.name)[0]
                return self.reply(200, file.read_bytes(), mime or "application/octet-stream")
        return self.reply(404)

    do_GET = do_PUT = handle_request


def main():
    with tempfile.TemporaryDirectory() as folder, ThreadingHTTPServer((HOST, PORT), Editor) as server:
        server.repo = Repository(folder)
        url = f"http://{HOST}:{PORT}/geojourney.html?edit=tapli"
        print("Geo Journey | tunatapli/tunacan\n" + url + "\nKeep this window open. Press Ctrl+C to stop.")
        if "--no-browser" not in sys.argv:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
