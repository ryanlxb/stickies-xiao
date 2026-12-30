#!/bin/bash
# Stickies 增删改验证脚本（在你的 Mac 上运行）
# 安全原则：只操作带唯一标记的测试便签；修改/删除前先校验标记，对不上立即停。
set -u

MARKER="XIAOBING-VERIFY-20261230"
CONTAINER="$HOME/Library/Containers/com.apple.Stickies/Data/Library/Stickies"
TMPDIR_V="$(mktemp -d /tmp/stickies-verify.XXXXXX)"

log() { echo "[$(date +%H:%M:%S)] $*"; }
pause_step() { read -r -p ">> $1 按回车继续，Ctrl+C 停止: " _; }

cmd_env() {
  log "macOS: $(sw_vers -productVersion) ($(sw_vers -buildVersion))"
  log "系统语言: $(defaults read -g AppleLocale 2>/dev/null || echo unknown)"
  log "Stickies 路径: $(ls -d /System/Applications/Stickies.app 2>/dev/null || ls -d /Applications/Stickies.app 2>/dev/null || echo not-found)"
  if pgrep -x Stickies >/dev/null; then log "Stickies 正在运行"; else log "Stickies 未运行"; fi
  if [ -d "$CONTAINER" ]; then
    log "容器目录可读，现存便签包数量: $(ls -d "$CONTAINER"/*.rtfd 2>/dev/null | wc -l | tr -d ' ')"
  else
    log "容器目录不可见（可能被 TCC 拦，或从未打开过 Stickies）: $CONTAINER"
  fi
}

# 创建方式 A：文件导入
cmd_create_import() {
  local f="$TMPDIR_V/import-test.txt"
  printf '%s\n【验证】文件导入创建\n☐ 这是测试便签，可删\n' "$MARKER" > "$f"
  log "导入文件: $f"
  open -a Stickies "$f"
  sleep 2
  log "已执行 open -a Stickies。请确认屏幕上是否出现带标记的新便签，颜色/位置如何。"
}

# 创建方式 B：模拟按键 ⌘N + 粘贴
cmd_create_keys() {
  printf '%s\n【验证】模拟按键创建\n☐ 这是测试便签，可删\n' "$MARKER" | pbcopy
  log "内容已放入剪贴板（会覆盖原剪贴板）。激活 Stickies 并按 ⌘N、⌘V…"
  osascript <<'APPLESCRIPT'
tell application "Stickies" to activate
delay 1
tell application "System Events"
  tell process "Stickies"
    keystroke "n" using command down
    delay 0.8
    keystroke "v" using command down
  end tell
end tell
APPLESCRIPT
  log "已执行。若报辅助功能权限错误，去 系统设置→隐私与安全性→辅助功能 给终端授权后重试。"
}

# 读取：从容器文件找标记（验证落盘）
cmd_read() {
  if [ ! -d "$CONTAINER" ]; then log "容器目录不可见，跳过文件读取"; return 1; fi
  local found=0
  for pkg in "$CONTAINER"/*.rtfd; do
    [ -e "$pkg/TXT.rtf" ] || continue
    if textutil -convert txt -stdout "$pkg/TXT.rtf" 2>/dev/null | grep -q "$MARKER"; then
      log "找到标记便签包: $(basename "$pkg")"
      textutil -convert txt -stdout "$pkg/TXT.rtf" | sed 's/^/    /'
      found=1
    fi
  done
  [ "$found" = 1 ] || log "容器里没找到标记（可能未落盘、被 TCC 拦、或创建失败）"
}

# 修改：先校验最前便签含标记，再全选粘贴替换
cmd_modify() {
  log "先把测试便签点成最前窗口。"
  pause_step "确认测试便签在最前且已激活？"
  printf '%s\n【验证】已修改\n☑ 修改成功\n☐ 下一步测删除\n' "$MARKER" | pbcopy
  osascript <<'APPLESCRIPT'
tell application "Stickies" to activate
delay 0.5
tell application "System Events"
  tell process "Stickies"
    keystroke "a" using command down
    delay 0.3
    keystroke "c" using command down
  end tell
end tell
APPLESCRIPT
  sleep 0.5
  if ! pbpaste | grep -q "$MARKER"; then
    log "中止：最前便签内容不含标记，不是测试便签，未做修改。"
    return 1
  fi
  printf '%s\n【验证】已修改\n☑ 修改成功\n☐ 下一步测删除\n' "$MARKER" | pbcopy
  osascript <<'APPLESCRIPT'
tell application "System Events"
  tell process "Stickies"
    keystroke "a" using command down
    delay 0.3
    keystroke "v" using command down
  end tell
end tell
APPLESCRIPT
  log "已替换内容。请确认便签变成「已修改」版本。"
}

# 删除：校验标记后 ⌘W，点确认框的删除按钮（简/繁/英都认）
cmd_delete() {
  log "先把测试便签点成最前窗口。"
  pause_step "确认测试便签在最前且已激活？删除不可恢复（测试便签无所谓）。"
  osascript <<'APPLESCRIPT'
tell application "Stickies" to activate
delay 0.5
tell application "System Events"
  tell process "Stickies"
    keystroke "a" using command down
    delay 0.3
    keystroke "c" using command down
  end tell
end tell
APPLESCRIPT
  sleep 0.5
  if ! pbpaste | grep -q "$MARKER"; then
    log "中止：最前便签不含标记，未删除。"
    return 1
  fi
  osascript <<'APPLESCRIPT'
tell application "System Events"
  tell process "Stickies"
    keystroke "w" using command down
    delay 1
    -- 在所有窗口/对话框里找删除按钮
    repeat with w in windows
      repeat with b in buttons of w
        set bn to name of b
        if bn contains "删除" or bn contains "刪除" or bn contains "Delete" then
          click b
          return "clicked: " & bn
        end if
      end repeat
      if exists sheet 1 of w then
        repeat with b in buttons of sheet 1 of w
          set bn to name of b
          if bn contains "删除" or bn contains "刪除" or bn contains "Delete" then
            click b
            return "clicked sheet: " & bn
          end if
        end repeat
      end if
    end repeat
    return "no delete button found"
  end tell
end tell
APPLESCRIPT
  log "删除流程执行完。请确认测试便签是否消失；若确认框还开着，记下按钮文字发回。"
}

case "${1:-}" in
  env) cmd_env ;;
  create-import) cmd_create_import ;;
  create-keys) cmd_create_keys ;;
  read) cmd_read ;;
  modify) cmd_modify ;;
  delete) cmd_delete ;;
  *)
    echo "用法: $0 {env|create-import|create-keys|read|modify|delete}"
    echo "顺序: env → create-import → read → modify → read → delete → read"
    echo "create-keys 是另一种创建方式，单独测，测完同样走 modify/delete 清理。"
    ;;
esac
