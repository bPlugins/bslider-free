import { __ } from '@wordpress/i18n';
import { useState, useRef, useEffect } from 'react';
import { prefersReducedMotion } from '../../AutoplayToggle';
import { Navigation, Thumbs, FreeMode, Autoplay, Mousewheel } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import "swiper/css/autoplay";
import 'swiper/css/navigation';
import 'swiper/css/thumbs';
import 'swiper/css/free-mode';
import { bSliderLightboxConfig, plyrInt, bSliderOpenVideoPopup, galleryOf, GALLERY_ATTR } from '../../../../utils/config';
import { gapValue, holdTime, isEmbedVideo, isRtlSlider, safeMediaUrl, slideCount, slideSpeedMs } from '../../../../utils/functions';
import { arrowSvg } from '../../../../utils/arrows';
import ImageItem from '../../single-item/ImageItem';
import PostItem from '../../single-item/PostItem';
import WooItem from '../../single-item/WooItem';
import { placeholderImg, play } from '../../../../utils/icons';
import { breakpointsOf } from '../../../../utils/breakpoints';

const Thumbnails = ({ attributes, firstPosts, commonDeProps }) => {

    const videoRefs = useRef([]);
    const hiddenVideoRefs = useRef([]);
    const swiperRef = useRef(null);
    const prevRef = useRef(null);
    const nextRef = useRef(null);

    const { sourceType, sliders, carousel, arrow, arrowStyle, columns, columnGap, videoConf } = attributes;
    const rtl = isRtlSlider(attributes);
    const { clientId, activeIndex, isBackEnd, isSelected = false } = commonDeProps;

    useEffect(() => {
        if (isBackEnd && swiperRef.current) {
            swiperRef.current.slideTo(activeIndex || 0);
        }
    }, [activeIndex]);
    const { loop, isAutoPlay, autoPlayDelay, mousewheel } = carousel;
    const { isPopup, icon } = videoConf;
    // Thumbnails sit under the slider.
    const position = { desktop: 'bottom' };
    // const autoplay = isAutoPlay ? { delay: autoPlayDelay } : false;
    const [thumbsSwiper, setThumbsSwiper] = useState(null);

    // Tablet and Desktop start just above the slider's own Mobile and Tablet widths.
    const bp = breakpointsOf(attributes);
    const breakpoints = {
        0: {
            slidesPerView: slideCount(columns?.mobile)
        },
        [bp.mobile + 1]: {
            slidesPerView: slideCount(columns?.tablet)
        },
        [bp.tablet + 1]: {
            slidesPerView: slideCount(columns?.desktop)
        }
    };

    const mainSlider = {
        modules: [Navigation, FreeMode, Thumbs, Autoplay, Mousewheel],
        speed: slideSpeedMs(attributes) || 300,
        thumbs: thumbsSwiper ? { swiper: thumbsSwiper } : {},
        loop,
        mousewheel: mousewheel ? { releaseOnEdges: true } : false,
        // This layout has no pause button, so it stands still for visitors who ask for less motion.
        autoplay: isAutoPlay && !prefersReducedMotion() ? { delay: holdTime(autoPlayDelay) } : false,
        className: "bsb-main-slider",
        // The Thumbnails layout always shows its arrows in the free plugin.
        navigation: {
            nextEl: '.bsbArrowButtonNext',
            prevEl: '.bsbArrowButtonPrev'
        },

    }

    const thumbnailsSliderEle = {
        modules: [FreeMode, Thumbs],
        freeMode: true,
        loop: true,
        spaceBetween: gapValue(columnGap),
        breakpoints,
        watchSlidesProgress: true,
        className: `bsb-slider-thumbnail bsb-thumbnail-${position?.desktop}`
    }

    const wrapperClass = `bsb-main-carousel-wrapper b-slider-top-by-bottom b-slider-thumbs-${position.desktop}`;

    useEffect(() => {
        bSliderLightboxConfig(clientId, attributes);
    }, [clientId, videoConf]);

    return <div className={wrapperClass}>
        <ThumbnailsSlider {...{ attributes, thumbnailsSliderEle, setThumbsSwiper, firstPosts }} />

        <div className="bsb-carousel-wrapper b-slider-carousel-wrapper">

            <div className="bsbArrowWrapper bsbButtonDesign">
                <button ref={prevRef} type="button" aria-label={__('Previous slide', 'b-slider')} className="bsbArrowButtonPrev bsbArrowButton" dangerouslySetInnerHTML={{ __html: arrowSvg(arrowStyle)[rtl ? 'right' : 'left'](arrow?.size, arrow?.color) }}></button>
                <button ref={nextRef} type="button" aria-label={__('Next slide', 'b-slider')} className="bsbArrowButtonNext bsbArrowButton" dangerouslySetInnerHTML={{ __html: arrowSvg(arrowStyle)[rtl ? 'left' : 'right'](arrow?.size, arrow?.color) }}></button>
            </div>

            <Swiper {...mainSlider} key={rtl ? 'rtl' : 'ltr'}
                onBeforeInit={(swiper) => {
                    swiper.params.navigation.prevEl = prevRef.current;
                    swiper.params.navigation.nextEl = nextRef.current;
                }}
                onSwiper={(swiper) => { swiperRef.current = swiper; }}
                onInit={() => {
                    plyrInt(clientId, videoRefs, hiddenVideoRefs, attributes);
                }}>
                {(() => {
                    switch (sourceType) {
                        case 'image':
                            return sliders?.map((slide, index) => <SwiperSlide key={index}>
                                <ImageItem {...{
                                    attributes, slide, index, clientId, isBackEnd, isSelected, classNames: {
                                        contentArea: 'b-slider-content-area'
                                    }
                                }} />
                            </SwiperSlide>);
                        case 'posts':
                            return firstPosts?.map((post, index) => <SwiperSlide key={index}>
                                <PostItem {...{
                                    attributes, post, index, clientId, isBackEnd, isSelected, classNames: {
                                        contentArea: 'b-slider-content-area'
                                    }
                                }} />
                            </SwiperSlide>);
                        case 'woo':
                            return firstPosts?.map((product, index) => <SwiperSlide key={index}>
                                <WooItem {...{
                                    attributes, product, index, clientId, isBackEnd, isSelected, classNames: {
                                        contentArea: 'b-slider-content-area'
                                    }
                                }} />
                            </SwiperSlide>);

                        case 'video':

                            return sliders?.map((slide, index) => {
                                return (
                                    <SwiperSlide key={index}>
                                        {!(isPopup || isEmbedVideo(slide?.video?.url)) ? <div ref={(el) => (videoRefs.current[index] = el)} key={index} className={`b-slider-video-item ${index === 0 ? 'active' : ''}`} >
                                            <video controls poster={slide?.img?.url} className="bsbvid">
                                                <source src={slide?.video?.url} type="video/mp4" /></video>
                                        </div> :
                                            <a {...{ [GALLERY_ATTR]: galleryOf(clientId) }} className={`b-slider-lightbox-area b-slider-db-carousel ${index === 0 ? 'active' : ''}`} href={safeMediaUrl(slide?.video?.url)} data-type='video' onClick={isBackEnd ? (e) => { e.preventDefault(); e.stopPropagation(); bSliderOpenVideoPopup(sliders, index, attributes); } : undefined}> <div className="b-slider-media-area b-slider-pop-content-area">
                                                <div className="b-slider-img">
                                                    <img src={safeMediaUrl(slide?.img?.url) || placeholderImg} alt={slide?.img?.caption || slide?.img?.alt || slide?.img?.title} />
                                                    {icon && <div className="b-slider-play">
                                                        <div className="b-slider-play-icon">
                                                            {play}
                                                        </div>
                                                    </div>}
                                                </div>
                                            </div>
                                            </a>}
                                    </SwiperSlide>
                                );
                            })

                        default:
                            return null;
                    }
                })()}
            </Swiper>
        </div>
    </div>
}
export default Thumbnails;


export const ThumbnailsSlider = ({ attributes, thumbnailsSliderEle, setThumbsSwiper, firstPosts }) => {
    const { sourceType, sliders } = attributes;

    const getSlides = (items, getImage) =>
        items?.map((item, index) => {
            const { url, alt, title } = getImage(item) || {};
            const altText = item?.altText || alt || title;

            return (
                <SwiperSlide key={index}>
                    <div className="b-slider-single-thumbnails">
                        <div className="b-slider-img">
                            {url && (
                                <img src={url} alt={altText} />
                            )}
                        </div>
                    </div>
                </SwiperSlide>
            );
        });

    let slides = null;
    switch (sourceType) {
        case 'image':
        case 'video':
            slides = getSlides(sliders, item => item?.img);
            break;
        case 'posts':
        case 'woo':
            slides = getSlides(firstPosts, item => item?.thumbnail);
            break;
        default:
            return null;
    }

    return <Swiper {...thumbnailsSliderEle} key={isRtlSlider(attributes) ? 'rtl' : 'ltr'} onSwiper={setThumbsSwiper}>{slides}</Swiper>;
};
