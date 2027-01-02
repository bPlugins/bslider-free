/**
 * Bootstrap's Carousel on its own, for the Default layout (Components/Common/Sliders.js).
 *
 * Only Carousel is used, so the rest of Bootstrap is not shipped. It is kept under the plugin's own name: a theme's
 * Bootstrap keeps its own Carousel, and this copy moves no carousel but bSlider's.
 */
import Carousel from 'bootstrap/js/src/carousel';
import EventHandler from 'bootstrap/js/src/dom/event-handler';

// Importing Carousel also makes it listen to every [data-bs-slide] and [data-bs-ride] on the page. A theme with its own
// Bootstrap would then move its carousel twice per click, so both listeners are taken off again.
EventHandler.off(document, '.bs.carousel.data-api');
EventHandler.off(window, '.bs.carousel.data-api');

// It also registers itself as jQuery's $.fn.carousel once the page is ready; the theme's own gets its name back.
const giveBackJQuery = () => {
	const plugins = window.jQuery?.fn;

	if (plugins?.carousel?.Constructor === Carousel) {
		plugins.carousel.noConflict();
	}
};

if ('loading' === document.readyState) {
	document.addEventListener('DOMContentLoaded', giveBackJQuery);
} else {
	giveBackJQuery();
}

/** Bootstrap's Carousel, with dots marked by the plugin's own attribute (Sliders.js listens for their clicks). */
class BSliderCarousel extends Carousel {
	_setActiveIndicatorElement(index) {
		this._indicatorsElement?.querySelectorAll('[data-bsb-slide-to]').forEach(dot => {
			const isActive = Number(dot.dataset.bsbSlideTo) === index;

			dot.classList.toggle('active', isActive);
			if (isActive) {
				dot.setAttribute('aria-current', 'true');
			} else {
				dot.removeAttribute('aria-current');
			}
		});
	}
}

window.bSliderCarousel = BSliderCarousel;
