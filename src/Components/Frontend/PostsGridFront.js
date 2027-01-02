import { createElement } from 'react';
import { useState, useEffect } from 'react';
import useAjaxPosts from '../../hooks/useAjaxPosts';
import Excerpt from '../Common/Layouts/grid/Excerpt';
import AcfFields, { resolveSlideImage, resolveButtonLink, resolveButtonText, resolveTitle } from '../Common/single-item/AcfFields';
import FreeParts, { isPlaced } from '../Common/single-item/FreeParts';
import LinkedPicture from '../Common/single-item/LinkedPicture';
import Pagination from '../Common/Layouts/grid/Pagination/Pagination';
import { bSliderLightboxConfig } from '../../utils/config';
import { lightboxCaption, plainText } from '../../utils/functions';

const PostsGridFront = ({ attributes, firstPosts, totalPosts, nonce, commonDeProps = {} }) => {
    const [posts, setPosts] = useState(firstPosts);
    const [pageNumber, setPageNumber] = useState(1);
    const { columns, button, title, desc, grid, image, lightbox } = attributes;
    const { clientId } = commonDeProps;
    const { paginationType } = grid;

    /* The same switch the four slider layouts read — see `PostItem`. A post grid draws its own slides
       rather than going through `PostItem`, so the setting has to be resolved here too. */
    const isLightboxOn = 'lightbox' === image?.link;
    const captionMode = 'custom' === lightbox?.caption ? 'title' : lightbox?.caption;

    const { posts: ajaxPosts, isLoading: isAPLoading } = useAjaxPosts(nonce, attributes, pageNumber);

    // Older blocks have no `isVisible` key, so only an explicit `false` hides any of the three.
    const btnLabel = button?.isVisible !== false ? button?.text : '';
    const showTitle = title?.isVisible !== false;
    const showDesc = desc?.isVisible !== false;

    // style.scss has classes for 1 to 12 columns; a larger saved number is drawn as 12.
    const [desktop, tablet, mobile] = [columns?.desktop, columns?.tablet, columns?.mobile].map(count => Math.min(12, count) || count);
    const dpPosts = (Array.isArray(posts) && posts?.length) ? posts : [];
    const shownPosts = pageNumber > 1 ? dpPosts : firstPosts;

    useEffect(() => {
        if (!isAPLoading && pageNumber > 1 && paginationType === 'loadMore') {
            setPosts([...posts, ...ajaxPosts]);
        }

        if (Array.isArray(ajaxPosts) && !isAPLoading && pageNumber > 1 && paginationType === 'pagination') {
            setPosts(ajaxPosts);
        }
    }, paginationType === 'pagination' ? [ajaxPosts, isAPLoading, pageNumber] : [ajaxPosts]);

    /* The other four layouts bind the lightbox from their own effect; this renderer replaces `Grid`
       for a post source, so without this its triggers are markup nothing is listening for. */
    useEffect(() => {
        bSliderLightboxConfig(clientId, attributes);
    }, [clientId, isLightboxOn]);

    return <div className="b-slider-grid-wrapper">
        <div className={`b-slider-grid bsbCarousel b-slider-columns-${desktop} b-slider-columns-tablet-${tablet} b-slider-columns-mobile-${mobile}`}>
            {
                shownPosts?.map((post, index) => {
                    const { thumbnail } = post;
                    const postTitle = resolveTitle(post, attributes);
                    const slideImg = resolveSlideImage(post, attributes, thumbnail);
                    // Resolved per post, since an ACF field gives each one its own label.
                    const itemBtnLabel = btnLabel ? resolveButtonText(post, attributes, btnLabel) : '';
                    // Mirrors PostItem: the whole picture is the link wherever the button points,
                    // and `LinkedPicture` renders the bare `<img>` when there is no link to make.
                    const isLightbox = isLightboxOn && !!slideImg?.url;
                    const imageHref = isLightbox ? slideImg.url : (resolveButtonLink(post, attributes) || '');
                    // Decoded for the `aria-label` only. Peekbox sets the caption with `innerHTML`, so it keeps the entities.
                    const plainTitle = plainText(postTitle);
                    const lbCaption = isLightbox
                        ? lightboxCaption(captionMode, { imageCaption: slideImg?.alt || '', title: String(postTitle || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() })
                        : '';
                    const titleEl = showTitle && postTitle && createElement('h5', {
                        className: 'bsbTitle', dangerouslySetInnerHTML: { __html: postTitle }
                    }, null);
                    const descEl = showDesc && <Excerpt attributes={attributes} post={post} />;
                    // The same new-tab switch the picture follows.
                    const btnEl = itemBtnLabel && <div className='b-slider-carousel-button'>
                        <a href={resolveButtonLink(post, attributes)} rel={'_blank' === image?.linkTarget ? 'noopener noreferrer' : 'noreferrer'} target={image?.linkTarget || undefined} dangerouslySetInnerHTML={{ __html: itemBtnLabel }} />
                    </div>;

                    return <div key={index} className={`b-slider-item ${index === 0 ? 'active' : ''} ${imageHref ? 'is-linked' : ''} `}>
                        <div className="b-slider-img">
                            {slideImg?.url && <LinkedPicture href={imageHref} linkTarget={image?.linkTarget} label={plainTitle || imageHref} lightbox={isLightbox} caption={lbCaption} clientId={clientId} attributes={attributes}>
                                <img src={slideImg.url} />
                            </LinkedPicture>}
                        </div>

                        <div className={'b-slider-content-area'}>
                            <div className="b-slider-caption-content">
                                {!isPlaced(attributes, 'title') && titleEl}

                                {!isPlaced(attributes, 'desc') && descEl}

                                {!isPlaced(attributes, 'button') && btnEl}
                            </div>
                        </div>

                        <FreeParts parts={[['title', isPlaced(attributes, 'title') && titleEl], ['desc', isPlaced(attributes, 'desc') && descEl], ['button', isPlaced(attributes, 'button') && btnEl]]} />

                        {/* Last, so the ACF layer paints over the image and caption. */}
                        <AcfFields post={post} attributes={attributes} />
                    </div>
                })
            }
        </div>

        {<Pagination attributes={attributes} isLoading={isAPLoading} totalCount={totalPosts} onChange={val => setPageNumber(val)} />}
    </div>
}
export default PostsGridFront;