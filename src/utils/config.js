import Peekbox from 'peekbox';
import 'peekbox/style.css';
import { getTypoCSS } from '../../../bpl-tools/utils/getCSS';
import { fontLinkCSS } from './fontLink';
import { cssSafeAttributes, safeMediaUrl } from './functions';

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

/* Plyr's icons and blank video from this plugin (b-slider.php), so no player ever fetches them from cdn.plyr.io. */
const plyrAssets = () => {
    const { iconUrl, blankVideo } = ('undefined' !== typeof window && window.bsbPlyrAssets) || {};

    return {
        ...(iconUrl ? { iconUrl } : { loadSprite: false }),
        ...(blankVideo ? { blankVideo } : {}),
    };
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

            if (isAutoPlay && carouselItem.classList.contains('active')) {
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

/* Exported so a layer's "Open Lightbox" action can open with the same settings the slider's own
   gallery uses — see `layerAnimations`. One options builder, so the two cannot drift apart. */
export const bsb_lightbox_options = (attributes) => ({
    on: {
        done: (peekbox) => {
            paintLightbox(peekbox, attributes);

            // The lightbox opens slides as pictures or as plain video files, so only those get a Plyr player.
            const videoElement = document.querySelectorAll('.peekbox__html5video');

            const videoPlayers = Plyr.setup(videoElement, plyrConfig(attributes), {
                fullscreen: { enabled: true, fallback: true, iosNative: true, container: null }
            });

            videoPlayers?.forEach(player => manageVideo(player));
        }
    },
    autoFocus: false,
    backdropClick: "close",
    closeButton: "auto",
    commonCaption: false,
    contentClick: "toggleZoom",
    contentDblClick: "toggleCover",
    defaultDisplay: "flex",

    /**
     * The toolbar, built from the switches rather than left to the lightbox's own list.
     *
     * **Every one of these is on unless it is switched off, and that is deliberate.** The lightbox
     * has always shown `infobar` on the left and `iterateZoom`, `slideshow`, `fullscreen`, `thumbs`
     * and `close` on the right, so all of it is already what a visitor sees in the video lightbox.
     * Defaulting the switches to `false` would not be adding a feature, it would
     * be taking one away from every site that already has it, which is why `block.json` defaults them
     * all to `true`. Read with `!== false` on top of that, so a slider saved before the keys existed
     * keeps the toolbar it was showing.
     *
     * `close` is not offered as a switch. A lightbox that cannot be closed by its own button is a trap
     * on any device without a keyboard, and Esc and the backdrop are not discoverable enough to be the
     * only ways out.
     *
     * `infobar` is the counter — the "3 / 9" in the top left; the name is the lightbox's rather than ours.
     */
    Toolbar: {
        display: {
            left: [...(attributes?.lightbox?.counter !== false ? ['infobar'] : [])],
            middle: [],
            right: [
                ...(attributes?.lightbox?.zoom !== false ? ['iterateZoom'] : []),
                /* Rotate, flip and reset read as one tool: turning a picture and putting it back.
                   Off by default unlike the rest — the others were already showing before they were
                   switches, so defaulting them off would take something away; these have never
                   shown, so defaulting them on would add five buttons to every existing lightbox. */
                ...(attributes?.lightbox?.rotate ? ['rotateCCW', 'rotateCW', 'flipX', 'flipY', 'reset'] : []),
                ...(attributes?.lightbox?.slideshow !== false ? ['slideshow'] : []),
                ...(attributes?.lightbox?.fullscreen !== false ? ['fullscreen'] : []),
                ...(attributes?.lightbox?.thumbs !== false ? ['thumbs'] : []),
                ...(attributes?.lightbox?.download ? ['download'] : []),
                'close'
            ]
        }
    },

    Thumbs: {
        type: 'classic',
        /* The strip itself, which is a separate question from the button that toggles it: with the
           button gone the strip would still open on start and there would be no way to put it away.
           Both come off the one switch. */
        showOnStart: attributes?.lightbox?.thumbs !== false,
    },
});

/**
 * What one slider's lightbox triggers are named.
 *
 * The name still says `video` for the sake of what is already on the page: it was `-video-gallery`
 * before images could open at all, and a slide rendered by an older cached script has that value
 * baked into its markup. Renaming it now would leave those slides in a gallery of their own.
 *
 * One name for both kinds, so a slider holding images and videos opens as a single gallery —
 * Peekbox groups by the attribute's value, and two names would split it in half, stopping the
 * arrows at the first boundary. What tells the two apart inside is `data-type`: videos carry
 * `html5video`, images carry nothing and take Peekbox's own `image` default.
 */
/**
 * A `BoxControl` value as a CSS shorthand, read by side name.
 *
 * **Why not `getBoxValue`.** That one is `Object.values(...).join(' ')`, so it takes the sides in
 * whatever order the keys were inserted — and `BoxControl` builds its value with `{...values}` plus
 * the one side just edited, so the order is the order the user happened to touch the fields in.
 * Filling in only `bottom` gave `margin: 30px`, which CSS reads as all four sides; filling in
 * `bottom` then `left` gave `margin: 30px 10px`, which lands on the wrong pair entirely.
 *
 * Naming the four sides is what makes the result independent of that. A blank side becomes `0`
 * rather than being left out, because a shorthand with a hole in it is a different shorthand.
 *
 * @return {string} `top right bottom left`, or `''` where no side was filled in at all — the caller
 *                  writes nothing in that case rather than `0 0 0 0` over what Peekbox had.
 */
/**
 * The `align-self` that puts the caption box where the `Caption Alignment` control asks.
 *
 * The panel stores `text-align` words, and those are not the words the flex property takes: a slide
 * is a flex column, so moving a child left and right across it is `align-self`, which reads
 * `flex-start`/`flex-end`. Mapping here rather than storing flex words in the attribute keeps the
 * saved value the one that describes the *setting* — and `text-align` is written from it too, for the
 * lines inside a caption that wraps.
 */
const CAPTION_SELF = {
    left: 'flex-start',
    center: 'center',
    right: 'flex-end'
};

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

        // A bare number is what `BoxControl` stores when its unit is px — see the same rule in Pro's
        // `getBoxValue`. Anything already carrying a unit is passed through untouched.
        return /^-?\d+(\.\d+)?$/.test(text) ? `${text}px` : text;
    });

    return sides.some(Boolean) ? sides.map(side => side || '0').join(' ') : '';
};

