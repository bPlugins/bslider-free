import { useState } from 'react';
import { armFirstReveal } from './utils/firstReveal';
import { armArrowReveal } from './utils/arrowReveal';
import { isRtlSlider } from './utils/functions';
import { createRoot } from 'react-dom';
import './animate-effects.css';
import './style.scss';
import Style from './Components/Common/Style';
import PostsGridFront from './Components/Frontend/PostsGridFront';
import Layout from './Components/Common/Layouts/Layout';
import Default from './Components/Common/Layouts/Default';
import { setSliderMounter } from './utils/sliderMounter';
import { syncGoogleFonts } from './utils/fontLink';

/** The decoded JSON text of a slider's own `<script type="text/plain">` child, or ''. */
export const readSliderData = (sliderEl, className) => {
	// Base64 so no text filter (a second do_shortcode, texturize) can change it; render.php encodes ASCII-only JSON.
	const text = sliderEl?.querySelector(`:scope > script.${className}[type="text/plain"]`)?.textContent?.trim();

	try {
		return text ? atob(text) : '';
	} catch (e) {
		return '';
	}
};

/**
 * Gives a slider its own id when a slider already running on the page has it: the same slider shown twice, or two
 * sliders made from one template. Styles and lightbox galleries hang on this id. The first keeps the saved one, so CSS
 * written for it still works, and nothing is saved.
 */
const usedIds = new Set();

export const ownSliderId = (sliderEl, attributes) => {
	const id = sliderEl.id;

	if (!id) {
		return;
	}

	if (usedIds.has(id)) {
		let n = 2;
		while (usedIds.has(`${id}-${n}`) || document.getElementById(`${id}-${n}`)) {
			n++;
		}

		sliderEl.id = `${id}-${n}`;
		attributes.cId = `${attributes.cId || ''}-${n}`;
	}

	usedIds.add(sliderEl.id);
};

/**
 * Mounts every slider under `scope` that is not already running.
 *
 * A slider inside another slider's slide gets here on a second pass rather than on the first.
 * The outer slider carries its slides as a string it inserts itself, so at the moment this file
 * first runs that markup is not in the page yet — and once it is, it is inert: React put the
 * HTML there but nothing behind it, since these are not its components. `reviveSlideScripts`
 * re-fires `DOMContentLoaded` after the insert, which brings us back here to pick it up.
 *
 * `data-bsb-mounted` marks a slider as already mounted, so a second pass over the same page
 * cannot mount anything twice.
 */
export const mountSliders = (scope = document) => {
	const sliderEls = scope.querySelectorAll('.wp-block-bsb-slider');
	sliderEls.forEach(sliderEl => {
		// Only render.php's own JSON script counts; post content cannot add a <script>, so a copied wrapper cannot mount.
		const raw = readSliderData(sliderEl, 'bsb-slider-data');

		if (!raw) {
			return;
		}

		// A slider is mounted once. The attributes below are removed on the way out, so a second
		// sweep skips it — but a slider inside a slide can be reached by two sweeps in the same
		// turn (view.js's own, and the outer slider's callback once it has inserted the markup),
		// and without this both would call `createRoot` on the same element. Two roots on one
		// node each render their own tree, and the slides of whichever rendered second are the
		// only ones the carousel is left holding.
		if (sliderEl.dataset.bsbMounted) {
			return;
		}
		sliderEl.dataset.bsbMounted = 'true';
		armFirstReveal(sliderEl);
		armArrowReveal(sliderEl);

		let attributes;
		try {
			attributes = JSON.parse(raw);
		} catch (e) {
			return;
		}
		ownSliderId(sliderEl, attributes);

		// Lists typed by hand in another form would stop the slider.
		['selectedBadges', 'selectedAcfFields'].forEach(key => {
			if (attributes.postsQuery?.[key] && !Array.isArray(attributes.postsQuery[key])) {
				attributes.postsQuery[key] = [];
			}
		});

		// The site's "Load Google Fonts" setting, from render.php; bpl-tools keeps them off until told.
		syncGoogleFonts(attributes);
		const nonce = JSON.parse(sliderEl.dataset.nonce);
		const totalPosts = parseInt(sliderEl.dataset.totalposts);
		const id = sliderEl?.id;

		const isBackend = false;
		// const posts = all_posts?.posts;
		const postsText = readSliderData(sliderEl, 'bsb-slider-posts');
		let firstPosts = [];
		try {
			firstPosts = postsText ? JSON.parse(postsText) : [];
		} catch (e) {
			firstPosts = [];
		}

		createRoot(sliderEl).render(<>
			<RenderLayout {...{ attributes, firstPosts, totalPosts, isBackend, nonce, id }} />
		</>);

		/* Kept on the element before the attributes are stripped below.
		 *
		 * A layer's "Open Lightbox" action opens from a DOM handler with no React props to read
		 * — `layerAnimations` is handed the carousel node alone — so without this the lightbox
		 * would open with Peekbox's own defaults and ignore every setting in the panel. */
		sliderEl._bsbAttributes = attributes;
	});
};

// Left here for `Sliders.js` to reach when it finds a slider inside one of its slides — see the
// note in utils/sliderMounter.js for why it is handed over rather than imported.
setSliderMounter(mountSliders);

// The scripts a slider uses are printed after this one (block.json), so a late start waits for them, five seconds at most.
const mountWhenReady = (tries = 0) => {
	if ((window.bSliderCarousel && window.Plyr && window.wp?.ajax) || tries >= 100) {
		mountSliders(document);
		return;
	}

	setTimeout(() => mountWhenReady(tries + 1), 50);
};

// Speed plugins can hold scripts back until after these events; a slider that already runs is skipped.
if ('complete' === document.readyState) {
	// After this file has run to its end: RenderLayout below does not exist yet.
	setTimeout(mountWhenReady);
} else {
	document.addEventListener('DOMContentLoaded', () => mountSliders(document));
	window.addEventListener('load', () => mountSliders(document));
}


export const RenderLayout = ({ attributes, firstPosts, totalPosts, nonce, }) => {

	const [carousel, setCarousel] = useState(null);
	const { cId, layoutType, sliders } = attributes;
	const commonDeProps = { clientId: cId, carousel, setCarousel };

	const isOld = !layoutType && sliders[0]?.img?.url !== '';
	const LayoutEl = <Layout {...{ attributes, commonDeProps, firstPosts, products: firstPosts, totalPosts, nonce, isBackend: false, PostsGrid: PostsGridFront }} />;

	const rtl = isRtlSlider(attributes);

	return <div className={`b-slider-main-layout b-slider-layout-${layoutType}${rtl ? ' bsb-rtl' : ''}`} dir={rtl ? 'rtl' : undefined}>
		{isOld ? <>
			<Style {...{ attributes, postsCount: firstPosts?.length, clientId: cId }} />
			<Default {...{ attributes, firstPosts, commonDeProps, products: firstPosts }} />
		</> : <>
			<Style {...{ attributes, postsCount: firstPosts?.length, products: firstPosts, clientId: cId }} />
			{LayoutEl}
		</>

		}
	</div>
}