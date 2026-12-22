import { __ } from '@wordpress/i18n';
import { image, layers, video, woo, wordpress } from '../../../utils/icons';

export const sourceItem = [
    {
        sourceType: "image",
        icon: image,
        title: __('Custom Images', 'b-slider'),
        desc: __('Upload or select custom images', 'b-slider')
    },
    {
        sourceType: "post_types",
        icon: wordpress,
        title: __('Post Types', 'b-slider'),
        desc: __('Posts, Pages & WooCommerce', 'b-slider'),
        isNew: true
    },
    {
        sourceType: "woo",
        icon: woo,
        title: __('WooCommerce', 'b-slider'),
        desc: __('Products, prices & categories', 'b-slider')
    },
    {
        sourceType: "video",
        icon: video,
        title: __('Video Slider', 'b-slider'),
        desc: __('Self-hosted, YouTube & Vimeo', 'b-slider')
    },
    {
        sourceType: "blocks",
        icon: layers,
        title: __('Gutenberg Blocks', 'b-slider'),
        desc: __('Build slides with real WordPress blocks', 'b-slider'),
        isNew: true
    },
];
