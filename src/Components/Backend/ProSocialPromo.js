import { __ } from '@wordpress/i18n';
import { adminUrl } from '../../utils/functions';
import { infoIcon, arrowUpRight, youtubeIcon, instagramIcon, rssIcon, syncIcon } from '../../utils/icons';

/**
 * An advert for the social and external feed sources of bSlider Pro, a separate plugin.
 * Nothing of those sources is in this plugin.
 */
const ProSocialPromo = ({ variant = 'full' }) => {
    const proBtn = (
        <a className="bsb_pro_promo_btn" href={adminUrl()} target="_blank" rel="noreferrer">
            {arrowUpRight(14, 14)}
            <span>{__('Get bSlider Pro', 'b-slider')}</span>
        </a>
    );

    if ('compact' === variant) {
        return (
            <div className="bsb_pro_promo is_compact">
                <div className="bsb_pro_promo_icon">{infoIcon(16, 16)}</div>

                <div className="bsb_pro_promo_body">
                    <p className="bsb_pro_promo_text">
                        {__('Social and external feeds are available in bSlider Pro.', 'b-slider')}
                    </p>
                </div>

                {proBtn}
            </div>
        );
    }

    return (
        <div className="bsb_pro_promo">
            <div className="bsb_pro_promo_icon">{infoIcon(20, 20)}</div>

            <div className="bsb_pro_promo_body">
                <span className="bsb_pro_promo_badge">{__('bSlider Pro', 'b-slider')}</span>

                <h4 className="bsb_pro_promo_title">{__('Display social & external feeds', 'b-slider')}</h4>

                <p className="bsb_pro_promo_text">
                    {__('bSlider Pro, a separate plugin, adds slides from YouTube, Instagram, RSS and JSON feeds, synced on a schedule.', 'b-slider')}
                </p>

                <ul className="bsb_pro_promo_perks is-social-perks">
                    <li>{youtubeIcon(14, 14)} <span>{__('YouTube Feeds', 'b-slider')}</span></li>
                    <li>{instagramIcon(14, 14)} <span>{__('Instagram Feeds', 'b-slider')}</span></li>
                    <li>{rssIcon(14, 14)} <span>{__('RSS & JSON Feeds', 'b-slider')}</span></li>
                    <li>{syncIcon(14, 14)} <span>{__('Auto-sync Feeds', 'b-slider')}</span></li>
                </ul>
            </div>

            {proBtn}
        </div>
    );
};

export default ProSocialPromo;