/**
 * The caption's colours and the backdrop, painted on the overlay itself.
 *
 * Peekbox appends its overlay to a `body`, so nothing `Style.js` writes under `#bsbCarousel-<id>`
 * can reach it. Setting variables on the container works because our own rules in `style.scss` read
 * them from there.
 *
 * **Our own variables for the caption and the backdrop's opacity.** `--bsb-lb-*` is read only by
 * rules that name one element each, so dimming the backdrop leaves the arrows and toolbar alone.
 * The backdrop colour is Peekbox's own `--peekbox-backdrop-bg`, which paints the backdrop only.
 *
 * Only what was actually set is written, so a slider that set nothing renders exactly as before.
 */
const paintLightbox = (peekbox, savedAttributes) => {
    // These settings end up in the overlay's own <style> tag (paintCaptionTypo), so they are cleaned first.
    const attributes = cssSafeAttributes(savedAttributes);
    const el = peekbox?.container;
    const conf = attributes?.lightbox || {};

    if (!el) {
        return;
    }

    const set = (prop, value) => el.style.setProperty(prop, value);

    if (conf.backdrop) {
        set('--peekbox-backdrop-bg', conf.backdrop);
    }

    const opacity = Number(conf.backdropOpacity);

    // Our own, so the backdrop dims alone — see the note above.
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

    /* Whether the caption box hugs its text or spans the picture, and where it sits when it hugs.

       Written unconditionally, because the two halves answer each other: a full-width box has
       nowhere to be placed, so `align-self` becomes `stretch` and the alignment above is left to
       line up the text inside it instead. Fit-to-content is the default — `!== false` — so a
       slider saved before this switch existed keeps the hugging box it already had.

       The box hugs its text, so `text-align` alone moves nothing — see the rule this feeds in
       `style.scss`. The slide is a flex *column*, so what moves a child left and right across it
       is `align-self`, and that takes `flex-start`/`flex-end` rather than the `left`/`right` the
       panel stores. */
    if (false === conf.captionFitContent) {
        set('--bsb-lb-caption-width', '100%');
        set('--bsb-lb-caption-self', 'stretch');
    } else {
        set('--bsb-lb-caption-width', 'fit-content');
        set('--bsb-lb-caption-self', CAPTION_SELF[conf.captionAlign] || 'center');
    }

    const margin = boxShorthand(conf.captionMargin);

    /* Only where a side was actually filled in — four blanks would write `margin: 0 0 0 0` over
       whatever Peekbox had. */
    if (margin) {
        set('--bsb-lb-caption-margin', margin);
    }

    paintCaptionTypo(el, conf.captionTypo, attributes);
};

