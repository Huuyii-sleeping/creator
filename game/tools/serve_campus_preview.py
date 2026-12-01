"""Local campus preview: python3 tools/serve_campus_preview.py --background --open.

Starts independently of the chat command session. No login/autostart settings
are installed; rerun the launcher after restarting the computer.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import argparse
import json
import subprocess
import sys
import time
import urllib.error
import urllib.request
import webbrowser

GAME = Path(__file__).resolve().parents[1]
BUILD = GAME / "build/web-desktop"
BASE = "http://127.0.0.1:7457"
PREVIEW = BASE + "/?qa=teaching-c-art&view=classroom"


class PreviewServer(ThreadingHTTPServer):
    # Thousands of Cocos resources arrive in short bursts. A larger accept
    # backlog prevents connection resets under simultaneous browser previews.
    request_queue_size = 128
    daemon_threads = True


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/__campus_preview_health":
            body = json.dumps({"service": "campus-preview", "build": str(BUILD)}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            super().do_GET()

    def end_headers(self):
        if self.path.split("?", 1)[0] in ("/", "/index.html", "/__campus_preview_health"):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()


def running():
    try:
        with urllib.request.urlopen(BASE + "/__campus_preview_health", timeout=1) as response:
            data = json.load(response)
            if data.get("service") == "campus-preview" and data.get("build") == str(BUILD):
                return True
            raise RuntimeError("7457 端口由其他服务占用。")
    except urllib.error.HTTPError as error:
        raise RuntimeError("7457 端口由其他服务占用，请先关闭旧预览。") from error
    except urllib.error.URLError:
        return False


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--background", action="store_true")
    parser.add_argument("--open", action="store_true")
    args = parser.parse_args()
    if not (BUILD / "index.html").exists():
        raise RuntimeError("未找到 Web 构建，请先在 Cocos Creator 构建 web-desktop。")
    if args.background:
        if not running():
            logs = GAME / "temp"
            logs.mkdir(exist_ok=True)
            with (logs / "campus-preview.log").open("ab", buffering=0) as log:
                process = subprocess.Popen(
                    [sys.executable, str(Path(__file__).resolve())], cwd=GAME,
                    stdin=subprocess.DEVNULL, stdout=log, stderr=log,
                    start_new_session=True,
                )
            for _ in range(30):
                if running():
                    break
                if process.poll() is not None:
                    raise RuntimeError("预览启动失败，请查看 game/temp/campus-preview.log。")
                time.sleep(0.1)
            else:
                raise RuntimeError("等待预览服务启动超时。")
        print("校园预览已运行：" + PREVIEW)
        if args.open:
            webbrowser.open(PREVIEW)
    else:
        if args.open:
            webbrowser.open(PREVIEW)
        PreviewServer(("127.0.0.1", 7457), partial(Handler, directory=str(BUILD))).serve_forever()


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, OSError) as error:
        sys.exit(str(error))
