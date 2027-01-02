import { __ } from '@wordpress/i18n';
import Peekbox from 'peekbox';
import 'peekbox/style.css';
import { getTypoCSS } from '../../../bpl-tools/utils/getCSS';
import { fontLinkCSS } from './fontLink';
import { cssSafeAttributes, safeMediaUrl } from './functions';
import { assetsUrl } from './assetsUrl';

export const controlsHandler = (controls) => {
    const newControls = [];
    Object.keys(controls).map(item => {
        if (controls[item]) {
            newControls.push(item);
        }
    });
    return newControls;
};

/* Buttons the player always shows (volume, settings, fullscreen) or never shows (PIP, AirPlay, download). */
const FIXED_CONTROLS = { volume: true, pip: false, airplay: false, settings: true, download: false, fullscreen: true };

/* Plyr's icons and blank video from this plugin, so no player ever fetches them from cdn.plyr.io. */
const plyrAssets = () => {
    const base = assetsUrl();

    // Without the folder: no icon sprite, and an empty blank video, which the browser does not fetch.
    return base
        ? { iconUrl: `${base}plyr/plyr.svg`, blankVideo: `${base}plyr/blank.mp4` }
        : { loadSprite: false, blankVideo: '' };
};

export const plyrConfig = (attributes) => {
    const { videoConf } = attributes;
    const { controls = {}, repeat, muted } = videoConf;
    const mutedProps = muted ? { storage: { enabled: false, key: 'plyr' }, volume: 0 } : {};

    return {
        ...plyrAssets(),
        controls: controlsHandler({ ...controls, ...FIXED_CONTROLS }),
        clickToPlay: true,
        loop: { active: repeat },
        muted,
        ...mutedProps,
        hideControls: true,
        playsinline: true
    }
}

export const plyrInt = (id, videoRefs, hiddenVideoRefs, attributes) => {


    // const carouselElement = document.getElementById(`bsbCarousel-${id}`);

    // Initialize Plyr for each video
    const prevEle = document.getElementById(`bsbCarousel-prev-${id}`);
    const nextEle = document.getElementById(`bsbCarousel-next-${id}`);
    const { videoConf } = attributes;
    const { isAutoPlay } = videoConf;

    videoRefs?.current?.forEach((carouselItem, index) => {

        // if (videoRefs.current[index].plyr) {
        //     videoRefs.current[index]?.plyr.destroy();
        // }

        if (carouselItem) {
            // Destroy existing Plyr instance before reinitializing
            if (carouselItem.plyr) {

                carouselItem.plyr.destroy();
            }


            if (hiddenVideoRefs.current?.length) {
                carouselItem.innerHTML = '';
                carouselItem.appendChild(hiddenVideoRefs.current[index].querySelector('video').cloneNode(true))
            }
            const videoTag = carouselItem.querySelector('video');
            const player = new Plyr(videoTag, plyrConfig(attributes));

            // Store Plyr instance for future use
            videoRefs.current[index].plyr = player;

            player.on('play', () => {
                if (prevEle) prevEle.style.display = 'none';
                if (nextEle) nextEle.style.display = 'none';
            });

            player.on('pause', () => {
                if (prevEle) prevEle.style.display = 'block';
                if (nextEle) nextEle.style.display = 'block';
            });

            if (isAutoPlay && (carouselItem.classList.contains('active') || carouselItem.closest('.carousel-item')?.classList.contains('active'))) {
                player.play();
            }
        }
    });
    // carouselElement.addEventListener('slid.bs.carousel', () => {
    // 
    //     if (isAutoPlay) {
    //         const activeItem = carouselElement.querySelector('.carousel-item.active');
    //         const videoTag = activeItem?.querySelector('video');

    //         if (videoTag?.plyr) {
    //             videoTag.plyr.play();
    //         }
    //     }
    // });
}

export const manageVideo = (player) => {
    //orientation
    if (window?.innerWidth < 992) {
        player.on("enterfullscreen", () => {
            screen?.orientation?.lock("landscape");
        });

        player.on("exitfullscreen", () => {
            screen?.orientation?.lock("portrait");
        });
    }
}

/** Our own class and trigger attribute, so another plugin's Peekbox never restyles or captures this lightbox. */
export const LIGHTBOX_CLASS = 'bsb-lightbox';
export const GALLERY_ATTR = 'data-bsb-gallery';

