import { __ } from '@wordpress/i18n';
import { adminUrl } from '../../utils/functions';
import { infoIcon, arrowUpRight } from '../../utils/icons';

/**
 * An advert for a layout of bSlider Pro, a separate plugin, next to the layouts this one offers:
 * Carousel for a Gutenberg Blocks slider, List for a YouTube feed. Neither is in this plugin.
 */
const ProListLayoutPromo = ({ variant = 'full', sourceType }) => {
    const isBlocks = 'blocks' === sourceType;

    const compactText = isBlocks
        ? __('A Carousel layout for block slides is available in bSlider Pro.', 'b-slider')
        : __('The List layout for YouTube feeds is available in bSlider Pro.', 'b-slider');

    const proBtn = (
        <a className="bsb_pro_promo_btn" href={adminUrl()} target="_blank" rel="noreferrer">
            {arrowUpRight(14, 14)}
            <span>{__('Get bSlider Pro', 'b-slider')}</span>
        </a>
    );

    if ('compact' === variant) {
        return (
            <div className="bsb_pro_promo is_compact" style={{ marginTop: '8px' }}>
                <div className="bsb_pro_promo_icon">{infoIcon(16, 16)}</div>

                <div className="bsb_pro_promo_body">
                    <p className="bsb_pro_promo_text">{compactText}</p>
                </div>

                {proBtn}
            </div>
        );
    }

    return (
        <div className="bsb_pro_promo" style={{ marginTop: '30px' }}>
            <div className="bsb_pro_promo_icon">{infoIcon(20, 20)}</div>
            <div className="bsb_pro_promo_body">
                <span className="bsb_pro_promo_badge">{__('bSlider Pro', 'b-slider')}</span>
                <h4 className="bsb_pro_promo_title">{isBlocks
                    ? __('Carousel layout for block slides', 'b-slider')
                    : __('List layout for YouTube feeds', 'b-slider')}</h4>
                <p className="bsb_pro_promo_text">{isBlocks
                    ? __('bSlider Pro, a separate plugin, shows two or three block slides side by side.', 'b-slider')
                    : __('bSlider Pro, a separate plugin, plays the active video above a playlist.', 'b-slider')}</p>
            </div>
            {proBtn}
        </div>
    );
};

export default ProListLayoutPromo;
