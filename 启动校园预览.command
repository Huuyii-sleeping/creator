#!/bin/zsh
cd "$(dirname "$0")" || exit 1
/usr/bin/python3 game/tools/serve_campus_preview.py --background --open
if [[ $? -ne 0 ]]; then
  echo "启动未完成，按回车关闭。"
  read
fi