/* Every word the viewer shows or reads out, in the site's language. {current}, {total} and {n} are filled in by Peekbox. */
const lightboxLabels = () => ({
    dialog: __('Gallery', 'b-slider'),
    hint: __('Use the arrow keys to move between items. Press Escape to close.', 'b-slider'),
    // translators: keep {current} and {total}; they become the item number and the item count.
    position: __('Item {current} of {total}', 'b-slider'),
    // translators: keep {current} and {total}; they become the item number and the item count.
    counter: __('{current} / {total}', 'b-slider'),
    close: __('Close', 'b-slider'),
    prev: __('Previous', 'b-slider'),
    next: __('Next', 'b-slider'),
    zoomIn: __('Zoom in', 'b-slider'),
    zoomOut: __('Zoom out', 'b-slider'),
    zoom: __('Zoom', 'b-slider'),
    reset: __('Reset', 'b-slider'),
    actualSize: __('Actual size', 'b-slider'),
    rotateLeft: __('Rotate left', 'b-slider'),
    rotateRight: __('Rotate right', 'b-slider'),
    flipH: __('Flip horizontally', 'b-slider'),
    flipV: __('Flip vertically', 'b-slider'),
    fullscreen: __('Full screen', 'b-slider'),
    exitFullscreen: __('Exit full screen', 'b-slider'),
    download: __('Download', 'b-slider'),
    play: __('Play slideshow', 'b-slider'),
    pause: __('Pause slideshow', 'b-slider'),
    thumbnails: __('Thumbnails', 'b-slider'),
    // translators: keep {n}; it becomes the item number.
    goTo: __('Show item {n}', 'b-slider'),
    loading: __('Loading', 'b-slider'),
    video: __('Video', 'b-slider'),
    page: __('Embedded page', 'b-slider'),
    imageError: __('This image could not be loaded.', 'b-slider'),
    contentError: __('This item could not be shown.', 'b-slider'),
    elementMissing: __('The content for this item was not found on the page.', 'b-slider'),
    frameBlocked: __('This page cannot be shown here.', 'b-slider'),
    openInTab: __('Open in a new tab', 'b-slider'),
});

/* A video item gets the slider's Plyr player (controls, mute, loop), as the video slides do. */
const setupLightboxVideo = (item, attributes) => {
    const video = 'video' === item?.type && !item.bSliderPlyr ? item.media?.querySelector('video') : null;

    if (!video || 'function' !== typeof window.Plyr) {
        return;
    }

    item.bSliderPlyr = new window.Plyr(video, {
        ...plyrConfig(attributes),
        fullscreen: { enabled: true, fallback: true, iosNative: true, container: null }
    });
    manageVideo(item.bSliderPlyr);

    // Dragging on the player's own controls must not swipe to the next item or close the viewer.
    item.bSliderPlyr.elements?.container?.setAttribute('data-peekbox-no-drag', '');
};

/* After the viewer is gone: the players and the caption font stylesheet go with it. */
const cleanupLightbox = viewer => {
    viewer?.items?.forEach(item => {
        item.bSliderPlyr?.destroy();
        item.bSliderPlyr = null;
    });

    if (viewer?.id) {
        document.getElementById(`bsbLightboxTypo-${viewer.id}`)?.remove();
    }
};

/* Exported so a layer's "Open Lightbox" action opens with the same settings as the slider's own gallery. */
export const bSliderLightboxOptions = (attributes) => {
    const conf = attributes?.lightbox || {};
    // Read with `!== false`, so a slider saved before these switches existed keeps the full toolbar.
    const thumbs = conf.thumbs !== false;

    return {
        className: LIGHTBOX_CLASS,
        groupAttr: GALLERY_ATTR,
        imageClick: 'zoom',
        backdropClick: 'close',
        toolbar: {
            start: conf.counter !== false ? ['counter'] : [],
            center: [],
            end: [
                ...(conf.zoom !== false ? ['zoom'] : []),
                // Off by default: rotate, flip and reset were never shown before they became a switch.
                ...(conf.rotate ? ['rotateLeft', 'rotateRight', 'flipH', 'flipV', 'reset'] : []),
                ...(conf.slideshow !== false ? ['slideshow'] : []),
                ...(conf.fullscreen !== false ? ['fullscreen'] : []),
                ...(thumbs ? ['thumbnails'] : []),
                ...(conf.download ? ['download'] : []),
                // Always there: a lightbox without its own close button traps touch users.
                'close'
            ]
        },
        // One switch for the strip and its button, so a hidden button never leaves an open strip behind.
        thumbnails: thumbs ? { style: 'strip', open: true, minItems: 2 } : false,
        labels: lightboxLabels(),
        on: {
            open: viewer => paintLightbox(viewer, attributes),
            load: (viewer, item) => setupLightboxVideo(item, attributes),
            destroy: cleanupLightbox
        }
    };
};

/* The `Caption Alignment` words as `align-self` values: the item is a flex column, so a box moves across it with `align-self`. */
const CAPTION_SELF = {
    left: 'flex-start',
    center: 'center',
    right: 'flex-end'
};

/**
 * A `BoxControl` value as `top right bottom left`, named side by side, since the key order is the order the user typed in.
 * A blank side becomes `0`; no side at all gives `''`, so nothing is written over Peekbox's own margin.
 */
const boxShorthand = box => {
    if (!box || 'object' !== typeof box) {
        return '';
    }

    const sides = ['top', 'right', 'bottom', 'left'].map(side => {
        const value = box[side];

        if ('' === value || undefined === value || null === value) {
            return '';
        }

        const text = String(value).trim();

        // A bare number is px, as `BoxControl` stores it.
        return /^-?\d+(\.\d+)?$/.test(text) ? `${text}px` : text;
    });

    return sides.some(Boolean) ? sides.map(side => side || '0').join(' ') : '';
};

