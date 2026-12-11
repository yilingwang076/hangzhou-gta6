#!/bin/zsh
cd "${0:A:h}"

export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"
NODE_BIN="$(command -v node || true)"
if [[ -z "$NODE_BIN" ]]; then
  for candidate in "$HOME"/.nvm/versions/node/*/bin/node; do
    [[ -x "$candidate" ]] && NODE_BIN="$candidate"
  done
fi

if [[ -z "$NODE_BIN" ]]; then
  echo "未检测到 Node.js，请先安装 Node.js (>= 18): https://nodejs.org/"
  echo "按回车键退出..."
  read -r
  exit 1
fi

PORT="${PORT:-3196}"
URL="http://127.0.0.1:${PORT}/"

if ! /usr/bin/curl -fsS --max-time 1 "${URL}game.js" >/dev/null 2>&1; then
  "$NODE_BIN" server.mjs &
  game_pid=$!
  for attempt in {1..40}; do
    /usr/bin/curl -fsS "${URL}game.js" >/dev/null 2>&1 && break
    sleep 0.15
  done
fi

open "$URL"
echo "游戏已打开：${URL}（游玩时请保持此终端窗口开启，按 Ctrl+C 可关闭服务）"
[[ -n "$game_pid" ]] && wait "$game_pid"
