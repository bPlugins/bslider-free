
import { useEffect, useRef, useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';
import AutoplayToggle, { isKeyboardFocusIn, prefersReducedMotion } from '../AutoplayToggle';
import { Navigation, A11y, Autoplay, Mousewheel, Pagination } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import "swiper/css/autoplay";
import 'swiper/css/navigation';
import 'swiper/css/pagination';

import { bSliderLightboxConfig, plyrInt, bSliderOpenVideoPopup, galleryOf, GALLERY_ATTR } from '../../../utils/config';
import { gapValue, holdTime, isEmbedVideo, isRtlSlider, isVerticalCarousel, safeMediaUrl, slideCount, slideSpeedMs } from '../../../utils/functions';
import { placeholderImg, play } from '../../../utils/icons';
import { arrowSvg } from '../../../utils/arrows';
import ImageItem from '../single-item/ImageItem';
import { breakpointsOf } from '../../../utils/breakpoints';
import PostItem from '../single-item/PostItem';
import WooItem from '../single-item/WooItem';

/* The carousel styles this plugin draws; any other saved style is drawn as Standard. */
const CAROUSEL_STYLES = ['standard', 'center'];

/* Own state and Swiper's events, so a press does not re-render (and rebuild) the carousel. */
const SwiperAutoplayToggle = ({ swiperRef, pausedRef }) => {
    const [playing, setPlaying] = useState(() => !pausedRef.current);

    useEffect(() => {
        const swiper = swiperRef.current;

        if (!swiper || swiper.destroyed) {
            return undefined;
        }

        const on = () => setPlaying(true);
        const off = () => setPlaying(false);

        swiper.on('autoplayStart', on);
        swiper.on('autoplayStop', off);
        setPlaying(!!swiper.autoplay?.running);

        return () => {
            swiper.off('autoplayStart', on);
            swiper.off('autoplayStop', off);
        };
    }, []);

    const toggle = () => {
        const swiper = swiperRef.current;

        if (!swiper?.autoplay || swiper.destroyed) {
            return;
        }

        pausedRef.current = playing;

        if (playing) {
            swiper.autoplay.stop();
        } else {
            swiper.autoplay.start();
        }
    };

    return <AutoplayToggle playing={playing} onToggle={toggle} />;
};

const Carousel = (props) => {
    const { attributes, firstPosts, products, commonDeProps } = props;
    const videoRefs = useRef([]);
    const hiddenVideoRefs = useRef([]);
    const swiperRef = useRef(null);
    // The wrapper element, so the layer passes below have a scope to walk.
    const rootRef = useRef(null);
    const prevRef = useRef(null);
    const nextRef = useRef(null);
    const { sourceType, sliders, columns, carousel, columnGap, arrow, arrowStyle, videoConf, indicator } = attributes;
    const rtl = isRtlSlider(attributes);
    const { loop, isAutoPlay, autoPlayDelay, mousewheel, pagination } = carousel;
    const carouselStyle = CAROUSEL_STYLES.includes(carousel.carouselStyle) ? carousel.carouselStyle : 'standard';

    const { clientId, activeIndex, isBackEnd, isSelected = false } = commonDeProps;

    useEffect(() => {
        if (isBackEnd && swiperRef.current) {
            swiperRef.current.slideTo(activeIndex || 0);
        }
    }, [activeIndex]);
    const { isPopup, icon } = videoConf;
    const autoplay = isAutoPlay ? { delay: holdTime(autoPlayDelay) } : false;
    /* Moves only with Autoplay on. Reduced motion starts paused. */
    const autoplays = !isBackEnd && !!isAutoPlay;
    const pausedRef = useRef(prefersReducedMotion());
    const centeredSlides = carouselStyle === 'center';

    // Tablet and Desktop start just above the slider's own Mobile and Tablet widths.
    const bp = breakpointsOf(attributes);
    const breakpoints = {
        0: {
            slidesPerView: slideCount(columns?.mobile),
            spaceBetween: gapValue(columnGap)
        },
        [bp.mobile + 1]: {
            slidesPerView: slideCount(columns?.tablet),
            spaceBetween: gapValue(columnGap)
        },
        [bp.tablet + 1]: {
            slidesPerView: slideCount(columns?.desktop),
            spaceBetween: gapValue(columnGap)
        }
    };

    const swiperSettings = {
        modules: [Navigation, A11y, Autoplay, Mousewheel, Pagination],
        speed: slideSpeedMs(attributes) || 300,
        a11y: {
            prevSlideMessage: __('Previous slide', 'b-slider'),
            nextSlideMessage: __('Next slide', 'b-slider'),
            /* translators: Keep {{index}}, Swiper puts the slide number there. */
            paginationBulletMessage: __('Go to slide {{index}}', 'b-slider'),
            /* translators: Keep {{index}} and {{slidesLength}}: the slide number and how many slides. */
            slideLabelMessage: __('{{index}} of {{slidesLength}}', 'b-slider'),
            containerRoleDescriptionMessage: __('carousel', 'b-slider'),
            containerRole: 'region',
            containerMessage: __('Slider', 'b-slider'),
            itemRoleDescriptionMessage: __('slide', 'b-slider'),
        },
        loop,
        // At the first and last slide the page scrolls on, as in the Default layout.
        mousewheel: mousewheel ? { releaseOnEdges: true } : false,
        autoplay,
        centeredSlides,
        breakpoints,
        navigation: arrow?.visibility ? { prevEl: prevRef.current, nextEl: nextRef.current } : false,
        // Slides change by touch swipe and, as Swiper does by default, by dragging with the mouse.
        allowTouchMove: true,
        // Only a slider saved as Standard (or Ticker, drawn as Standard) may run vertically, as before.
        direction: isVerticalCarousel(carousel) ? 'vertical' : 'horizontal',
        pagination: pagination ? {
            // Only a placeholder: onBeforeInit points it at this slider's own dots.
            el: '.bsb-carousel-pagination',
            clickable: true,
            bulletClass: 'bsb-bullet',
            bulletActiveClass: 'active',
            renderBullet: (index, className) => {
                /* translators: %d: slide number. */
                return `<button class="${className}" aria-label="${sprintf(__('Go to slide %d', 'b-slider'), index + 1).replace(/"/g, '&quot;')}"></button>`;
            }
        } : false
    }

    useEffect(() => {
        bSliderLightboxConfig(clientId, attributes);
    }, [clientId, videoConf]);

    const countSlides = () => ({ posts: () => firstPosts?.length, woo: () => products?.length }[sourceType]?.() ?? sliders?.length ?? 0);

    /* Keyboard focus inside stops autoplay for good, so a focused link never slides away. */
    const onFocusIn = e => {
        if (isKeyboardFocusIn(e)) {
            pausedRef.current = true;
            swiperRef.current?.autoplay?.stop();
        }
    };

    /* ← → (↑ ↓ when vertical) once the carousel has focus, e.g. after a click inside it. */
    const onKeyDown = e => {
        const swiper = swiperRef.current;

        if (!swiper || swiper.destroyed || e.target.closest?.('input, textarea, select, [contenteditable="true"]')) {
            return;
        }

        const keys = 'vertical' === swiper.params?.direction ? { ArrowUp: -1, ArrowDown: 1 } : (rtl ? { ArrowLeft: 1, ArrowRight: -1 } : { ArrowLeft: -1, ArrowRight: 1 });
        const step = keys[e.key];

        if (!step) {
            return;
        }

        e.preventDefault();

        if (step > 0) {
            swiper.slideNext();
        } else {
            swiper.slidePrev();
        }
    };

    /* tabIndex -1: a click anywhere focuses the carousel so ← → work, without adding a Tab stop. */
    const SWIPER_ELE = () => <div ref={rootRef} className={`bsb-main-carousel-wrapper b-slider-source-${sourceType}`} tabIndex={isBackEnd ? undefined : -1} onFocus={autoplays ? onFocusIn : undefined} onKeyDown={!isBackEnd ? onKeyDown : undefined}>

        <div className="bsb-carousel-wrapper b-slider-carousel-wrapper">
            {arrow?.visibility && (
                <div className="bsbArrowWrapper bsbButtonDesign">

                    <button ref={prevRef} className="bsbArrowButtonPrev bsbArrowButton" dangerouslySetInnerHTML={{ __html: arrowSvg(arrowStyle)[rtl ? 'right' : 'left'](arrow?.size, arrow?.color) }}></button>

                    <button ref={nextRef} className="bsbArrowButtonNext bsbArrowButton" dangerouslySetInnerHTML={{ __html: arrowSvg(arrowStyle)[rtl ? 'left' : 'right'](arrow?.size, arrow?.color) }}></button>
                </div>
            )}

            {autoplays && attributes.autoplayToggle && countSlides() > 1 && <SwiperAutoplayToggle swiperRef={swiperRef} pausedRef={pausedRef} />}

            <Swiper {...swiperSettings} key={rtl ? 'rtl' : 'ltr'}
                onBeforeInit={(swiper) => {
                    if (arrow?.visibility) {
                        swiper.params.navigation.prevEl = prevRef.current;
                        swiper.params.navigation.nextEl = nextRef.current;
                    }

                    // The class is on every carousel of the page; without this, all of them draw into the first one's dots.
                    const dots = swiper.el?.closest('.bsb-main-carousel-wrapper')?.querySelector(':scope > .b-slider-indicators-wrapper > .bsb-carousel-pagination');
                    if (dots && swiper.params.pagination) {
                        swiper.params.pagination.el = dots;
                    }
                }}
                onSwiper={(swiper) => {
                    swiperRef.current = swiper;

                    if (autoplays && pausedRef.current) {
                        swiper.autoplay?.stop();
                    }
                }}
                onInit={() => {
                    plyrInt(clientId, videoRefs, hiddenVideoRefs, attributes);
                }}>
                {(() => {
                    switch (sourceType) {
                        case 'image':
                            return sliders?.map((slide, index) => <SwiperSlide className={`b-slider-style-${carouselStyle}`} key={index}>
                                <ImageItem {...{
                                    attributes, slide, index, clientId, isBackEnd, isSelected, classNames: {
                                        contentArea: 'b-slider-content-area'
                                    }
                                }} />
                            </SwiperSlide>);

                        case 'posts':
                            return firstPosts?.map((post, index) => <SwiperSlide className={`b-slider-style-${carouselStyle}`} key={index}>
                                <PostItem {...{
                                    attributes, post, index, clientId, isBackEnd, isSelected, classNames: {
                                        contentArea: 'b-slider-content-area'
                                    }
                                }} />
                            </SwiperSlide>);

                        case 'woo':
                            return products?.map((product, index) => <SwiperSlide className={`b-slider-style-${carouselStyle}`} key={index}>
                                <WooItem {...{
                                    attributes, product, index, clientId, isBackEnd, isSelected, classNames: {
                                        contentArea: 'b-slider-content-area'
                                    }
                                }} />
                            </SwiperSlide>);

                        case 'video':
                            return sliders?.map((slide, index) => <SwiperSlide className={`b-slider-style-${carouselStyle}`} key={index}>
                                {!(isPopup || isEmbedVideo(slide?.video?.url)) ? <div ref={(el) => (videoRefs.current[index] = el)} key={index} className={`b-slider-video-item ${index === 0 ? 'active' : ''}`} >
                                    <video controls poster={slide?.img?.url} className="bsbvid">
                                        <source src={slide?.video?.url} type="video/mp4" /></video>
                                </div> :
                                    <a {...{ [GALLERY_ATTR]: galleryOf(clientId) }} className={`b-slider-lightbox-area b-slider-video-item b-slider-db-carousel ${index === 0 ? 'active' : ''}`} href={safeMediaUrl(slide?.video?.url)} data-type='video' onClick={isBackEnd ? (e) => { e.preventDefault(); e.stopPropagation(); bSliderOpenVideoPopup(sliders, index, attributes); } : undefined}>
                                        <div className="b-slider-media-area b-slider-pop-content-area">
                                            <div className="b-slider-img">
                                                <img src={safeMediaUrl(slide?.img?.url) || placeholderImg} alt={slide?.img?.caption || slide?.img?.alt || slide?.img?.title} />
                                                {icon && <div className="b-slider-play">
                                                    <div className="b-slider-play-icon">
                                                        {play}
                                                    </div>
                                                </div>}
                                            </div>
                                        </div>
                                    </a>
                                }
                            </SwiperSlide>)
                        default:
                            return null;
                    }
                })()}
            </Swiper>
        </div>

        {indicator.visibility && <div className='b-slider-indicators-wrapper'>
            <div className="bsb-carousel-pagination carousel-indicators"></div>
        </div>}
    </div>

    return <SWIPER_ELE />
}
export default Carousel;