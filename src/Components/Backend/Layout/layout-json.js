import { __ } from '@wordpress/i18n';
import { carousel, grid, post_thumbnails, slider } from '../../../utils/icons';

export const layoutItem = [
    {
        icon: slider,
        title: __('Default Slider', 'b-slider'),
        desc: __('Classic full-width slider layout', 'b-slider'),
        layoutType: "default",
    },
    {
        icon: carousel,
        title: __('Carousel Layout', 'b-slider'),
        desc: __('Multi-item sliding carousel', 'b-slider'),
        layoutType: "carousel",
    },
    {
        icon: grid,
        title: __('Grid Layout', 'b-slider'),
        desc: __('Multi-column responsive grid', 'b-slider'),
        layoutType: "grid",
    },
    {
        icon: post_thumbnails,
        title: __('Thumbnails Layout', 'b-slider'),
        desc: __('Slider with bottom thumbnail strip', 'b-slider'),
        layoutType: "thumbnails",
    }
];