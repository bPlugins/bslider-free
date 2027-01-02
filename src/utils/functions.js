
import { assetsUrl } from './assetsUrl';


/** A wp-admin page, from admin_url() (b-slider.php adds `bSliderAdminUrl` to the editor scripts). */
export const adminPage = (path = '') => {
    const base = window.bSliderAdminUrl || String(window.ajaxurl || '').replace(/admin-ajax\.php$/, '');

    return `${base}${path}`;
};

export const adminUrl = () => adminPage('edit.php?post_type=bsb&page=b-slider#/pricing');


/** A box setting (top, right, bottom, left) in the order CSS reads it, whatever order it was saved in; any other object as it is. */
export const getBoxValue = object => {
    const sides = ['top', 'right', 'bottom', 'left'];

    return sides.every(side => side in (object || {})) ? sides.map(side => object[side] || '0').join(' ') : Object.values(object || {}).join(' ');
};

/** The post types a slider can show: posts, pages and WooCommerce products (the same list as Posts::POST_TYPES). */
export const POST_TYPES = ['post', 'page', 'product'];

/** Sources that draw their slides from a query rather than from the `Slides` panel. */
export const isPostSource = sourceType => 'posts' === sourceType || 'woo' === sourceType;

/** The plain one-slide-at-a-time slider — everything the grid, carousel and thumbnails layouts are not. */
export const isDefaultLayout = layoutType => !['carousel', 'grid', 'thumbnails'].includes(layoutType);

/**
 * The post type a slider queries and the taxonomies that go with it.
 *
 * `post_type` is what the query really runs against; `sourceType` only says whether the result is
 * rendered as products or as posts, and a slider saved before the post type dropdown existed has
 * nothing but that. Products keep their terms in `product_cat`/`product_tag`, so the pair has to
 * follow the post type rather than the source tile.
 */
export const postTypeTaxonomies = (postType, sourceType) => {
    const targetPostType = postType || ('woo' === sourceType ? 'product' : 'post');

    return {
        targetPostType,
        catTaxSlug: 'product' === targetPostType ? 'product_cat' : 'category',
        tagTaxSlug: 'product' === targetPostType ? 'product_tag' : 'post_tag',
    };
};

/**
 * One item of an attribute array with a single key replaced, leaving the rest untouched.
 *
 * `childType` reaches one level further in, for the items that keep a value inside an object of
 * their own.
 */
export const updateArrayItem = (list, index, type, val, childType = false) => (list || []).map((item, i) => {
    if (i !== index) {
        return item;
    }

    return childType
        ? { ...item, [type]: { ...(item?.[type] || {}), [childType]: val } }
        : { ...item, [type]: val };
});


export const filterSelected = (taxonomy, selected) => taxonomy?.map(tax => tax.id)?.filter(tax => (selected || []).indexOf(tax) !== -1);

/** Post Types text placement: 'overlay', 'below' or 'beside'; Default and Carousel only. */
export const postContentLayout = ({ sourceType, layoutType, contentLayout } = {}) => (
    'posts' === sourceType && ['default', 'carousel'].includes(layoutType) && ['below', 'beside'].includes(contentLayout) ? contentLayout : 'overlay'
);

/** Slide change time in ms (100–3000), or undefined to keep the layout's own. */
export const slideSpeedMs = ({ slideSpeed } = {}) => {
    const ms = Number(slideSpeed);

    return Number.isFinite(ms) && ms > 0 ? Math.min(Math.max(ms, 100), 3000) : undefined;
};

/** Right-to-left only where slides move sideways: Default, Thumbnails, and a horizontal Carousel. */
// The Center style always runs horizontally; every other style is drawn as Standard here.
export const isVerticalCarousel = (carousel = {}) => 'vertical' === carousel?.caroDirection && 'center' !== carousel?.carouselStyle;

export const isRtlSlider = ({ isRtl, layoutType, carousel = {}, sourceType } = {}) => {
    if (!isRtl) {
        return false;
    }

    if ('blocks' !== sourceType && 'carousel' === layoutType) {
        return !isVerticalCarousel(carousel);
    }

    return 'grid' !== layoutType || 'blocks' === sourceType;
};

export const checkDirection = (val) => {

    if (val === 'center center') {
        return { moveFromEdge: '0px' }
    } else {
        return { moveFromEdge: "50%" }
    }
}

