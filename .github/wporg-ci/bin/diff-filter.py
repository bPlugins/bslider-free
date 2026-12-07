#!/usr/bin/env python3
"""Keeps only the lint findings on lines a change added or edited, so new code must be clean while
old code doesn't block every pull request. Reads PHPCS or ESLint JSON on stdin.

    phpcs --report=json ... | python3 -I diff-filter.py --base <ref> --tool phpcs --repo <dir>
    eslint --format json ... | python3 -I diff-filter.py --base <ref> --tool eslint --repo <dir>

Prints GitHub annotations when GITHUB_ACTIONS is set, plain lines otherwise. Exit 1 on any error kept.
"""
import argparse, json, os, re, subprocess, sys

ap = argparse.ArgumentParser()
ap.add_argument('--base', required=True)
ap.add_argument('--tool', choices=['phpcs', 'eslint'], required=True)
ap.add_argument('--repo', default='.')
a = ap.parse_args()
gh = bool(os.environ.get('GITHUB_ACTIONS'))
repo = os.path.realpath(a.repo)


def changed_lines(rel):
    """Lines of the working-tree file that differ from the base commit."""
    out = subprocess.run(['git', '-C', repo, 'diff', '-U0', a.base, '--', rel], capture_output=True, text=True).stdout
    lines = set()
    for m in re.finditer(r'^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@', out, re.M):
        start, count = int(m.group(1)), int(m.group(2) or 1)
        lines.update(range(start, start + count))
    if not out and subprocess.run(['git', '-C', repo, 'ls-files', '--error-unmatch', rel], capture_output=True).returncode:
        return None   # untracked: every line is new
    return lines


raw = sys.stdin.read()
try:
    data = json.loads(raw[raw.index('{') if a.tool == 'phpcs' else raw.index('['):])
except (ValueError, json.JSONDecodeError):
    print(raw)
    sys.exit(1 if raw.strip() else 0)

items = []   # (rel, line, level, message, rule, fixable)
if a.tool == 'phpcs':
    for path, info in data.get('files', {}).items():
        for msg in info.get('messages', []):
            items.append((path, msg['line'], msg['type'].lower(), msg['message'], msg['source'], msg.get('fixable', False)))
else:
    for f in data:
        for msg in f.get('messages', []):
            items.append((f['filePath'], msg.get('line', 1), 'error' if msg.get('severity') == 2 else 'warning', msg['message'], msg.get('ruleId') or 'eslint', msg.get('fix') is not None))

cache, kept, hidden, fixable = {}, [], 0, 0
for path, line, level, message, rule, fix in items:
    rel = os.path.relpath(os.path.realpath(path), repo) if os.path.isabs(path) else path
    if rel not in cache:
        cache[rel] = changed_lines(rel)
    lines = cache[rel]
    if lines is not None and line not in lines:
        hidden += 1
        continue
    kept.append((rel, line, level, message, rule))
    fixable += 1 if fix else 0

errors = 0
for rel, line, level, message, rule in sorted(kept):
    errors += level == 'error'
    if gh:
        print(f'::{level} file={rel},line={line}::{message} [{rule}]')
    else:
        print(f'[{level}] {rel}:{line} {message} [{rule}]')
fix_hint = {'phpcs': 'phpcbf <file>', 'eslint': 'eslint --fix <file> (or wp-scripts lint-js --fix)'}[a.tool]
print(f'   {len(kept)} finding(s) on changed lines ({errors} error(s)); {hidden} on lines this change did not touch were left out'
      + (f'; {fixable} can be fixed automatically: {fix_hint}' if fixable else ''))
sys.exit(1 if errors else 0)
