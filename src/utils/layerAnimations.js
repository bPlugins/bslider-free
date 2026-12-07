import Peekbox from 'peekbox';
import { lightboxCaption, ownCarouselItems, safeMediaUrl, sanitizeHref } from './functions';
import { bsb_lightbox_options } from './config';
import { drawCurvesIn, watchCurvesIn } from './curvedText';
import { playCoverVideos, resetCoverVideos, setupCoverVideos } from './coverVideo';
import { LOOP_EFFECTS } from './options';

const ANIMATED = 'animate__animated';
const PENDING = 'bsb-anim-pending';
const READY = 'bsb-anim-ready';

/** Takes off every animate.css class, so the next one starts from nothing. */
const removeAnimationClasses = (el) => {
	[...el.classList]
		.filter(name => ANIMATED === name || name.startsWith('animate__'))
		.forEach(name => el.classList.remove(name));
};

/**
 * Runs one layer's entry animation, and hands over to its loop when that finishes.
 *
 * The reflow in the middle is not optional: taking a keyframe class off and putting it back in
 * the same frame is no change at all as far as the browser is concerned, so the animation would
 * not replay when the visitor comes back to a slide. Reading `offsetWidth` forces the removal to
 * be applied before the class goes back on.
 */
const playEntry = (el, index, offset) => {
	const effect = el.dataset.bsbEntry;
	if (!effect) return;

	// Entries play at animate.css's own speed; any other saved duration is left out.
	el.style.removeProperty('--animate-duration');
	el.style.removeProperty('--bsb-anim-duration');

	removeAnimationClasses(el);
	void el.offsetWidth;

	// An explicit delay wins; otherwise the layer takes its turn in the order it appears.
	if (!el.style.getPropertyValue('--bsb-anim-delay') && offset) {
		el.style.setProperty('--bsb-anim-delay', `${(index * offset).toFixed(3)}s`);
	}

	el.classList.remove(PENDING);

	el.classList.add(ANIMATED, `animate__${effect}`);

	const onEnd = () => {
		el.removeEventListener('animationend', onEnd);
		removeAnimationClasses(el);

		const loop = el.dataset.bsbLoop;
		if (LOOP_EFFECTS.includes(loop)) {
			// Held back until now because both animations want `animation-name` on this one
			// element — see the note in layerProps.js.
			const duration = el.style.getPropertyValue('--bsb-loop-duration');
			if (duration) {
				el.style.setProperty('--animate-duration', duration);
			}
			el.classList.add(ANIMATED, 'animate__infinite', `animate__${loop}`);
		}
	};

	el.addEventListener('animationend', onEnd);
};

/**
 * The layers on this slide that this slider is responsible for.
 *
 * A slide can hold another bSlider, whose own slides carry layers of their own. Those belong to
 * the inner slider — it arms and plays them as its slides come and go — so anything sitting
 * under a nested `.bsbCarousel` is skipped here rather than being animated twice, on two
 * unrelated schedules.
 */
const ownLayers = (item, selector) => [...item.querySelectorAll(selector)]
	.filter(el => el.closest('.bsbCarousel') === item.closest('.bsbCarousel'));

/** Cover blocks with background video settings (coverVideo.js). */
const COVERS = '.wp-block-cover:is(.bsb-cv-slide, .bsb-cv-sound, .bsb-cv-play)';

/** Restarts the Ken Burns zoom on the slide background. */
const playKenBurns = (item) => {
	const bg = item?.querySelector('.bsb-slide-bg.bsb-ken-burns');
	if (bg) {
		bg.style.animation = 'none';
		void bg.offsetWidth;
		bg.style.animation = '';
	}
};

/** Halts the Ken Burns zoom while the slide is away. */
const stopKenBurns = (item) => {
	const bg = item?.querySelector('.bsb-slide-bg.bsb-ken-burns');
	if (bg) {
		bg.style.animation = 'none';
	}
};

/** Puts a slide's layers back to their starting state, ready to animate in again. */
const arm = (item, isBackend) => {
	stopKenBurns(item);
	ownLayers(item, '[data-bsb-entry]').forEach(el => {
		removeAnimationClasses(el);
		// Never in the editor: an invisible block cannot be clicked into or typed in.
		if (!isBackend) {
			el.classList.add(PENDING);
		}
	});
};

/**
 * Wires a slider's layer animations, hover-independent click actions included.
 *
 * Framework-free on purpose. On the front end the slide markup arrives as a string and is put
 * into the page with `dangerouslySetInnerHTML`, so there are no React components behind those
 * nodes to hang effects on — everything here works through the DOM and Bootstrap's own carousel
 * events, which is also what makes the same code work unchanged in the editor.
 *
 * Returns its own teardown. `Sliders.js` disposes and rebuilds the carousel whenever the
 * slider's options change, and a listener left behind from the last one would fire twice.
 */
