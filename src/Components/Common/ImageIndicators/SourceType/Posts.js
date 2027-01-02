import { __, sprintf } from '@wordpress/i18n';
import { safeMediaUrl } from '../../../../utils/functions';


const Posts = ({ attributes, clientId, firstPosts }) => {
    const { indicator } = attributes;


    return firstPosts?.map((slider, index) => {

        return <button key={index} type="button" data-bs-target={`#bsbCarousel-${clientId} .carousel`} data-bsb-slide-to={index} className={`${index === 0 ? 'active' : ''}`} aria-current={index === 0 ? 'true' : undefined} aria-label={sprintf(/* translators: %d: slide number. */ __('Go to slide %d', 'b-slider'), index + 1)}>{'image' === indicator?.type && safeMediaUrl(slider?.thumbnail?.url) && <img src={safeMediaUrl(slider?.thumbnail?.url)} alt='' />}</button>
    })
}
export default Posts;