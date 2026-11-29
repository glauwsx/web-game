"""本機開發用伺服器：不讓瀏覽器快取（改完程式碼重新整理就生效），並把頁面回報的錯誤印在終端機。

用法：uv run --no-project serve.py   （預設 port 8766）
"""
import http.server
import sys
from datetime import datetime

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8766


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_POST(self):
        # 頁面上的 JS 錯誤會 POST 到 /__log（見 lockpick/js/main.js）
        if self.path != '/__log':
            self.send_error(404)
            return
        n = int(self.headers.get('Content-Length', 0))
        msg = self.rfile.read(n).decode('utf-8', 'replace')
        print(f'[{datetime.now():%H:%M:%S}] 頁面：{msg}', flush=True)
        self.send_response(204)
        self.end_headers()

    def log_message(self, fmt, *args):
        # 每個請求都印（/__log 本身除外），方便看瀏覽器到底有沒有連進來、拿了哪些檔案
        if args and '/__log' not in str(args[0]):
            print(f'[{datetime.now():%H:%M:%S}] {args[0]} → {args[1]}', flush=True)


print(f'開發伺服器：http://localhost:{PORT}/dualsense-trigger/lockpick/', flush=True)
http.server.ThreadingHTTPServer(('', PORT), Handler).serve_forever()