/** Wheel changes slides and keeps the page still; at the first or last slide the page scrolls on. Returns the unbind. */
export const bindSlideWheel = (root, { step, rtl = false, lockMs = 800 }) => {
    let lockedUntil = 0;

    const onWheel = e => {
        // Pinch zoom on a trackpad arrives as a wheel with ctrlKey.
        if (e.ctrlKey) {
            return;
        }

        const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
        const delta = sideways ? (rtl ? -e.deltaX : e.deltaX) : e.deltaY;

        if (!delta) {
            return;
        }

        const slides = ownCarouselItems(root);
        const at = slides.findIndex(item => item.classList.contains('active'));

        if (at > -1 && (delta > 0 ? at === slides.length - 1 : 0 === at)) {
            return;
        }

        e.preventDefault();

        // A trackpad sends a burst of small wheels; one slide per burst.
        if (Date.now() < lockedUntil) {
            return;
        }

        lockedUntil = Date.now() + lockMs;
        step(delta > 0 ? 1 : -1);
    };

    root.addEventListener('wheel', onWheel, { passive: false });

    return () => root.removeEventListener('wheel', onWheel);
};

export const filterObject = (obj, callback) => Object.fromEntries(Object.entries(obj).filter(([key, val]) => callback(key, val)));
export const wordCount = content => content ? (content?.replace(/(<([^>]+)>)/gi, '').split(/\s+/) || [])?.length : 0;

export const filterPassword = (posts = [], has_password) => {
    if (!Array.isArray(posts)) {
        return [];
    }
    switch (has_password) {
        case 'true':
            return posts?.filter(p => p.password)
        case 'false':
            return posts?.filter(p => !p.password)
        default:
            return posts
    }
}


export const truncate = (str, nu_words) => {
    if (!str) return '';

    const words = str.split(/\s+/);
    const truncatedWords = words.slice(0, nu_words);
    return truncatedWords.join(' ');
};

export const strLength = (str) => str ? str.split(' ')?.length : 0;


/**
 * Ensures exactly one `.carousel-item` under `rootEl` carries `.active`.
 *
 * Every other sourceType bakes `active` onto the first `sliders` entry at attribute-default time,
 * but a `blocks` slider's slides are independent child blocks that can't know their position
 * among their siblings — so nothing sets `.active` for them at all unless this does. "Exactly
 * one", not "at least one": two can end up active at once when the same markup is mounted twice
 * (a slider nested inside another slider's slide), which would leave Bootstrap moving off one
 * slide while the other stays stranded on screen.
 */
export const ensureActiveCarouselItem = (rootEl) => {
    if (!rootEl) return;

    const items = ownCarouselItems(rootEl);
    const active = items.filter(el => el.classList.contains('active'));

    if (1 === active.length) return;

    active.slice(1).forEach(el => el.classList.remove('active'));

    if (0 === active.length && items[0]) {
        items[0].classList.add('active');
    }
};

/**
 * The `.carousel-item`s this slider is responsible for.
 *
 * A slide can hold another bSlider, whose slides must not be counted or touched by the outer
 * one — so ownership is by nearest `.bsbCarousel` ancestor, not by DOM depth. Depth alone would
 * miscount: the front end nests a `blocks` slide's items straight under `.carousel-inner`, while
 * the editor's own wrapper elements sit an extra level or two deeper.
 */
export const ownCarouselItems = (rootEl) => [...rootEl.querySelectorAll('.carousel-item')]
    .filter(el => el.closest('.bsbCarousel') === rootEl);

export const sanitizeHref = (url) => {
    if (!url) return '#';

    const raw = String(url).trim();

    // Block obvious XSS protocols
    const lowered = raw.toLowerCase();
    if (
        lowered.startsWith('javascript:') ||
        lowered.startsWith('data:') ||
        lowered.startsWith('vbscript:')
    ) {
        return '#';
    }

    // Allow common safe protocols + relative URLs
    if (
        lowered.startsWith('http://') ||
        lowered.startsWith('https://') ||
        lowered.startsWith('mailto:') ||
        lowered.startsWith('tel:') ||
        raw.startsWith('/') ||
        raw.startsWith('#')
    ) {
        return raw;
    }

    // Anything else -> block
    return '#';
};

/**
 * The new-slider sample pictures ship with the plugin. Blocks store them as `bsb-sample:n-39.jpg`;
 * blocks saved before 2.5.0 store the old bPlugins address. Both show the local copy, and nothing is
 * loaded from bPlugins (render.php does the same for the front end).
 */
const SAMPLE_PICTURE = /^(?:bsb-sample:|https:\/\/templates\.bplugins\.com\/wp-content\/uploads\/2025\/02\/)(n-3[789]\.jpg)$/;

