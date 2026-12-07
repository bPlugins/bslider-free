
import { produce } from 'immer';


export const adminUrl = () => {
    return window.location.origin + '/wp-admin/edit.php?post_type=bsb&page=b-slider#/pricing';
}


/** Where every `Premium` card sends people to see the feature working. */
export const DEMO_URL = 'https://bplugins.com/products/b-slider/#demos';

export const getBoxValue = object => Object.values(object).join(" ");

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
export const updateArrayItem = (list, index, type, val, childType = false) => produce(list, draft => {
    if (childType) {
        draft[index][type][childType] = val;
    } else {
        draft[index][type] = val;
    }
});


export const strToIntArr = str => str?.trim().split(',').map(id => id ? parseInt(id) : id);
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
// Direction applies to Standard and Ticker only; Center, Grid and 3D always ran horizontally.
export const isVerticalCarousel = (carousel = {}) => 'vertical' === carousel?.caroDirection && ['standard', 'ticker'].includes(carousel?.carouselStyle || 'standard');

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

export const tabController = () => {
    setTimeout(() => {
        const panelBodies = document.querySelectorAll('.components-panel__body-title button');
        panelBodies.forEach(item => {
            item.addEventListener('click', clickEveryItem);
        });

        function clickEveryItem() {
            this.removeEventListener('click', clickEveryItem);
            panelBodies.forEach(item => {
                if (item.getAttribute('aria-expanded') === 'true' && !item.isEqualNode(this)) {
                    item.click();
                }
            });
            setTimeout(() => {
                this.addEventListener('click', clickEveryItem);
            }, 500);
        }
    }, 500);
};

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

// Mouse Drag slide 
var oldx = 0;
export function slideStart(event) {
    oldx = event.pageX;
}

export function slideEnd(event) {
    // Right to left: dragging right brings the next slide.
    const forward = this.closest?.('.bsb-rtl') ? event.pageX > oldx : event.pageX < oldx;

    if (event.pageX === oldx) {
        return;
    }
    jQuery(this).carousel(forward ? 'next' : 'prev');
}



export const filterNaN = array => array?.filter(id => id && !isNaN(id));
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


export const wp_post_truncateText = (text, wordLimit = 20) => {
    let words = text.split(" ");
    return words?.length > wordLimit ? words.slice(0, wordLimit).join(" ") + "..." : text;
}

export const truncate = (str, nu_words) => {
    if (!str) return '';

    const words = str.split(/\s+/);
    const truncatedWords = words.slice(0, nu_words);
    return truncatedWords.join(' ');
};

export const strLength = (str) => str ? str.split(' ')?.length : 0;


export const getEmbedUrl = (video) => {
    if (!video?.url) return null;

    const url = video.url;

    // Check for YouTube URL
    if (url.includes("youtube.com") || url.includes("youtu.be")) {
        const videoId = url.includes("youtu.be")
            ? url.split("/").pop()
            : new URLSearchParams(new URL(url).search).get("v");
        return `https://www.youtube.com/embed/${videoId}`;
    }

    // Check for Vimeo URL
    if (url.includes("vimeo.com")) {
        const videoId = url.split("/").pop();
        return `https://player.vimeo.com/video/${videoId}`;
    }

    return null;
};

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
 * blocks saved before 2.4.1 store the old bPlugins address. Both show the local copy, and nothing is
 * loaded from bPlugins (render.php does the same for the front end).
 */
const SAMPLE_PICTURE = /^(?:bsb-sample:|https:\/\/templates\.bplugins\.com\/wp-content\/uploads\/2025\/02\/)(n-3[789]\.jpg)$/;

/** The sample picture's file name (`n-39.jpg`), or null when the URL is not a sample picture. */
export const samplePictureName = (url) => SAMPLE_PICTURE.exec('string' === typeof url ? url : '')?.[1] || null;

/** The local address of a sample picture; any other URL comes back unchanged. */
export const localSamplePicture = (url) => {
    const name = samplePictureName(url);
    const base = 'undefined' !== typeof window ? window.bsbAssetsUrl : '';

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
// settings by hand, so nothing in them may close the rule it sits in or start or end a CSS comment: curly
// brackets, backslashes and comment marks are dropped. Real colours, sizes, gradients, fonts and url(...) never
// contain them. The slides and the post query are cleaned on their own. render.php does the same on the front end.
const CSS_BREAKOUT = /[{}\\]|\/\*|\*\//g;

const cssSafe = (value) => {
    if ('string' === typeof value) {
        return value.replace(CSS_BREAKOUT, '');
    }

    if (Array.isArray(value)) {
        return value.map(cssSafe);
    }

    if (value && 'object' === typeof value) {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, cssSafe(item)]));
    }

    return value;
};

export const cssSafeAttributes = (attributes = {}) => Object.fromEntries(
    Object.entries(attributes || {}).map(([key, value]) => [key, ['sliders', 'postsQuery'].includes(key) ? value : cssSafe(value)])
);

/** The slider id goes into CSS selectors: letters, digits, `-` and `_` only. */
export const cssSafeId = (id) => String(id ?? '').replace(/[^A-Za-z0-9_-]/g, '');

/**
 * A slide's video or picture URL, safe to hand to Peekbox.
 *
 * Peekbox builds its video player by pasting the URL into `<source src="{{src}}">` as a string, so a
 * quote in the URL would end the attribute and let the rest add its own. `URL` percent-encodes quotes
 * in the path and query, but not in the host, so whatever still holds one after parsing is refused.
 * Anything that is not http(s), or not a URL at all, gives `undefined`.
 */
export const safeMediaUrl = (url) => {
    const raw = String(url || '').trim();
    if (!raw) return undefined;

    try {
        const { protocol, href } = new URL(raw, window.location.href);

        return ['http:', 'https:'].includes(protocol) && !/["<>`\s\\]/.test(href) ? href : undefined;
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
 * **Off is the absence of the attribute, not an empty one.** Peekbox reads `data-caption` off the
 * trigger's dataset, and an empty string still counts as a caption — it renders the caption element,
 * which changes the layout of every existing lightbox. So this answers `''` and the callers leave the
 * attribute off altogether, which is what `none` has to mean for a setting that ships off.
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
 * Peekbox assigns a caption through `innerHTML`, so whatever reaches it is parsed as markup — and the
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
