#!/usr/bin/env python3
"""WordPress.org guideline checks on the built plugin that need more than a regex.
Prints "level|rule|file|line|message" lines for wporg-check.sh. Standard library only.

    python3 -I guidelines.py --build <dir> --repo <dir> --slug <slug> [--hosts <file>] [--offline] [--skip rule,rule]

hosts         every outside host in the shipped code is described in readme.txt (guidelines 6, 7, 8, 9)
libraries     bundled libraries: GPL-compatible, maintained, current, not a copy of one WordPress ships (1, 8, 13)
minified      every minified or built file has human-readable source (4)
missing-files files the PHP requires or enqueues are in the zip (16; an activation fatal on review)
readme-extra  Tags, Tested up to, Contributors, a changelog entry for this version, Terms and Privacy links (12, 15)
css           CSS that hides other plugins' notices (11) or loads remote files (8)
"""
import argparse, json, os, re, sys, urllib.request

CODE_EXT = ('.php', '.js', '.mjs', '.css', '.html', '.json', '.svg', '.txt')
SKIP_DIRS = {'node_modules', '.git', 'freemius'}   # the Freemius SDK is reviewed by wp.org as it is
# Hosts that appear as links, namespaces or error-decoder URLs and are never requested.
NEVER_REQUESTED = {
    'www.w3.org', 'w3.org', 'schemas.wp.org', 'schema.org', 'json-schema.org', 'ns.adobe.com', 'purl.org',
    'localhost', 'example.com', 'example.org', 'www.example.com', 'wordpress.org', 'w.org', 'api.wordpress.org',
    'developer.wordpress.org', 'make.wordpress.org', 'gnu.org', 'www.gnu.org', 'opensource.org', 'creativecommons.org',
    'github.com', 'raw.githubusercontent.com', 'gist.github.com', 'developer.mozilla.org', 'react.dev', 'reactjs.org',
    'fb.me', 'babeljs.io', 'npmjs.com', 'www.npmjs.com', 'tc39.es', 'mths.be', 'feross.org', 'jquery.com',
    'jquery.org', 'sizzlejs.com', 'underscorejs.org', 'lodash.com', 'mozilla.org', 'www.mozilla.org',
    'reactrouter.com', 'redux.js.org', 'immerjs.github.io', 'mui.com', 'tanstack.com', 'emotion.sh', 'swiperjs.com',
    # Profile and share links in dashboards; their APIs and SDKs (graph.facebook.com, connect.facebook.net…) still count.
    'facebook.com', 'www.facebook.com', 'twitter.com', 'x.com', 'linkedin.com', 'www.linkedin.com',
    'instagram.com', 'www.instagram.com', 'youtube.com', 'www.youtube.com', 'youtu.be', 'pinterest.com', 'www.pinterest.com',
    'html.spec.whatwg.org', 'xmlns.com', 'ogp.me', 'goo.gl', 'bit.ly', 'stackoverflow.com', 'en.wikipedia.org',
    'www.iana.org', 'tools.ietf.org', 'datatracker.ietf.org', 'momentjs.com', 'getbootstrap.com', 'fontawesome.com',
    'getcomposer.org', 'packagist.org', 'php-fig.org', 'www.php-fig.org', 'apache.org', 'www.apache.org', 'xfa.org',
    'www.xfa.org', 'mozilla.github.io', 'regex101.com', 'browsehappy.com', 'tidelift.com', 'semver.org', 'spdx.org',
}
URL_RE = re.compile(r'(?:https?|wss?):\\?/\\?/([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})(?![a-z0-9-])([^\s"\'`)<>]{0,60})', re.I)
# Share links send the page to the service: wp.org asked for them under External Services (WhatsApp, LinkedIn…).
SHARE_RE = re.compile(r'/(sharer|share|sharing|shareArticle|intent/tweet|pin/create|send|submit)\b', re.I)
# Comments hold licence, author and documentation links, never requests.
COMMENTS_RE = re.compile(r'/\*.*?\*/|<!--.*?-->|%3C!--.*?--%3E|^\s*(//|#|\*).*$', re.S | re.M | re.I)

