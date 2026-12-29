"""A pretend private bucket for test.sh: keeps files in a folder, answers like S3. `fake-r2.py <port> <folder>`; with no folder it refuses every key."""
import hashlib, http.server, os, sys, urllib.parse as U
port, root = int(sys.argv[1]), (sys.argv[2] if len(sys.argv) > 2 else None)
class H(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def say(self, code, body=b"", **h):
        self.send_response(code)
        for k, v in h.items(): self.send_header(k.replace("_", "-"), v)
        if "Content_Length" not in h: self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD": self.wfile.write(body)
    def do(self):
        if self.headers.get("Expect", "").lower() == "100-continue": pass  # answered by the base class
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        # The refusal repeats the planted words, as a careless service might: they must still not reach the log.
        if not root: return self.say(403, b"<Error><Code>AccessDenied</Code><Message>CANARYkeyid CANARYkeysecret</Message></Error>")
        u = U.urlsplit(self.path); bucket, _, key = u.path.lstrip("/").partition("/"); key = U.unquote(key); d = os.path.join(root, bucket); f = os.path.join(d, os.path.basename(key))
        if not os.path.isdir(d): return self.say(404, b"<Error><Code>NoSuchBucket</Code></Error>")
        if not key:
            pre = U.parse_qs(u.query).get("prefix", [""])[0]
            rows = "".join(f"<Contents><Key>{k}</Key><Size>1</Size></Contents>" for k in sorted(os.listdir(d)) if k.startswith(pre))
            return self.say(200, f"<ListBucketResult><IsTruncated>false</IsTruncated>{rows}</ListBucketResult>".encode(), Content_Type="application/xml")
        if self.command == "PUT":
            open(f, "wb").write(body); return self.say(200, ETag=f'"{hashlib.md5(body).hexdigest()}"')
        if not os.path.exists(f): return self.say(404, b"<Error><Code>NoSuchKey</Code></Error>")
        if self.command == "DELETE": os.remove(f); return self.say(204)
        b = open(f, "rb").read(); self.say(200, b, Content_Length=str(len(b)), ETag=f'"{hashlib.md5(b).hexdigest()}"')
    do_GET = do_PUT = do_HEAD = do_DELETE = do
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(("127.0.0.1", port), H).serve_forever()