/**
 * The caption's own font, written as a stylesheet rather than as variables.
 *
 * Everything else here is a single value and fits in a custom property. Typography is not: it is a
 * family that may need a Google Fonts link, a weight, a size per device behind media queries, plus
 * style, transform, decoration, line height and letter spacing — which is a block of rules, and
 * `getTypoCSS` already builds exactly that block for the rest of the plugin.
 *
 * Scoped to this overlay rather than to the slider. Peekbox appends its container to `body`, out
 * of reach of anything `Style.js` writes under `#bsbCarousel-<id>`, so the container is given a
 * one-off id and the rules are written against it. Two sliders open one at a time, and the element
 * is destroyed on close, so the id need only be unique while it exists.
 *
 * Nothing set takes the stylesheet back out, rather than leaving stale rules behind for the next
 * lightbox to inherit.
 */
const paintCaptionTypo = (el, typo, attributes) => {
    const styleId = `bsbLightboxTypo-${el.id || (el.id = `bsbLb-${Math.random().toString(36).slice(2, 9)}`)}`;
    const existing = document.getElementById(styleId);

    if (!typo || !Object.keys(typo).length) {
        existing?.remove();

        return;
    }

    const { styles = '' } = getTypoCSS(`#${el.id} .peekbox__caption`, typo) || {};
    const googleFontLink = fontLinkCSS(typo, attributes);

    const style = existing || document.createElement('style');

    style.id = styleId;
    style.textContent = `${googleFontLink}\n${styles}`;

    if (!existing) {
        document.head.appendChild(style);
    }
};

export const galleryOf = id => `${id}-video-gallery`;

/** The selector matching every trigger of one slider's gallery. */
const gallerySelector = id => `[data-peekbox='${galleryOf(id)}']`;

export const bsb_lightbox_config = (id, attributes) => {
    // A blocks slide carries no trigger of its own, so any `data-peekbox` in its saved HTML was written by hand; its lightbox opens through layerAnimations.
    if ('blocks' === attributes?.sourceType) {
        return;
    }

    Peekbox.bind(gallerySelector(id), bsb_lightbox_options(attributes));
}

/**
 * The same lightbox, opened without waiting for Peekbox to notice the click.
 *
 * **Why the editor needs this.** Peekbox opens from a delegated click handler, and the first thing
 * that handler does is give up if anything has already called `preventDefault` on the event. Inside
 * the editor canvas a click on a slide is not just a click — it is also how a block is selected —
 * and by the time it reaches the slider the default is long gone. So the popup simply never opened
 * there, while the same markup worked on the front end.
 *
 * `fromNodes` rather than `show`, so the editor gets the gallery the visitor gets: every trigger in
 * the slider, opened at the one that was clicked, each slide read off its own attributes exactly as
 * the delegated path reads them. Building a slide list here by hand would be a second description of
 * what a slide is, and the two would drift.
 */
export const bsb_open_popup = (id, attributes, trigger, container = null) => {
    /* Nothing to do if a lightbox is already up: Peekbox's delegated listener sits on the slider
       itself, so on a click it runs first, and where it succeeds this would open a second lightbox
       on top of the one already showing. */
    if (Peekbox.getInstance()) {
        return;
    }

    const root = container || trigger?.ownerDocument?.body || document.body;
    const triggers = [...root.querySelectorAll(gallerySelector(id))];

    if (!triggers.length) {
        return;
    }

    Peekbox.fromNodes(triggers, {
        ...bsb_lightbox_options(attributes),
        /* `indexOf` can only miss if the trigger sits outside the container it was given, which would
           be a wiring mistake rather than a state to handle — opening at the first slide is a better
           answer to it than opening nothing. */
        startIndex: Math.max(0, triggers.indexOf(trigger)),
        triggerEl: trigger
    });
};

export const bsb_open_video_popup = (sliders, index, attributes) => {
    const items = sliders.map(slide => ({
        src: safeMediaUrl(slide?.video?.url),
        type: 'html5video',
        caption: ''
    }));
    Peekbox.show(items, { ...bsb_lightbox_options(attributes), startIndex: index });
}