# WordPress ships these; a plugin enqueues the core handle instead of bundling a copy (guideline 13).
CORE_LIBS = {
    r'jquery(-\d[\d.]*)?(\.min)?\.js': 'jquery', r'jquery-ui(\.custom)?(\.min)?\.js': 'jquery-ui-*',
    r'jquery[.-]migrate(\.min)?\.js': 'jquery-migrate', r'react(\.production)?(\.min)?\.js': 'react',
    r'react-dom(\.production)?(\.min)?\.js': 'react-dom', r'moment(\.min)?\.js': 'moment',
    r'underscore(-min|\.min)?\.js': 'underscore', r'backbone(-min|\.min)?\.js': 'backbone',
    r'lodash(\.min)?\.js': 'lodash', r'imagesloaded(\.pkgd)?(\.min)?\.js': 'imagesloaded',
    r'masonry(\.pkgd)?(\.min)?\.js': 'masonry', r'clipboard(\.min)?\.js': 'clipboard',
    r'hoverintent(\.min)?\.js': 'hoverIntent', r'jquery\.form(\.min)?\.js': 'jquery-form',
    r'mediaelement(-and-player)?(\.min)?\.js': 'mediaelement', r'plupload(\.full)?(\.min)?\.js': 'plupload',
    r'tinymce(\.min)?\.js': 'wp-tinymce', r'thickbox\.js': 'thickbox', r'jquery\.color(\.min)?\.js': 'jquery-color',
    r'codemirror(\.min)?\.js': 'wp-codemirror (wp_enqueue_code_editor)', r'regenerator-runtime(\.min)?\.js': 'regenerator-runtime',
    r'(class-)?simplepie(\.php|\.inc)': 'SimplePie (fetch_feed())', r'(class\.)?phpmailer\.php': 'PHPMailer (wp_mail())',
    r'class-phpass\.php|passwordhash\.php': 'PHPass (wp_hash_password())',
}
# name pattern in a banner or file name -> (npm package for the latest version, problem or None)
LIBS = [
    (r'greensock|gsap', 'gsap', 'GSAP is not GPL-compatible (its "standard no-charge" licence restricts use); wp.org rejects it'),
    (r'fancyapps|fancybox', '@fancyapps/ui', 'Fancybox 4 and 5 are not GPL-compatible (commercial licence); use a GPL lightbox such as GLightbox or PhotoSwipe'),
    (r'highcharts', 'highcharts', 'Highcharts is not GPL-compatible (commercial licence)'),
    (r'magnific[ -]?popup', None, 'Magnific Popup is no longer maintained; wp.org asks for maintained libraries'),
    (r'owl\.?carousel', None, 'Owl Carousel is no longer maintained'),
    (r'slick(-carousel)?[ .]', None, 'Slick is no longer maintained (last release 2017)'),
    (r'tiny-slider', None, 'tiny-slider is no longer maintained'),
    (r'prettyphoto', None, 'prettyPhoto is unmaintained and has known XSS issues'),
    (r'colorbox', None, 'Colorbox is no longer maintained'),
    (r'font ?awesome', '@fortawesome/fontawesome-free', None),
    (r'sweetalert2', 'sweetalert2', None),
    (r'swiper', 'swiper', None), (r'chart\.js', 'chart.js', None), (r'\bplyr\b', 'plyr', None),
    (r'bootstrap', 'bootstrap', None), (r'highlight\.js', 'highlight.js', None), (r'select2', 'select2', None),
    (r'photoswipe', 'photoswipe', None), (r'glightbox', 'glightbox', None), (r'lightgallery', 'lightgallery', None),
    (r'video\.js', 'video.js', None), (r'hls\.js', 'hls.js', None), (r'dash\.js', 'dashjs', None),
    (r'leaflet', 'leaflet', None), (r'flatpickr', 'flatpickr', None), (r'dompurify', 'dompurify', None),
    (r'lottie', 'lottie-web', None), (r'isotope', 'isotope-layout', None), (r'splide', '@splidejs/splide', None),
    (r'tippy', 'tippy.js', None), (r'popper', '@popperjs/core', None), (r'three\.js|\bthree\b', 'three', None),
    (r'aos\b', 'aos', None), (r'animate\.css', 'animate.css', None),
]
BANNER_RE = re.compile(r'(?:/\*!?|//|@license|\*)\s*@?([A-Za-z][\w .@/-]{1,40}?)\s*(?:v|version[: ]*)?\s*(\d+\.\d+(?:\.\d+)?)\b', re.I)

