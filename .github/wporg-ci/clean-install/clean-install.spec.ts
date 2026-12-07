import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';

/**
 * What wp.org checks on a clean install with WP_DEBUG on (bPlugins closures, Dec 2026): activation
 * is silent and leaves other plugins alone, nothing contacts another server without consent or
 * disclosure, nothing is embedded in wp-admin, and no screen logs a PHP notice.
 */

const OUT = process.env.WPORG_OUT || `${__dirname}/out`;
const SLUG = process.env.WPORG_SLUG!;
const MAIN = process.env.WPORG_MAIN || `${SLUG}.php`;
const PLUGIN = `${SLUG}/${MAIN}`;
const FRONT_SELECTOR = process.env.WPORG_FRONT_SELECTOR || '';
const EXTRA_SCREENS = (process.env.WPORG_SCREENS || '').split('\n').filter(Boolean);

// WordPress core itself loads avatars and emoji from these; nothing else may be contacted.
const CORE_HOSTS = ['secure.gravatar.com', 's.w.org'];
// wp-admin may also reach hosts the readme names in backticks on its "**Service:**" lines (External Services).
const readme = readFileSync(`${process.env.WPORG_PLUGIN_DIR}/readme.txt`, 'utf8');
const SERVICE_HOSTS = (readme.match(/^\* \*\*Service:\*\*.*$/gm) || [])
    .flatMap((line) => line.match(/`[^`]+`/g) || [])
    .map((code) => code.slice(1, -1).replace(/^https?:\/\//, '').split(/[/?#]/)[0])
    .filter((host) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host));

type Problem = { where: string; what: string };
// The plugin's own CSS and JS, by the step that loaded them (assets belong only on screens that use them).
const assets: { where: string; url: string }[] = [];
// Requests to disclosed outside hosts, by step.
const serviceRequests: { where: string; url: string }[] = [];
// GitHub reads ::warning:: lines from the log; locally they print as they are.
const warn = (msg: string) => console.log(`::warning::${msg}`);

const watch = (context: BrowserContext, base: string, problems: Problem[], where: () => string, allowed: string[] = []) => {
    const origin = new URL(base).origin;
    context.on('request', (request) => {
        const url = request.url();
        if (/^(data|blob|about):/.test(url) || url.startsWith(origin)) return;
        const host = new URL(url).hostname;
        if (host === 'localhost' || host === '127.0.0.1' || CORE_HOSTS.includes(host)) return;
        if (allowed.includes(host) || SERVICE_HOSTS.includes(host)) {
            serviceRequests.push({ where: where(), url });
            if (allowed.includes(host)) return;
        }
        problems.push({ where: where(), what: `request to another host: ${url.slice(0, 160)}` });
    });
    context.on('request', (request) => {
        const url = request.url();
        if (url.includes(`/wp-content/plugins/${SLUG}/`) && /\.(js|css)(\?|$)/.test(url)) assets.push({ where: where(), url });
    });
    // A missing plugin file (removed from the zip but still enqueued) is an error too.
    context.on('response', (response) => {
        if (response.url().includes(`/wp-content/plugins/${SLUG}/`) && response.status() >= 400) {
            problems.push({ where: where(), what: `${response.status()} for ${response.url().slice(0, 160)}` });
        }
    });
    context.on('page', (page) => {
        page.on('pageerror', (error) => {
            // The browser cancels a view transition when the test navigates away mid-animation: not a plugin bug.
            if (/Transition was aborted|ViewTransition/i.test(error.message)) return;
            problems.push({ where: where(), what: `JS error: ${error.message.slice(0, 200)}` });
        });
    });
};

const phpOutput = async (page: Page) => {
    const text = await page.locator('body').innerText().catch(() => '');
    return (text.match(/(Fatal error|Parse error|Warning|Notice|Deprecated): .{0,160}/g) || []).slice(0, 3);
};

const menuLinks = (page: Page) =>
    page.locator('#adminmenu a[href]').evaluateAll((links) =>
        Array.from(new Set(links.map((a) => (a as HTMLAnchorElement).href))));

test('clean install: silent activation, no remote requests, no PHP notices', async ({ browser, baseURL }) => {
    const problems: Problem[] = [];
    let step = 'login';

    const admin = await browser.newContext();
    watch(admin, baseURL!, problems, () => step, SERVICE_HOSTS);
    const page = await admin.newPage();

    // Post the form directly: the login page re-focuses the username field after load, and typing races it.
    await page.goto('/wp-login.php', { waitUntil: 'load' });
    await page.request.post('/wp-login.php', {
        form: { log: 'admin', pwd: 'password', testcookie: '1', 'wp-submit': 'Log In', redirect_to: '/wp-admin/' },
    });
    await page.goto('/wp-admin/', { waitUntil: 'load' });
    await expect(page.locator('#adminmenu'), 'logged in to wp-admin').toBeVisible();

    step = 'activate';
    await page.goto('/wp-admin/plugins.php', { waitUntil: 'load' });
    const before = await menuLinks(page);
    const row = page.locator(`tr[data-plugin="${PLUGIN}"]:not(.plugin-update-tr)`);
    await expect(row, `${PLUGIN} is listed on Plugins`).toHaveCount(1);
    const [landing] = await Promise.all([
        page.waitForNavigation({ waitUntil: 'load' }),
        row.locator('.activate a').click(),
    ]);
    expect.soft(landing?.status(), `page after activation (${page.url()}) loads`).toBeLessThan(400);
    const notices = await page.locator('#wpbody-content').innerText().catch(() => '');
    expect.soft(notices, 'activation printed output').not.toMatch(/unexpected output/i);
    expect.soft(await phpOutput(page), 'PHP errors after activation').toEqual([]);

    await page.goto('/wp-admin/plugins.php', { waitUntil: 'load' });
    await expect(page.locator(`tr[data-plugin="${PLUGIN}"]:not(.plugin-update-tr)`), 'the plugin is active').toHaveClass(/\bactive\b/);
    await expect(page.locator('tr[data-plugin="hello.php"]'), 'another plugin stays active').toHaveClass(/\bactive\b/);

    // The screens the plugin added to the admin menu, plus the block editor and any listed in the config.
    const added = (await menuLinks(page)).filter((href) => !before.includes(href) && new URL(href).origin === new URL(baseURL!).origin);
    const screens = [...added.map((href) => href.replace(/^https?:\/\/[^/]+/, '')), '/wp-admin/post-new.php?post_type=page', '/wp-admin/index.php', ...EXTRA_SCREENS];
    console.log(`screens: ${screens.join(', ')}`);

    // An opt-in screen (Freemius or another) must not send anything when skipped either.
    for (const path of screens) {
        step = path;
        const response = (await page.goto(path, { waitUntil: 'load' })) ?? (await page.reload({ waitUntil: 'load' }));
        const skip = page.locator('#skip_activation, .fs-actions .button-secondary').first();
        if (await skip.isVisible().catch(() => false)) {
            await skip.click().catch(() => {});
            await page.waitForLoadState('load');
        }
        expect.soft(response?.status(), `${path} loads`).toBeLessThan(400);
        await page.waitForTimeout(2_000);
        expect.soft(await phpOutput(page), `PHP errors on ${path}`).toEqual([]);
        const iframes = await page.locator('#wpbody iframe:not([name="editor-canvas"])').evaluateAll((list) =>
            list.map((f) => (f as HTMLIFrameElement).src || '(no src)'));
        expect.soft(iframes, `iframes on ${path} (link out in a new tab instead)`).toEqual([]);
    }

    // Screens that have nothing to do with the plugin: it should load nothing there (Guideline 11).
    for (const path of ['/wp-admin/plugins.php', '/wp-admin/index.php']) {
        step = `unrelated ${path}`;
        await page.goto(path, { waitUntil: 'load' });
        await page.waitForTimeout(1_000);
    }

    step = 'front end';
    const guest = await browser.newContext();
    watch(guest, baseURL!, problems, () => step);
    const front = await guest.newPage();
    const response = await front.goto('/front/', { waitUntil: 'load' });
    expect.soft(response?.status(), 'front-end page loads').toBeLessThan(400);
    if (FRONT_SELECTOR) {
        // Rendered, not necessarily visible: a block with default attributes may be empty.
        await expect.soft(front.locator(FRONT_SELECTOR).first(), `${FRONT_SELECTOR} is on the front-end page`).toBeAttached({ timeout: 15_000 });
    }
    await front.waitForTimeout(2_000);
    expect.soft(await phpOutput(front), 'PHP errors on the front end').toEqual([]);

    // Credit links (Guideline 10: opt-in only), here and on a page without the plugin's content.
    const credits = async (where: string) => {
        const links = await front.locator('a[href*="bplugins.com"], a[href*="bplugins.org"]').evaluateAll((list) =>
            list.map((a) => (a as HTMLAnchorElement).href));
        if (links.length) warn(`${where} links to ${links[0]}: a credit link must be off by default (Guideline 10)`);
    };
    await credits('the front-end page with the plugin');
    step = 'unrelated front page';
    await front.goto('/plain/', { waitUntil: 'load' });
    await front.waitForTimeout(1_000);
    await credits('a page without the plugin');
    // Third-party scripts (embeds, SDKs) belong only where the block or shortcode is used.
    for (const r of serviceRequests.filter((x) => x.where.startsWith('unrelated'))) {
        warn(`${r.where.replace('unrelated ', '')} requests ${r.url.slice(0, 120)}: load third-party scripts only where the feature renders`);
    }
    const unrelated = assets.filter((a) => a.where.startsWith('unrelated'));
    for (const where of [...new Set(unrelated.map((a) => a.where))]) {
        const files = [...new Set(unrelated.filter((a) => a.where === where).map((a) => a.url.replace(/^.*\/wp-content\/plugins\//, '').replace(/\?.*$/, '')))];
        warn(`${where.replace('unrelated ', '')} loads ${files.length} plugin asset(s) it doesn't use: ${files.slice(0, 4).join(', ')} (enqueue only where needed)`);
    }

    // WP_DEBUG_DISPLAY is on, as on a reviewer's site; the log catches what no page showed (AJAX, REST,
    // redirects). Every line counts: a clean site with only Hello Dolly logs nothing.
    const log = existsSync(`${OUT}/debug.log`) ? readFileSync(`${OUT}/debug.log`, 'utf8') : '';
    const lines = log.split('\n').filter((line) => line.trim() !== '').map((line) => line.slice(0, 300));
    expect.soft(lines, 'debug.log on a clean site with the plugin active').toEqual([]);

    // Each problem once, with the first screen it showed up on.
    const unique = problems.filter((p, i) => problems.findIndex((q) => q.what === p.what) === i);
    expect.soft(unique, 'remote requests, missing plugin files or JS errors').toEqual([]);

    await guest.close();
    await admin.close();
});
