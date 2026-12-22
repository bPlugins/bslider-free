/**
 * Bootstrap's Carousel on its own, for the Default layout (Components/Common/Sliders.js).
 *
 * Only Carousel is used, so the rest of Bootstrap is not shipped. It is added to `window.bootstrap`
 * rather than replacing it, so a theme's full Bootstrap keeps its other components.
 */
import Carousel from 'bootstrap/js/src/carousel';

window.bootstrap = Object.assign( window.bootstrap || {}, { Carousel } );