/** The sample picture's file name (`n-39.jpg`), or null when the URL is not a sample picture. */
export const samplePictureName = (url) => SAMPLE_PICTURE.exec('string' === typeof url ? url : '')?.[1] || null;

/** The local address of a sample picture; any other URL comes back unchanged. */
export const localSamplePicture = (url) => {
    const name = samplePictureName(url);
    const base = assetsUrl();

    return name && base ? `${base}images/${name}` : url;
};

export const withLocalPlaceholders = (attributes) => {
    if (!Array.isArray(attributes?.sliders) || !attributes.sliders.some(slide => samplePictureName(slide?.img?.url))) {
        return attributes;
    }

    return {
        ...attributes,
        sliders: attributes.sliders.map(slide => samplePictureName(slide?.img?.url) ? { ...slide, img: { ...slide.img, url: localSamplePicture(slide.img.url) } } : slide),
    };
};

// Slider settings that end up in a <style> tag (Style.js, the lightbox). Any contributor can save the block's
// settings by hand, so curly brackets, backslashes and comment marks are dropped and nothing can close the rule it
// sits in. A value that still holds ; < > @ or a CSS function not listed here (url(), image-set() …) is not a colour,
// size, gradient or font, so it is dropped whole and the default is used, as is a setting whose name holds anything but
// letters, digits, - and _. The button's label (`button.text`) is not CSS and keeps its wording. The slides and the post
// query are cleaned on their own. render.php does the same on the front end.
const CSS_BREAKOUT = /[{}\\]|\/\*|\*\//g;

const CSS_FUNCTIONS = ['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch', 'color', 'color-mix', 'var', 'calc', 'min', 'max', 'clamp', 'linear-gradient', 'radial-gradient', 'conic-gradient', 'repeating-linear-gradient', 'repeating-radial-gradient', 'repeating-conic-gradient', 'cubic-bezier', 'light-dark', 'steps', 'translate', 'translatex', 'translatey', 'rotate', 'scale', 'skew', 'blur', 'brightness', 'contrast', 'drop-shadow', 'grayscale', 'saturate', 'opacity'];

const CSS_KEY = /^[A-Za-z0-9_-]+$/;

// Keyword-only typography settings: letters, digits, spaces and hyphens (`700`, `italic`, `line-through`).
const CSS_WORD_KEYS = ['fontWeight', 'fontStyle', 'textTransform', 'textDecoration'];

// Settings that hold words or links, not CSS: a quote (an apostrophe) is part of their text.
const TEXT_KEY = /(text|link|url|name|format|title)$/i;