out = []


def report(level, rule, file, line, msg):
    out.append(f'{level}|{rule}|{file}|{line}|{msg}')


def walk(root):
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS and not d.startswith('.')]
        for f in filenames:
            yield os.path.relpath(os.path.join(dirpath, f), root)


def read(path, limit=None):
    try:
        with open(path, encoding='utf-8', errors='replace') as fh:
            return fh.read(limit) if limit else fh.read()
    except OSError:
        return ''


def readme_text(build):
    return read(os.path.join(build, 'readme.txt'))


def section(readme, name):
    m = re.search(r'^==\s*' + name + r'\s*==\s*$(.*?)(?=^==\s|\Z)', readme, re.S | re.M | re.I)
    return m.group(1) if m else ''


def check_hosts(build, files, readme, allow_file):
    allowed = set(NEVER_REQUESTED)
    if allow_file and os.path.isfile(allow_file):
        for line in read(allow_file).splitlines():
            host = line.split('#')[0].strip().lower()
            if host:
                allowed.add(host)
    readme_l = readme.lower()
    seen = {}
    for rel in files:
        if not rel.endswith(CODE_EXT) or rel == 'readme.txt' or rel.endswith('.LICENSE.txt') or '/languages/' in '/' + rel:
            continue
        if rel.startswith('vendor/composer/') or '/vendor/composer/' in rel:
            continue
        text = read(os.path.join(build, rel))
        # Blank the comments out (keeping line numbers) so their links don't count.
        text = COMMENTS_RE.sub(lambda c: '\n' * c.group(0).count('\n'), text)
        for m in URL_RE.finditer(text):
            host = m.group(1).lower().rstrip('.')
            base = '.'.join(host.split('.')[-2:])
            social = base in ('facebook.com', 'twitter.com', 'x.com', 'linkedin.com', 'instagram.com', 'youtube.com', 'pinterest.com')
            share = bool(SHARE_RE.search(m.group(2) or '')) or host in ('api.whatsapp.com', 'wa.me', 'web.whatsapp.com')
            if not share and (host in allowed or (base in allowed and not social) or host.endswith('.wordpress.org') or (host.endswith('.w.org') and host != 'ps.w.org')):
                continue
            if host in readme_l or (base in readme_l and base not in ('google.com', 'googleapis.com', 'amazonaws.com')):
                continue
            if host not in seen:
                seen[host] = (rel, text.count('\n', 0, m.start()) + 1)
    for host, (rel, line) in sorted(seen.items()):
        report('error', 'undocumented-host', rel, line,
               f'{host} is in the shipped code but not in readme.txt. If the plugin contacts it, describe it under == External Services == '
               '(what is sent, when, Terms and Privacy links); if it is only a link that is never requested, list it in .github/wporg-hosts.txt')


def npm_latest(pkg, cache={}):
    if pkg in cache:
        return cache[pkg]
    try:
        with urllib.request.urlopen(f'https://registry.npmjs.org/{pkg.replace("/", "%2f")}/latest', timeout=10) as r:
            cache[pkg] = json.load(r).get('version')
    except Exception:
        cache[pkg] = None
    return cache[pkg]


def vtuple(v):
    return tuple(int(x) for x in re.findall(r'\d+', v)[:3]) + (0,) * (3 - len(re.findall(r'\d+', v)[:3]))


