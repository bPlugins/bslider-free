import { useRef, useEffect } from 'react';
import Sliders from '../Sliders';
import { bSliderLightboxConfig, plyrInt } from '../../../utils/config';
import ImageItem from '../single-item/ImageItem';
import PostItem from '../single-item/PostItem';
import WooItem from '../single-item/WooItem';
import { isEmbedVideo } from '../../../utils/functions';
import CheckPopUp from '../video/Common/CheckPopUP';

const Default = ({ attributes, firstPosts, products, commonDeProps }) => {
    const { clientId, carousel, setCarousel, isBackEnd = false, isSelected = false } = commonDeProps;
    const { sourceType, sliders, position, videoConf, layoutType } = attributes;

    const videoRefs = useRef([]);
    const hiddenVideoRefs = useRef([]);

    const classProps = {
        item: 'carousel-item',
        contentArea: 'carousel-caption',
        captionContent: position?.top ? ('0' === position.top ? 'b-slider-pos-center-center' : 'b-slider-pos-bottom-center') : (position ? `b-slider-pos-${position.split(' ').join('-')}` : ''),
        title: `animate__animated animate__fadeInLeft`,
        desc: `animate__animated animate__fadeInRight`,
        btn: `animate__animated animate__zoomIn`,
    }

    useEffect(() => {
        plyrInt(clientId, videoRefs, hiddenVideoRefs, attributes);

    }, [sliders, sourceType, layoutType, videoConf]);

    useEffect(() => {
        bSliderLightboxConfig(clientId, attributes);
    }, [clientId, videoConf]);

    // Slides built from blocks arrive as one pre-rendered string (see render.php's `_blocksHtml`
    // bridge) and are put straight into `.carousel-inner`, not into a wrapper inside it:
    // Bootstrap lays a carousel out with `float`/`margin-right` on `.carousel-item`, which only
    // resolves against `.carousel-inner` itself. One element in between and the slides stop
    // stacking on top of each other.
    if ('blocks' === sourceType) {
        return <Sliders {...{ attributes, firstPosts, products, carousel, setCarousel, clientId, isBackend: isBackEnd }}>
            <div className="carousel-inner" dangerouslySetInnerHTML={{ __html: attributes._blocksHtml || '' }} />
        </Sliders>;
    }

    return <Sliders {...{ attributes, firstPosts, products, carousel, setCarousel, clientId, isBackend: isBackEnd }}>
        <div className="carousel-inner">
            {(() => {
                switch (sourceType) {
                    case 'posts':
                        return firstPosts?.map((post, index) => <PostItem key={index} {...{
                            attributes, post, index, clientId, isBackEnd, isSelected, classNames: classProps
                        }} />)

                    case 'woo':
                        return firstPosts?.map((product, index) => <WooItem key={index} {...{
                            attributes, product, index, clientId, isBackEnd, isSelected, classNames: classProps
                        }} />)

                    case 'video':
                        return <>
                            <CheckPopUp sliders={sliders} videoRefs={videoRefs} attributes={attributes} id={clientId} isBackEnd={isBackEnd} classNames={classProps} />

                            <div className='bsb-backend-inner-item'>
                                {sliders?.map((slider, index) => {
                                    const { img, video } = slider || {};
                                    const posterImage = img?.url && img?.url;

                                    return <div ref={(el) => (hiddenVideoRefs.current[index] = el)} key={index} className={`b-slider-carousel-items ${index === 0 ? 'active' : ''}`} >

                                        {/* Kept empty for YouTube and Vimeo, so the browser asks them for nothing before a click. */}
                                        {!isEmbedVideo(video?.url) && <video controls poster={posterImage} className="bsbvid">
                                            <source src={video?.url} type="video/mp4" />
                                        </video>}
                                    </div>
                                })}
                            </div>
                        </>
                    default:
                        return sliders?.map((slide, index) => <ImageItem key={index} {...{
                            attributes, slide, index, clientId, isBackEnd, isSelected, classNames: classProps
                        }} />);
                }
            })()}
        </div>
    </Sliders>
}
export default Default;