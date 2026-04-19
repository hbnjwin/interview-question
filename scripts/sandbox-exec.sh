#!/bin/bash
# Secure sandbox executor using cgroup v2 + PID namespace isolation
# Usage: sandbox-exec.sh <language> <code_file> [stdin_file] [timeout_sec] [memory_mb] [max_pids]
set -e

LANG="$1"
CODE_FILE="$2"
STDIN_FILE="${3:-/dev/null}"
TIMEOUT="${4:-10}"
MEM_MB="${5:-128}"
MAX_PIDS="${6:-32}"

if [ -z "$LANG" ] || [ -z "$CODE_FILE" ]; then
  echo '{"error":"Usage: sandbox-exec.sh <language> <code_file> [stdin_file] [timeout_sec] [memory_mb] [max_pids]"}' >&2
  exit 1
fi

# Create unique cgroup
EXEC_ID="exec-$$-$(date +%s%N)"
CGROUP_PATH="/sys/fs/cgroup/sandbox/$EXEC_ID"
mkdir -p "$CGROUP_PATH"

# Set resource limits
echo "$((MEM_MB * 1024 * 1024))" > "$CGROUP_PATH/memory.max"
echo "0" > "$CGROUP_PATH/memory.swap.max"
echo "$MAX_PIDS" > "$CGROUP_PATH/pids.max"
echo "100000 100000" > "$CGROUP_PATH/cpu.max"

# Create temp workdir and copy code
WORKDIR=$(mktemp -d /tmp/sandbox-XXXXXX)
cp "$CODE_FILE" "$WORKDIR/"
CODE_BASENAME=$(basename "$CODE_FILE")

# Determine commands
COMPILE_CMD=""
RUN_CMD=""
case "$LANG" in
  python|python3|py)   RUN_CMD="/usr/bin/python3 $CODE_BASENAME" ;;
  javascript|js|node)  RUN_CMD="/usr/local/nodejs/bin/node $CODE_BASENAME" ;;
  typescript|ts)       RUN_CMD="/usr/local/nodejs/bin/bun run $CODE_BASENAME" ;;
  c)                   COMPILE_CMD="/usr/bin/gcc -o a.out $CODE_BASENAME -lm"; RUN_CMD="./a.out" ;;
  cpp|c++)             COMPILE_CMD="/usr/bin/g++ -o a.out $CODE_BASENAME -lm -lstdc++"; RUN_CMD="./a.out" ;;
  bash|shell|sh)       RUN_CMD="/usr/bin/bash $CODE_BASENAME" ;;
  *)
    echo "{\"error\":\"Unsupported language: $LANG\"}"
    rm -rf "$WORKDIR"; rmdir "$CGROUP_PATH" 2>/dev/null; exit 0 ;;
esac

# Result files
STDOUT_F="$WORKDIR/.stdout"
STDERR_F="$WORKDIR/.stderr"
CODE_F="$WORKDIR/.exitcode"
touch "$STDOUT_F" "$STDERR_F"

# --- Compile phase (outside sandbox, no resource limits) ---
HAS_COMPILE="false"
if [ -n "$COMPILE_CMD" ]; then
  HAS_COMPILE="true"
  COMP_STDERR_F="$WORKDIR/.comp_stderr"
  set +e
  (cd "$WORKDIR" && eval "$COMPILE_CMD" >/dev/null 2>"$COMP_STDERR_F")
  COMP_CODE=$?
  set -e
  if [ $COMP_CODE -ne 0 ]; then
    /usr/bin/python3 -c "
import json
stderr = open('$COMP_STDERR_F').read()[:65536]
print(json.dumps({
  'compile': {'stdout': '', 'stderr': stderr, 'code': $COMP_CODE},
  'run': None
}))
"
    rm -rf "$WORKDIR"
    rmdir "$CGROUP_PATH" 2>/dev/null
    exit 0
  fi
fi

# --- Run phase: cgroup first, then PID namespace ---
# Key: the wrapper puts ITSELF into the cgroup before exec-ing the user code.
# This ensures all resource limits are active from the start.

# Write the inner runner script
RUNNER="$WORKDIR/.runner.sh"
cat > "$RUNNER" << INNEREOF
#!/bin/bash
# Move ourselves into the cgroup FIRST
echo \$\$ > "$CGROUP_PATH/cgroup.procs" 2>/dev/null
# Now exec the user code with resource limits active
cd "$WORKDIR"
$RUN_CMD < "$STDIN_FILE" > "$STDOUT_F" 2> "$STDERR_F"
echo \$? > "$CODE_F"
INNEREOF
chmod +x "$RUNNER"

set +e
timeout --signal=KILL "$TIMEOUT" unshare --pid --fork --mount-proc \
  /usr/bin/bash "$RUNNER" 2>/dev/null
WAIT_EXIT=$?
set -e

# Check cgroup OOM events
OOM_KILLED=0
if [ -f "$CGROUP_PATH/memory.events" ]; then
  OOM_COUNT=$(grep -E '^oom_kill ' "$CGROUP_PATH/memory.events" | awk '{print $2}')
  if [ "${OOM_COUNT:-0}" -gt 0 ]; then
    OOM_KILLED=1
  fi
fi

# Determine exit code and signal
RUN_CODE=0
RUN_SIGNAL=""
if [ $WAIT_EXIT -eq 137 ] && [ $OOM_KILLED -eq 0 ]; then
  # Killed by timeout
  RUN_CODE=137
  RUN_SIGNAL="SIGKILL"
  echo "[Timeout: exceeded ${TIMEOUT}s limit]" >> "$STDERR_F"
elif [ $OOM_KILLED -eq 1 ]; then
  # OOM killed by cgroup
  RUN_CODE=137
  RUN_SIGNAL="SIGKILL"
  echo "[OOM: exceeded ${MEM_MB}MB memory limit]" >> "$STDERR_F"
elif [ -f "$CODE_F" ] && [ -s "$CODE_F" ]; then
  RUN_CODE=$(cat "$CODE_F")
else
  RUN_CODE=$WAIT_EXIT
  if [ $WAIT_EXIT -ne 0 ]; then
    echo "[Process exited abnormally (code: $WAIT_EXIT)]" >> "$STDERR_F"
  fi
fi

# --- Output JSON result ---
/usr/bin/python3 -c "
import json, os
compile_result = None
if '$HAS_COMPILE' == 'true':
    comp_stderr = ''
    comp_f = '$WORKDIR/.comp_stderr'
    if os.path.exists(comp_f):
        comp_stderr = open(comp_f).read()[:65536]
    compile_result = {'stdout': '', 'stderr': comp_stderr, 'code': 0}

run_stdout = open('$STDOUT_F').read()[:65536] if os.path.exists('$STDOUT_F') else ''
run_stderr = open('$STDERR_F').read()[:65536] if os.path.exists('$STDERR_F') else ''
signal = '$RUN_SIGNAL' if '$RUN_SIGNAL' else None

print(json.dumps({
    'compile': compile_result,
    'run': {
        'stdout': run_stdout,
        'stderr': run_stderr,
        'code': $RUN_CODE,
        'signal': signal,
    }
}))
"

# Cleanup
rm -rf "$WORKDIR"
echo 1 > "$CGROUP_PATH/cgroup.kill" 2>/dev/null
sleep 0.1
rmdir "$CGROUP_PATH" 2>/dev/null
exit 0