def check_libraries(build, files, readme, offline):
    third = (section(readme, 'Third[- ]Party Libraries') + section(readme, 'Credits')).lower()
    reported = set()
    for rel in files:
        base = os.path.basename(rel).lower()
        # The plugin's own source and webpack entries share names with libraries (a Masonry component).
        own = rel.startswith(('src/', 'build/')) or '/src/' in rel
        for pat, handle in CORE_LIBS.items():
            if not own and re.fullmatch(pat, base):
                report('error', 'core-library', rel, 1, f'WordPress ships {handle}; enqueue the core handle instead of bundling {base}')
        if not rel.endswith(('.js', '.css', '.php', '.LICENSE.txt')):
            continue
        head = read(os.path.join(build, rel), 4000)
        if rel.endswith('.php') and 'codestar-framework' in rel and base == 'codestar-framework.php':
            m = re.search(r'Version:\s*([\d.]+)', head)
            if m and vtuple(m.group(1)) < (2, 3, 1):
                report('error', 'library-version', rel, 1, f'Codestar Framework {m.group(1)} is out of date (2.3.1); use the copy in bpl-codestar')
            continue
        if rel.endswith('.php'):
            continue
        text = head if not rel.endswith('.LICENSE.txt') else read(os.path.join(build, rel))
        for m in BANNER_RE.finditer(text):
            name, version = m.group(1).strip().lower(), m.group(2)
            for pat, pkg, problem in LIBS:
                if not re.search(pat, name + ' '):
                    continue
                key = (pkg or pat, version)
                if key in reported:
                    break
                reported.add(key)
                if problem:
                    report('error', 'library-licence', rel, 1, f'{m.group(1).strip()} {version}: {problem}')
                    break
                if pkg == 'sweetalert2' and (11, 4, 9) <= vtuple(version) <= (11, 22, 3):
                    report('error', 'library-version', rel, 1, f'SweetAlert2 {version} makes remote calls without consent (11.4.9 to 11.22.3); update it')
                if pkg == '@fortawesome/fontawesome-free' and vtuple(version)[0] < 6:
                    report('error', 'library-version', rel, 1, f'Font Awesome {version} is out of date; bundle Font Awesome 6 or 7 locally')
                    break
                latest = None if offline or not pkg else npm_latest(pkg)
                if latest and vtuple(version) < vtuple(latest):
                    level = 'error' if vtuple(version)[0] < vtuple(latest)[0] else 'warning'
                    report(level, 'library-version', rel, 1, f'{m.group(1).strip()} {version} is out of date (latest {latest}); update it and its readme entry')
                if third and not re.search(pat, third):
                    report('warning', 'library-readme', rel, 1, f'{m.group(1).strip()} {version} is bundled but not listed under == Third-Party Libraries ==')
                break


def is_minified(text):
    lines = text.splitlines() or ['']
    return len(text) > 3000 and len(text) / max(len(lines), 1) > 500


def check_minified(build, repo, files, readme):
    third = (section(readme, 'Third[- ]Party Libraries') + section(readme, 'Source Code') + section(readme, 'Credits')).lower()
    shipped = set(files)
    for rel in files:
        if not rel.endswith(('.js', '.css')) or rel.endswith('.LICENSE.txt'):
            continue
        parts = rel.split('/')
        # build/ output: its source is src/ in the public repository the readme names (source-tag rule).
        if 'build' in parts:
            idx = parts.index('build')
            root = '/'.join(parts[:idx])
            src = os.path.join(root, 'src') if root else 'src'
            if not (os.path.isdir(os.path.join(repo, src)) or any(f.startswith(src + '/') for f in shipped)):
                report('error', 'minified', rel, 1, f'{"/".join(parts[:idx + 1])}/ ships without its source ({src}/ is not in the repository or the zip)')
            continue
        text = read(os.path.join(build, rel))
        if not (rel.endswith(('.min.js', '.min.css')) or is_minified(text)):
            continue
        plain = re.sub(r'\.min\.(js|css)$', r'.\1', rel)
        if plain != rel and plain in shipped:
            continue
        name = re.sub(r'(\.min)?\.(js|css)$', '', os.path.basename(rel)).lower()
        stem = re.split(r'[.-]', name)[0]
        if stem and len(stem) > 2 and stem in third:
            if not re.match(r'\s*(/\*|//)', text[:200]):
                report('warning', 'minified', rel, 1, 'Bundled minified file has no header comment (library name, version, licence, source link)')
            continue
        report('error', 'minified', rel, 1, 'Minified file with no readable source in the zip and no entry under == Third-Party Libraries == (name, version, source link)')


