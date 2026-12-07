#!/usr/bin/env python3
"""Guideline 5 text checks for wporg-check.sh: translations hold only strings the code has, and no
user-facing string reads as gating. Prints level|file|message lines.

    python3 -I wporg-strings.py <plugin-dir> <text-domain>
"""
import json, os, re, sys

d, domain = sys.argv[1], sys.argv[2]
lang = os.path.join(d, 'languages')


def msgids(path):
    ids, cur, key = set(), None, None
    for line in open(path, encoding='utf-8'):
        line = line.rstrip('\n')
        m = re.match(r'^(msgctxt|msgid|msgid_plural|msgstr(?:\[\d+\])?) "(.*)"$', line)
        if m:
            if key == 'msgid' and cur is not None:
                ids.add(cur)
            key, cur = m.group(1), m.group(2)
        elif line.startswith('"') and key is not None:
            cur += line[1:-1]
        else:
            if key == 'msgid' and cur is not None:
                ids.add(cur)
            key, cur = None, None
    if key == 'msgid' and cur is not None:
        ids.add(cur)
    ids.discard('')
    out = set()
    for i in ids:
        try:
            out.add(bytes(i, 'utf-8').decode('unicode_escape').encode('latin-1').decode('utf-8'))
        except (UnicodeDecodeError, UnicodeEncodeError):
            out.add(i)
    return out


pot = os.path.join(lang, domain + '.pot')
if not os.path.isfile(pot):
    if os.path.isdir(lang) and any(n.endswith(('.po', '.json')) for n in os.listdir(lang)):
        print(f'warning|languages/{domain}.pot|No .pot for text domain {domain}; translations cannot be checked')
    sys.exit()

known = msgids(pot)
esc = re.escape(domain)
for name in sorted(os.listdir(lang)):
    path = os.path.join(lang, name)
    rel = 'languages/' + name
    if re.match(esc + r'-.+\.po$', name):
        stale = msgids(path) - known
        if stale:
            print(f'error|{rel}|{len(stale)} string(s) the code no longer has, e.g. "{sorted(stale)[0][:70]}". Regenerate the .pot and merge the .po files.')
    elif re.match(esc + r'-.+-[0-9a-f]{32}\.json$', name):
        data = json.load(open(path, encoding='utf-8'))
        src = data.get('source', '')
        if not os.path.isfile(os.path.join(d, src)):
            print(f'error|{rel}|source {src} is not in the plugin; WordPress never loads this file')
        msgs = data.get('locale_data', {}).get('messages', {})
        stale = [k.split('\x04')[-1] for k in msgs if k and k.split('\x04')[-1] not in known]
        if stale:
            print(f'error|{rel}|{len(stale)} string(s) the code no longer has, e.g. "{stale[0][:70]}"')

# Naming a Pro-only feature in an upsell is allowed; calling a feature locked, or offering to unlock it, is not.
gating = re.compile(r'\bunlock|\blocked\b', re.I)
for s in sorted(known):
    if gating.search(s):
        print(f'warning|languages/{domain}.pot|User-facing string says locked or unlock: "{s[:80]}"')