export const initLayerAnimations = (root, { isBackend = false } = {}) => {
	if (!root) return () => { };

	/**
	 * The slider's own attributes, for the settings a layer's lightbox opens with.
	 *
	 * Read off the DOM rather than passed in: this is called with the carousel node alone, and on
	 * the front end the slide markup arrives as a string with no React component behind it to
	 * carry props. `Sliders.js` leaves the attributes on the slider element for exactly this.
	 *
	 * An empty object is a working answer — `bsb_lightbox_options` reads every key with a
	 * fallback, so a lightbox with no settings saved opens with Peekbox's own.
	 */
	const getSliderAttributes = () => {
		try {
			const sliderEl = root.closest('.wp-block-bsb-slider') || root;
			if (sliderEl?._bsbAttributes) {
				return sliderEl._bsbAttributes;
			}
			const raw = sliderEl?.querySelector(':scope > script.bsb-slider-data[type="text/plain"]')?.textContent?.trim();
			return raw ? JSON.parse(atob(raw)) : {};
		} catch (e) {
			return {};
		}
	};

	root.classList.add(READY);
	const stopCurves = isBackend ? () => { } : watchCurvesIn(root);
	const stopCoverVideos = isBackend ? () => { } : setupCoverVideos(ownLayers(root, COVERS));
	// Only where slides change one by one; elsewhere the videos run as before.
	const followSlides = !isBackend && root.classList.contains('bsbCarousel');
	const playCovers = (item) => followSlides && item && playCoverVideos(ownLayers(item, COVERS));
	const resetCovers = (item) => followSlides && item && resetCoverVideos(ownLayers(item, COVERS));

	const staggerOffset = (item) => parseFloat(item?.dataset?.bsbStagger || 0) || 0;

	const enter = (item) => {
		if (!item) return;
		if (!isBackend) {
			playKenBurns(item);
			drawCurvesIn(item);
		}
		playCovers(item);
		const offset = staggerOffset(item);
		ownLayers(item, '[data-bsb-entry]').forEach((el, index) => playEntry(el, index, offset));
	};

	// This slider's own slides only — a slide can hold another bSlider, whose slides belong to
	// that one and must not be armed, hidden or animated from out here.
	const slides = ownCarouselItems(root);

	// Bootstrap announces every slide change but says nothing about the one already on screen
	// when the page loads, so the first slide is started by hand.
	const first = slides.find(item => item.classList.contains('active')) || slides[0];
	slides.forEach(item => {
		if (item !== first) {
			arm(item, isBackend);
			resetCovers(item);
		}
	});

	// Layers shown on every slide play in once, with the page.
	const statics = [...root.children].find(el => el.classList.contains('bsb-static-layers'));
	const raf = requestAnimationFrame(() => {
		enter(first);
		enter(statics);
	});

	// Bootstrap's carousel events bubble, so a slider nested in one of these slides announces
	// every one of its own slide changes to this handler too. Only the ones this element fired
	// are this slider's to act on.
	const isOwnEvent = (e) => e.target === root;

	// `slid`, not `slide`: by then Bootstrap has finished moving the slide, so a layer animating
	// on its own axis is not also being carried sideways by the carousel underneath it.
	const onSlid = (e) => {
		if (!isOwnEvent(e)) return;
		enter(e.relatedTarget);
	};

	const onSlide = (e) => {
		if (!isOwnEvent(e)) return;

		// The leaving slide is the one still marked active.
		const leaving = slides.find(item => item.classList.contains('active'));
		if (leaving && leaving !== e.relatedTarget) resetCovers(leaving);

		if (e.relatedTarget) {
			arm(e.relatedTarget, isBackend);
			resetCovers(e.relatedTarget);
			playCovers(e.relatedTarget);
		}
	};

	root.addEventListener('slid.bs.carousel', onSlid);
	root.addEventListener('slide.bs.carousel', onSlide);

	// One listener for every click action in the slider, so slides added later are covered
	// without rebinding anything.
	const onClick = (e) => {
		const el = e.target.closest('[data-bsb-click]');
		// The second test is what keeps a nested slider's clicks its own: this listener sits on
		// an ancestor of that slider too, so without it a "next slide" action inside would move
		// the outer slider as well as the one it was set on.
		if (!el || el.closest('.bsbCarousel') !== root) return;

		const action = el.dataset.bsbClick;

		if ('url' === action && el.dataset.bsbClickUrl) {
			const href = sanitizeHref(el.dataset.bsbClickUrl);
			if ('#' === href) return;
			if ('true' === el.dataset.bsbClickNewtab) {
				window.open(href, '_blank', 'noopener,noreferrer');
			} else {
				window.location.href = href;
			}
			return;
		}

		if ('scroll' === action && el.dataset.bsbClickSelector) {
			// The action overrides a button's own link.
			e.preventDefault();
			try {
				// A hand-typed selector can be anything at all, and an invalid one throws —
				// which would take the whole handler down with it, click actions included.
				document.querySelector(el.dataset.bsbClickSelector)
					?.scrollIntoView({ behavior: 'smooth', block: 'start' });
			} catch (err) {
				return;
			}
			return;
		}

		if ('next' === action || 'prev' === action) {
			e.preventDefault();
			// eslint-disable-next-line no-undef
			bootstrap?.Carousel?.getInstance(root)?.[action]();
			return;
		}

		if ('lightbox' === action) {
			/* The layer may sit inside a link or a button of its own — a `core/button` is an
			   anchor — and letting that run would navigate away from the lightbox as it opens. */
			e.preventDefault();
			e.stopPropagation();

			const sliderAttrs = getSliderAttributes();

			/* What opens is the slide's own picture: its background image, or the first `img` in
			   it if the background is not where the picture lives. */
			const slide = el.closest('.carousel-item, .bsb-slide');
			if (!slide) return;

			const bgEl = slide.querySelector('.bsb-slide-bg') || slide;
			const bgImg = bgEl?.style?.backgroundImage || '';
			const match = bgImg && bgImg.match(/url\(["']?([^"')]+)["']?\)/);
			const pictureEl = match ? null : slide.querySelector('img');
			const imgUrl = match ? match[1] : (pictureEl?.src || '');

			/*
			 * The line under the picture, read off the picture itself.
			 *
			 * A `blocks` slide is a block tree rather than a record with fields, so there is no
			 * slide attribute holding this. All three strings below come from the media library
			 * and `core/image` writes each into the markup — the caption as the figure's
			 * `<figcaption>`, the other two as attributes on the `img` — so the rendered slide is
			 * where they are read back from.
			 *
			 * **Three, because emptying one is not the same as having none.** Clearing the caption
			 * in the editor takes the `<figcaption>` out of the markup altogether (WordPress drops
			 * an empty one on render), and a picture that then showed nothing would look broken to
			 * an author who never thought of the caption field as the thing driving it. Alt text
			 * is the next description of the same picture, and the title after that.
			 *
			 * Only for a picture found as an `img`. A background image belongs to the slide rather
			 * than to a figure, so it carries none of these and none is invented for it.
			 *
			 * Through `lightboxCaption` like every other source, so `None` means no attribute at
			 * all and the text is stripped of markup before Peekbox assigns it with `innerHTML`.
			 */
			const figure = pictureEl?.closest('figure');
			const caption = lightboxCaption(sliderAttrs?.lightbox?.caption, {
				imageCaption: figure?.querySelector('figcaption')?.textContent?.trim()
					|| pictureEl?.getAttribute('alt')?.trim()
					|| pictureEl?.getAttribute('title')?.trim()
					|| ''
			});

			// `type` is fixed because Peekbox would otherwise guess it from the extension, and a guessed
			// `html5video` pastes the URL into its player markup as a string.
			const src = safeMediaUrl(imgUrl);

			if (src) {
				// Spread, so the key is absent rather than empty: Peekbox renders its caption
				// element for an empty string too, which changes the layout of every lightbox.
				Peekbox.show(
					[caption ? { src, type: 'image', caption } : { src, type: 'image' }],
					bsb_lightbox_options(sliderAttrs)
				);
			}
		}
	};

	// Keyboard reach is added here rather than baked into the saved markup: a visitor whose
	// scripts never ran should not be offered a button that cannot do anything.
	const clickables = [...root.querySelectorAll('[data-bsb-click]')];
	if (!isBackend) {
		clickables.forEach(el => {
			el.setAttribute('role', 'button');
			el.setAttribute('tabindex', '0');
		});
		root.addEventListener('click', onClick);
	}

	const onKey = (e) => {
		if (('Enter' === e.key || ' ' === e.key) && e.target.closest('[data-bsb-click]')) {
			e.preventDefault();
			onClick(e);
		}
	};
	if (!isBackend) root.addEventListener('keydown', onKey);

	return () => {
		cancelAnimationFrame(raf);
		root.removeEventListener('slid.bs.carousel', onSlid);
		root.removeEventListener('slide.bs.carousel', onSlide);
		root.removeEventListener('click', onClick);
		root.removeEventListener('keydown', onKey);
		root.classList.remove(READY);
		stopCurves();
		stopCoverVideos();
		root.querySelectorAll(`.${PENDING}`).forEach(el => el.classList.remove(PENDING));
	};
};