def check_missing_files(build, files):
    shipped = set(files)
    consts_path, consts_url = {}, {}
    php = [f for f in files if f.endswith('.php')]
    texts = {f: read(os.path.join(build, f)) for f in php}
    for rel, text in texts.items():
        d = os.path.dirname(rel)
        for m in re.finditer(r"define\(\s*['\"](\w+)['\"]\s*,\s*(plugin_dir_path\(\s*__FILE__\s*\)|__DIR__\s*\.\s*['\"]/?['\"]|dirname\(\s*__FILE__\s*\)\s*\.\s*['\"]/?['\"]|plugin_dir_url\(\s*__FILE__\s*\)|plugins_url\(\s*['\"]/?['\"]\s*,\s*__FILE__\s*\))", text):
            (consts_url if 'url' in m.group(2) else consts_path)[m.group(1)] = d
    req = re.compile(r"(?:require|include)(?:_once)?\s*\(?\s*(?:(__DIR__|dirname\(\s*__FILE__\s*\)|plugin_dir_path\(\s*__FILE__\s*\))|([A-Z][A-Z0-9_]+))\s*\.\s*['\"]([^'\"$]+\.php)['\"]")
    url = re.compile(r"(?:(plugin_dir_url\(\s*__FILE__\s*\))|([A-Z][A-Z0-9_]+))\s*\.\s*['\"]([^'\"$?]+\.(?:js|css))['\"]")
    for rel, text in texts.items():
        d = os.path.dirname(rel)
        for m in req.finditer(text):
            base = d if m.group(1) else consts_path.get(m.group(2))
            if base is None:
                continue
            target = os.path.normpath(os.path.join(base, m.group(3).lstrip('/')))
            if target not in shipped:
                report('error', 'missing-files', rel, text.count('\n', 0, m.start()) + 1, f'Requires {target}, which is not in the zip (activation fatal)')
        for m in url.finditer(text):
            base = d if m.group(1) else consts_url.get(m.group(2))
            if base is None:
                continue
            target = os.path.normpath(os.path.join(base, m.group(3).lstrip('/')))
            if target not in shipped:
                report('error', 'missing-files', rel, text.count('\n', 0, m.start()) + 1, f'Enqueues {target}, which is not in the zip (404 on every page that loads it)')


