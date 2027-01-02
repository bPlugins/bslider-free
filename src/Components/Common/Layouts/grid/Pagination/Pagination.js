import { __, sprintf } from '@wordpress/i18n';
import { useEffect, useState } from 'react';

import { usePagination, DOTS } from './usePagination';
import { loaderIcon } from '../../../../../utils/icons';

const Pagination = ({ attributes, totalCount, onChange, isLoading }) => {
    const { postsQuery, grid } = attributes;
    const { per_page } = postsQuery;
    const [currentPage, setCurrentPage] = useState(1);
    const { paginationType } = grid;

    // `-1` (or anything below 1) means show every post, so there is nothing left to paginate.
    const pageSize = parseInt(per_page) > 0 ? parseInt(per_page) : (totalCount || 1);

    const paginationRange = usePagination({
        currentPage,
        totalCount,
        pageSize,
        siblingCount: 1
    });

    // Load More option change
    useEffect(() => {
        setCurrentPage(1);
    }, [paginationType]);

    if (currentPage === 0 || paginationRange?.length < 2) {
        return null;
    }

    let lastPage = paginationRange[paginationRange?.length - 1];
    const setPageNumber = pageNumber => {
        onChange(pageNumber);
        setCurrentPage(pageNumber);
    }

    return paginationType === 'pagination' ? <div className={`b-slider-pagination b-slider-button-area`}>
        <button className={`b-slider-pagination__button b-slider-pagination__button--prev ${currentPage === 1 ? 'b-slider-pagination__button--disabled' : ''}`} onClick={() => setPageNumber(currentPage - 1)}>{__('Prev', 'b-slider')}</button>

        {paginationRange.map((pageNumber, index) => {
            if (pageNumber === DOTS) {
                return <button className='b-slider-pagination__button b-slider-dots' key={index}>&#183;&#183;&#183;&#183;&#183;</button>;
            }

            return <button key={index} className={`b-slider-pagination__button ${pageNumber === currentPage ? 'b-slider-pagination__button--active' : ''}`} onClick={() => setPageNumber(pageNumber)} > {pageNumber}</button>;
        })}

        <button className={`b-slider-pagination__button b-slider-pagination__button--next ${currentPage === lastPage ? 'b-slider-pagination__button--disabled' : ''}`}
            onClick={() => setPageNumber(currentPage + 1)}
        >{__('Next', 'b-slider')}</button>
    </div> : (paginationType === 'loadMore' && (currentPage * pageSize < totalCount)) ? <div className="b-slider-load-more b-slider-button-area">
        <button className="b-slider-load-more__button" onClick={() => setPageNumber(currentPage + 1)}>
            {isLoading ? <span className="b-slider-loader" aria-label={__('Loading', 'b-slider')}>
                {loaderIcon}
            </span> : <>
                {sprintf(/* translators: %d: how many items are left. */ __('Load More (%d)', 'b-slider'), totalCount - currentPage * pageSize)}
            </>}
        </button>
    </div> : null;
};
export default Pagination;