/**
 * The Lightbox panel's backdrop and caption settings, written as variables on the viewer's `<dialog>`.
 * The viewer sits in `body`, out of reach of `Style.js`; the `.bsb-lightbox` rules in style.scss read these.
 * Only what was set is written, so a slider with no settings looks like Peekbox's own lightbox.
 */
const paintLightbox = (viewer, savedAttributes) => {
    // Some of these end up in a <style> tag (paintCaptionTypo), so they are cleaned first.
    const attributes = cssSafeAttributes(savedAttributes);
    const el = viewer?.root;
    const conf = attributes?.lightbox || {};

    if (!el) {
        return;
    }

    const set = (prop, value) => el.style.setProperty(prop, value);

    if (conf.backdrop) {
        set('--peekbox-backdrop', conf.backdrop);
    }

    const opacity = Number(conf.backdropOpacity);

    // Our own variable, so only the backdrop dims and the arrows and toolbar stay as they are.
    if (Number.isFinite(opacity) && opacity >= 0 && opacity < 100) {
        set('--bsb-lb-backdrop-opacity', String(opacity / 100));
    }

    if (conf.captionColor) {
        set('--bsb-lb-caption-color', conf.captionColor);
    }

    if (conf.hasCaptionBg && conf.captionBg) {
        set('--bsb-lb-caption-bg', conf.captionBg);
    }

    if (conf.captionAlign) {
        set('--bsb-lb-caption-align', conf.captionAlign);
    }

    // Fit to Content is the default (`!== false`); Full width spans the item and leaves the alignment to the text inside.
    if (false === conf.captionFitContent) {
        set('--bsb-lb-caption-width', '100%');
        set('--bsb-lb-caption-max', 'none');
        set('--bsb-lb-caption-self', 'stretch');
    } else {
        set('--bsb-lb-caption-self', CAPTION_SELF[conf.captionAlign] || 'center');
    }

    const margin = boxShorthand(conf.captionMargin);

    if (margin) {
        set('--bsb-lb-caption-margin', margin);
    }

    paintCaptionTypo(el, conf.captionTypo, attributes);
};

/**
 * The caption's typography, as a stylesheet scoped to this viewer's id (family, weight, sizes per device and so on
 * do not fit in variables). `cleanupLightbox` removes it when the viewer is gone.
 */
const paintCaptionTypo = (el, typo, attributes) => {
    if (!el.id || !typo || !Object.keys(typo).length) {
        return;
    }

    const { styles = '' } = getTypoCSS(`#${el.id} .peekbox-caption`, typo) || {};
    const style = document.createElement('style');

    style.id = `bsbLightboxTypo-${el.id}`;
    style.textContent = `${fontLinkCSS(typo, attributes)}\n${styles}`;
    document.head.appendChild(style);
};

/**
 * One slider's gallery name. Images and videos share it, so a slider holding both opens as one gallery;
 * `data-type` tells them apart. It still says `video` because it was named before images could open.
 */
export const galleryOf = id => `${id}-video-gallery`;

/** The selector matching every trigger of one slider's gallery. */
const gallerySelector = id => `[${GALLERY_ATTR}='${galleryOf(id)}']`;

/* One binding per slider: binding again (new settings, a re-render) replaces the last one instead of stacking up. */
const bindings = new Map();

export const bSliderLightboxConfig = (id, attributes) => {
    // A blocks slide has no triggers of its own; its lightbox opens through layerAnimations.
    if ('blocks' === attributes?.sourceType) {
        return;
    }

    bindings.get(id)?.();
    bindings.set(id, Peekbox.bind(gallerySelector(id), bSliderLightboxOptions(attributes)));
};

/**
 * The same gallery, opened by hand. Used in the editor, where a click on a slide also selects the block and
 * never reaches Peekbox's listener (that listens on the editor's document, not the canvas iframe).
 * Every trigger of the slider, opened at the one clicked, read off the same attributes as on the front end.
 */
export const bSliderOpenPopup = (id, attributes, trigger, container = null) => {
    if (Peekbox.current()) {
        return;
    }

    const root = container || trigger?.ownerDocument?.body || document.body;
    const triggers = [...root.querySelectorAll(gallerySelector(id))];

    if (!triggers.length) {
        return;
    }

    Peekbox.open(triggers, {
        ...bSliderLightboxOptions(attributes),
        start: Math.max(0, triggers.indexOf(trigger)),
        trigger
    });
};

export const bSliderOpenVideoPopup = (sliders, index, attributes) => {
    if (Peekbox.current()) {
        return;
    }

    const items = sliders.map(slide => ({ src: safeMediaUrl(slide?.video?.url), type: 'video' }));

    Peekbox.open(items, { ...bSliderLightboxOptions(attributes), start: index });
};