def check_readme_extra(build, readme, main_file):
    def field(name):
        m = re.search(r'^\s*' + name + r'\s*:\s*(.+)$', readme, re.M | re.I)
        return m.group(1).strip() if m else ''
    tags = [t for t in re.split(r'\s*,\s*', field('Tags')) if t]
    if len(tags) > 5:
        report('error', 'readme-extra', 'readme.txt', 1, f'{len(tags)} tags; wp.org uses only the first 5, and more reads as keyword stuffing (guideline 12)')
    for name in ('Tested up to', 'Contributors', 'License'):
        if not field(name):
            report('error', 'readme-extra', 'readme.txt', 1, f'readme.txt header has no {name}')
    version = ''
    m = re.search(r'^[\s*#@]*Version:\s*([^\s]+)', read(os.path.join(build, main_file)), re.M | re.I)
    if m:
        version = m.group(1)
    log = section(readme, 'Changelog')
    if version and log and not re.search(r'^=+\s*v?' + re.escape(version) + r'\b', log, re.M):
        report('warning', 'readme-extra', 'readme.txt', 1, f'== Changelog == has no entry for {version}')
    head = re.search(r'^[\s*#@]*License:\s*(.*)$', read(os.path.join(build, main_file)), re.M | re.I)
    lic = field('License') + ' ' + (head.group(1) if head else '')
    if lic.strip() and not re.search(r'GPL|GNU General Public|MIT|Apache|BSD|MPL|LGPL|Expat|ISC|Public Domain|CC0', lic, re.I):
        report('error', 'readme-extra', 'readme.txt', 1, f'Licence "{lic.strip()}" is not GPL-compatible (guideline 1)')
    header = read(os.path.join(build, main_file))
    hl = re.search(r'^[\s*#@]*License:\s*(.+)$', header, re.M | re.I)
    norm = lambda v: re.sub(r'[^a-z0-9]', '', v.lower().replace('version', 'v').replace('gnu general public license', 'gpl').replace('or later', '+').replace('orlater', '+'))
    if hl and field('License') and norm(hl.group(1)) != norm(field('License')):
        report('warning', 'readme-extra', 'readme.txt', 1, f'License differs: readme "{field("License")}", header "{hl.group(1).strip()}"')
    if not field('License URI'):
        report('warning', 'readme-extra', 'readme.txt', 1, 'readme.txt header has no License URI')
    if re.search(r'^[\s*#@]*Update URI:\s*(?!https?://(www\.)?wordpress\.org|w\.org)\S', header, re.M | re.I):
        report('error', 'self-updater', main_file, 1, 'Update URI header points away from WordPress.org, so wp.org updates stop (Guideline 8)')
    m = re.search(r'^===.*===\s*\n(?:[^\n]*:[^\n]*\n)+\s*\n([^\n=]+)', readme)
    if m and len(m.group(1).strip()) > 150:
        report('error', 'readme-extra', 'readme.txt', 1, f'Short description is {len(m.group(1).strip())} characters; wp.org cuts it at 150')
    services = section(readme, 'External Services')
    if services.strip() and not re.match(r'\s*(none|this plugin does not)', services, re.I):
        if not re.search(r'privacy', services, re.I) or not re.search(r'terms', services, re.I):
            report('error', 'readme-extra', 'readme.txt', 1, '== External Services == must link each service\'s Terms of Use and Privacy Policy')


def check_css(build, files):
    # A bare .notice in a selector list (not scoped under the plugin's own element) hides every plugin's notices.
    hide = re.compile(r'(^|[},])\s*((div|body)?\.(notice|update-nag|updated|error|notice-(warning|error|info|success))\b(?![-\w])[^{},\s>+~]*)\s*[,{][^{}]*?\{?[^{}]*display\s*:\s*none', re.I)
    remote = re.compile(r'(@import\s+(url\()?["\']?https?://|url\(\s*["\']?(https?:)?//)[^)"\']+', re.I)
    for rel in files:
        if not rel.endswith('.css'):
            continue
        text = read(os.path.join(build, rel))
        for m in hide.finditer(text):
            report('error', 'hide-notices', rel, text.count('\n', 0, m.start()) + 1, 'CSS hides admin notices (other plugins\' notices too); scope it to the plugin\'s own elements')
            break
        for m in remote.finditer(text):
            report('error', 'cdn', rel, text.count('\n', 0, m.start()) + 1, f'CSS loads a remote file: {m.group(0)[:120]}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--build', required=True)
    ap.add_argument('--repo', default='')
    ap.add_argument('--slug', required=True)
    ap.add_argument('--main', default='')
    ap.add_argument('--hosts', default='')
    ap.add_argument('--offline', action='store_true')
    ap.add_argument('--skip', default='')
    a = ap.parse_args()
    skip = set(filter(None, a.skip.split(',')))
    files = sorted(walk(a.build))
    readme = readme_text(a.build)
    main_file = a.main or f'{a.slug}.php'
    steps = [
        ('undocumented-host', lambda: check_hosts(a.build, files, readme, a.hosts)),
        ('libraries', lambda: check_libraries(a.build, files, readme, a.offline)),
        ('minified', lambda: check_minified(a.build, a.repo or a.build, files, readme)),
        ('missing-files', lambda: check_missing_files(a.build, files)),
        ('readme-extra', lambda: check_readme_extra(a.build, readme, main_file)),
        ('css', lambda: check_css(a.build, files)),
    ]
    for name, fn in steps:
        if name not in skip:
            fn()
    for line in out:
        if line.split('|')[1] not in skip:
            print(line)


if __name__ == '__main__':
    main()