// Also used by the Style panels, so a colour control never shows a saved value the front end would drop.
export const cssSafe = (value, isLabel = false, key = '') => {
    if ('string' === typeof value) {
        let cleaned = value.replace(CSS_BREAKOUT, '');

        if (isLabel) {
            return cleaned;
        }

        // Comment marks are checked again: removing them once can join `//**` into a new `/*`.
        if (/[;<>@]|\/\*|\*\//.test(cleaned)) {
            return '';
        }

        // A font name is saved without quotes; any quote in it is dropped, so it cannot open a CSS string.
        if ('fontFamily' === key) {
            cleaned = cleaned.replace(/["']/g, '');
        }

        if (CSS_WORD_KEYS.includes(key) && !/^[A-Za-z0-9 -]*$/.test(cleaned)) {
            return '';
        }

        // A quote would open a CSS string that swallows the rules after it, so a CSS value with one is dropped.
        if (!TEXT_KEY.test(key) && /["']/.test(cleaned)) {
            return '';
        }

        const calls = [...cleaned.matchAll(/(-?[a-z][a-z0-9-]*)?\s*\(/gi)].map(match => (match[1] || '').toLowerCase());

        return calls.every(name => '' === name || CSS_FUNCTIONS.includes(name)) ? cleaned : '';
    }

    if (Array.isArray(value)) {
        return value.map(item => cssSafe(item, false, key));
    }

    if (value && 'object' === typeof value) {
        return Object.fromEntries(Object.entries(value).filter(([itemKey]) => CSS_KEY.test(itemKey)).map(([itemKey, item]) => [itemKey, cssSafe(item, false, itemKey)]));
    }

    return value;
};

export const cssSafeAttributes = (attributes = {}) => Object.fromEntries(
    Object.entries(attributes || {}).map(([key, value]) => {
        if (['sliders', 'postsQuery'].includes(key)) {
            return [key, value];
        }

        const clean = cssSafe(value, false, key);

        return [key, 'button' === key && clean && 'object' === typeof clean && 'text' in (value || {}) ? { ...clean, text: cssSafe(value.text, true) } : clean];
    })
);

/** How long a slide stays, in milliseconds. An emptied field was saved as '' or null, and 0 or a tiny value makes the slides race. */
export const holdTime = (value) => {
    const ms = Number(value);

    return ms >= 100 ? ms : 2000;
};

/** Slides shown at once in a carousel: a whole number from 1 to 12. An emptied or odd value shows one. */
export const slideCount = (value) => Math.min(12, Math.max(1, parseInt(value, 10) || 1));

/** Space between carousel slides: a number or a length Swiper can read; anything else is 0. */
export const gapValue = (value) => ('number' === typeof value ? Math.max(0, value) : (parseFloat(value) >= 0 ? value : 0));

/** The slider id goes into CSS selectors: letters, digits, `-` and `_` only. */
export const cssSafeId = (id) => String(id ?? '').replace(/[^A-Za-z0-9_-]/g, '');

/** A YouTube or Vimeo page address: no video file, so it plays in the lightbox only and never goes into a <video> tag. */
export const isEmbedVideo = (url) => {
    try {
        const { hostname } = new URL(String(url || '').trim(), window.location.href);

        return /^(?:(?:[a-z0-9-]+\.)*youtube\.com|(?:www\.)?youtube-nocookie\.com|(?:www\.)?youtu\.be|(?:www\.|player\.)?vimeo\.com)$/i.test(hostname);
    } catch {
        return false;
    }
};

/**
 * A slide's video or picture URL, safe to hand to the lightbox: http(s) only, and nothing that could
 * break out of an attribute (quotes, angle brackets, spaces). Anything else gives `undefined`.
 */
export const safeMediaUrl = (url) => {
    const raw = String(url || '').trim();
    if (!raw) return undefined;

    try {
        const { protocol, href } = new URL(raw, window.location.href);

        // The lightbox knows the videos of YouTube's other hosts (music., gaming. …) by their www.youtube.com address.
        return ['http:', 'https:'].includes(protocol) && !/["<>`\s\\]/.test(href) ? href.replace(/^(https?:\/\/)(?:[a-z0-9-]+\.)+(?=youtube\.com\/)/i, '$1www.').replace(/^(https?:\/\/)www\.(?=youtu\.be\/)/i, '$1') : undefined;
    } catch {
        return undefined;
    }
};

/**
 * What the lightbox writes under the picture — the `Caption` setting.
 *
 * **One resolver, because four renderers ask the question.** `ImageItem`, `PostItem`, `WooItem` and
 * the two grid renderers each draw a lightbox trigger, and a caption that meant something different
 * in one of them would be a second description of the same setting.
 *
 * Off answers `''`, and the callers then leave `data-caption` off altogether.
 *
 * The Premium build adds a `custom` mode, where each slide carries its own caption text. Here the
 * three sources are the ones a slide already has, so an unknown mode simply resolves to nothing.
 *
 * @param {string} mode    `none` | `image` | `title` — the `lightbox.caption` setting.
 * @param {object} sources `{ imageCaption, title }`, whichever the caller has.
 * @return {string} The caption text, or `''` where there is to be no caption at all.
 */
export const lightboxCaption = (mode, sources = {}) => {
    const { imageCaption = '', title = '' } = sources;

    const picked = {
        image: imageCaption || '',
        title: title || ''
    }[mode] || '';

    return stripCaptionTags(picked);
};

/**
 * Caption text with its markup taken out.
 *
 * Peekbox shows a caption as HTML, so whatever reaches it is parsed as markup — and the
 * strings here are not all ours to trust: an image caption is typed into the media library and a post
 * title can hold whatever an editor put there. `<img onerror>` in either would run.
 *
 * Tags are removed rather than escaped, because a caption is one line of text under a picture: markup
 * in it is either an accident or an attack, and neither is worth rendering.
 */
const stripCaptionTags = value => String(value || '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Markup as the words a screen reader should hear — tags gone, entities decoded.
 *
 * render.php hex-escapes the JSON it prints, so titles arrive with their entities intact (`&amp;`)
 * instead of decoded by the browser on the way in. That is right for `dangerouslySetInnerHTML`, but an
 * `aria-label` is plain text and would read the entity out. `DOMParser` documents are inert: nothing
 * in them loads or runs.
 */
export const plainText = value => new DOMParser()
    .parseFromString(String(value || '').replace(/<[^>]*>/g, ' '), 'text/html')
    .documentElement.textContent
    .replace(/\s+/g, ' ')
    .trim();
