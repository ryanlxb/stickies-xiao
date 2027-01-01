#!/bin/bash
# desktop-stickies 冒烟回归：临时目录跑核心链路，任一断言失败退出非零。
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CLI="$ROOT/scripts/stickies"
export STICKIES_DIR="$(mktemp -d)/data" HOME="$(mktemp -d)"
fail=0
check(){ if eval "$2"; then echo "ok - $1"; else echo "FAIL - $1"; fail=1; fi; }

"$CLI" init >/dev/null 2>&1
check "init 建数据目录" "[ -f \"$STICKIES_DIR/cards.json\" ]"
OUT=$("$CLI" add p1 "冒烟卡" --desc "测试描述" 2>&1)
ID=$(echo "$OUT" | grep -o 'c-[0-9-]*' | head -1)
check "add 返回卡 id" "[ -n \"$ID\" ]"
check "list 能看到卡" "\"$CLI\" list 2>/dev/null | grep -q 冒烟卡"
"$CLI" status "$ID" doing >/dev/null 2>&1
check "status 改 doing" "\"$CLI\" show \"$ID\" 2>/dev/null | grep -q doing"
"$CLI" comment "$ID" "冒烟评论" >/dev/null 2>&1
check "comment 进时间线" "\"$CLI\" show \"$ID\" 2>/dev/null | grep -q 冒烟评论"
"$CLI" done "$ID" >/dev/null 2>&1
check "done 后下板" "! \"$CLI\" list 2>/dev/null | grep -q 冒烟卡"
check "done 写归档" "grep -rq 冒烟卡 \"$STICKIES_DIR/archive/\" 2>/dev/null"
"$CLI" undo "$ID" >/dev/null 2>&1
check "undo 恢复上板" "\"$CLI\" list 2>/dev/null | grep -q 冒烟卡"
check "review 可跑" "\"$CLI\" review >/dev/null 2>&1"
check "board 输出 JSON" "\"$CLI\" board 2>/dev/null | head -c1 | grep -q '{'"
# 版本三处一致
V=$(grep -m1 '^version:' "$ROOT/SKILL.md" | awk '{print $2}' | cut -d. -f1,2)
check "README/SKILL/CHANGELOG 版本一致 ($V)" "grep -q \"v$V\" \"$ROOT/../../README.md\" && grep -q \"v$V\" \"$ROOT/../../CHANGELOG.md\""
[ $fail -eq 0 ] && echo "SMOKE PASS" || echo "SMOKE FAIL"
exit $fail
