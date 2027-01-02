import { __, sprintf } from '@wordpress/i18n';
import { useState, useEffect, useRef } from "react";
import { bSliderLightboxConfig, plyrInt, bSliderOpenVideoPopup, galleryOf, GALLERY_ATTR } from '../../../../utils/config';
import { isEmbedVideo, safeMediaUrl } from '../../../../utils/functions';
import ImageItem from '../../single-item/ImageItem';
import PostItem from '../../single-item/PostItem';
import WooItem from '../../single-item/WooItem';
import { loaderIcon, placeholderImg, play } from '../../../../utils/icons';

const Grid = ({ attributes, commonDeProps }) => {
    const { sliders, columns, grid, sourceType, postsQuery, videoConf, layoutType } = attributes;
    const { clientId, isBackEnd, isSelected = false } = commonDeProps;
    const { isPopup, icon } = videoConf;
    const { per_page } = postsQuery;
    // style.scss has classes for 1 to 12 columns; a larger saved number is drawn as 12.
    const [desktop, tablet, mobile] = [columns?.desktop, columns?.tablet, columns?.mobile].map(count => Math.min(12, count) || count);
    const { paginationType } = grid;
    const [items, setItems] = useState([]);

    const [currentPage, setCurrentPage] = useState(1);
    const [visibleCount, setVisibleCount] = useState(parseInt(per_page) > 0 ? parseInt(per_page) : 0);
    const [loading, setLoading] = useState(false);

    const videoRefs = useRef([]);
    const hiddenVideoRefs = useRef([]);
    // `-1` (or anything below 1) means show every item, so the page size becomes the full set.
    const perPage = parseInt(per_page) > 0 ? parseInt(per_page) : (items?.length || 0);

    useEffect(() => {
        setItems(sliders);
    }, [sliders]);

    useEffect(() => {
        setVisibleCount(perPage);
    }, [perPage, paginationType, items?.length]);

    const paginatedItems = () => {
        if (paginationType === 'pagination') {
            const start = (currentPage - 1) * perPage;
            return items?.slice(start, start + perPage);

        } else {
            return items?.slice(0, visibleCount > 0 ? visibleCount : perPage);
        }
    };

    useEffect(() => {
        plyrInt(clientId, videoRefs, hiddenVideoRefs, attributes);

    }, [items, sourceType, layoutType, videoConf]);

    useEffect(() => {
        bSliderLightboxConfig(clientId, attributes);
    }, [clientId, videoConf]);

    const totalPages = perPage > 0 ? Math.ceil(items?.length / perPage) : 1;

    // Load More
    const handleLoadMore = () => {
        setLoading(true);
        setTimeout(() => {
            setVisibleCount((prev) => Math.min(parseInt(prev) + parseInt(perPage), items?.length));
            setLoading(false);
        }, 600);
    };

    // Handle Page Change 
    const handlePageChange = (page) => {
        setCurrentPage(page);
    };

    const remainingCount = items?.length - visibleCount;

    return (
        <div className="b-slider-grid-wrapper">
            <div className={`b-slider-grid bsbCarousel b-slider-columns-${desktop} b-slider-columns-tablet-${tablet} b-slider-columns-mobile-${mobile}`}>
                {(() => {
                    switch (sourceType) {
                        case 'image':
                            return paginatedItems()?.map((slide, index) => <ImageItem key={index} {...{
                                attributes, slide, index, clientId, isBackEnd, isSelected, classNames: {
                                    contentArea: 'b-slider-content-area'
                                }
                            }} />);
                        case 'posts':
                            return paginatedItems()?.map((post, index) => <PostItem key={index} {...{
                                attributes, post, index, clientId, isBackEnd, isSelected, classNames: {
                                    contentArea: 'b-slider-content-area'
                                }
                            }} />);

                        case 'woo':
                            return paginatedItems()?.map((product, index) => <WooItem key={index} {...{
                                attributes, product, index, clientId, isBackEnd, isSelected, classNames: {
                                    contentArea: 'b-slider-content-area'
                                }
                            }} />);
                        case 'video':
                            return paginatedItems()?.map((slide, index) => !(isPopup || isEmbedVideo(slide?.video?.url)) ? <div ref={(el) => (videoRefs.current[index] = el)} key={index} className={`b-slider-video-item ${index === 0 ? 'active' : ''}`} >
                                <video controls poster={slide?.img?.url} className="bsbvid">
                                    <source src={slide?.video?.url} type="video/mp4" /></video>
                            </div> :
                                <a {...{ [GALLERY_ATTR]: galleryOf(clientId) }} key={index} className={`b-slider-lightbox-area b-slider-video-item ${index === 0 ? 'active' : ''}`} href={safeMediaUrl(slide?.video?.url)} data-type='video' onClick={isBackEnd ? (e) => { e.preventDefault(); e.stopPropagation(); const realIdx = sliders.indexOf(slide); bSliderOpenVideoPopup(sliders, realIdx >= 0 ? realIdx : index, attributes); } : undefined}>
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
                                </a>)

                        default:
                            return null;
                    }
                })()}
            </div>

            {(paginationType === 'pagination' && perPage < items?.length) && (
                <div className="b-slider-pagination b-slider-button-area">
                    {/* Prev Button */}
                    <button onClick={() => handlePageChange(Math.max(currentPage - 1, 1))} className={`b-slider-pagination__button b-slider-pagination__button--prev ${currentPage === 1 ? 'b-slider-pagination__button--disabled' : ''}`} >{__('Prev', 'b-slider')}</button>

                    {/* Numbered Pagination */}
                    {Array.from({ length: totalPages }, (_, i) => (
                        <button key={i} onClick={() => handlePageChange(i + 1)} className={`b-slider-pagination__button ${currentPage === i + 1 ? "b-slider-pagination__button--active" : ""}`} > {i + 1} </button>
                    ))}

                    {/* Next Button */}
                    <button onClick={() => handlePageChange(Math.min(currentPage + 1, totalPages))} className={`b-slider-pagination__button b-slider-pagination__button--next ${currentPage === totalPages ? 'b-slider-pagination__button--disabled' : ''}`} >{__('Next', 'b-slider')}</button>
                </div>
            )}


            {paginationType === 'loadMore' && visibleCount < items?.length && (
                <div className="b-slider-load-more b-slider-button-area">
                    <button className="b-slider-load-more__button" onClick={handleLoadMore} disabled={loading}>
                        {loading ? (
                            <span className="b-slider-loader" aria-label={__('Loading', 'b-slider')}>
                                {loaderIcon}
                            </span>
                        ) : (
                            sprintf(/* translators: %d: how many items are left. */ __('Load More (%d)', 'b-slider'), remainingCount)
                        )}
                    </button>
                </div>
            )}
        </div>
    );
};
export default Grid;