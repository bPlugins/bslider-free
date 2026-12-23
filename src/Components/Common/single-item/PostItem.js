import { createElement } from 'react';
import Excerpt from '../Layouts/grid/Excerpt';
import AcfFields, { resolveSlideImage, resolveButtonLink, resolveButtonText, resolveTitle } from './AcfFields';
import LinkedPicture from './LinkedPicture';
import SlideLink from './SlideLink';
import FreeParts, { isPlaced } from './FreeParts';
import { lightboxCaption, plainText } from '../../../utils/functions';

const PostItem = (props) => {
    const { attributes, post, index, clientId, isBackEnd = false, isSelected = false, classNames = {} } = props;
    const { title, desc, button, image, lightbox } = attributes;

    const { thumbnail } = post || {};
    // Older blocks have no `isVisible` key, so only an explicit `false` hides any of the three.
    const btnLabel = button?.isVisible !== false ? resolveButtonText(post, attributes, button?.text) : '';
    const showTitle = title?.isVisible !== false;
    const showDesc = desc?.isVisible !== false;
    const slideImg = resolveSlideImage(post, attributes, thumbnail);
    const btnLink = resolveButtonLink(post, attributes);
    const postTitle = resolveTitle(post, attributes);

    /**
     * The whole picture as the link to the post, on every layout and without being asked.
     *
     * A slide whose button is hidden had nothing on it a click could reach: the caption laid over it is
     * `pointer-events: none` so the arrows underneath stay usable, and only the anchors inside it take
     * clicks back. `btnLink` rather than the permalink directly, so the picture and the button can never
     * lead to two different places.
     *
     * When there is no image the picture anchor has zero height and cannot be clicked — so a full-slide
     * overlay anchor (`bsbSlideOverlay`) covers the whole item instead. It sits below the caption in
     * z-order, so the button and any links inside the caption still take their own clicks.
     */
    /**
     * Which of the two the picture's click is for — the post, or the picture itself.
     *
     * `lightbox` is the one value the removed `Clicking the picture` dropdown never wrote, so anything
     * else — a saved `none`, a saved `button`, or nothing at all — is the link, which is what every
     * post slide did before this setting came back. See `DefaultGeneral`, where the choice is offered.
     */
    const isLightbox = 'lightbox' === image?.link && !!slideImg?.url;

    /* The caption inside the lightbox. `postTitle` is the title the slide itself shows, resolved above
       — the same string, so one picture cannot carry two titles.

       `custom` is an image-slider mode: a post slide comes from a query, so there is no per-slide field
       and nothing for it to resolve to. The picker leaves the option out here, but a slider switched
       over from the image source keeps the saved value — reading it as `title` is what stops the
       caption silently vanishing on that switch. */
    const captionMode = 'custom' === lightbox?.caption ? 'title' : lightbox?.caption;

    const lbCaption = isLightbox
        ? lightboxCaption(captionMode, {
            imageCaption: slideImg?.alt || '',
            title: String(postTitle || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
        })
        : '';

    /* The lightbox shows the picture, so that is what the anchor points at. `Posts.php` asks
       `get_the_post_thumbnail_url` for `fImgSize`, which is `full`, so there is no smaller render to
       choose between here. */
    const imageHref = isLightbox ? (slideImg?.url || '') : (btnLink || '');
    const accessibleLabel = plainText(postTitle) || imageHref;

    const titleEl = showTitle && postTitle && createElement("h5", {
        className: `bsbTitle ${classNames.title || ''}`, dangerouslySetInnerHTML: { __html: postTitle }
    }, null);
    const descEl = showDesc && <Excerpt attributes={attributes} classNames={classNames} post={post} />;
    // Same new-tab switch as the picture.
    const btnEl = btnLabel && <div className={`b-slider-carousel-button ${classNames.btn || ''}`}>
        <SlideLink href={btnLink} linkTarget={image?.linkTarget} isBackEnd={isBackEnd} isSelected={isSelected} dangerouslySetInnerHTML={{ __html: btnLabel }} />
    </div>;

    return <div className={`b-slider-item ${index === 0 ? 'active' : ''} ${imageHref ? 'is-linked' : ''} ${classNames.item || ''}`}>
        {/* Overlay anchor — only when there is a link but no image to carry it. The picture anchor
            handles the image case; this one handles the no-image case so the whole slide is still
            reachable without a visible image. Hidden from assistive technology because the button
            below already names the destination. */}
        {imageHref && !slideImg?.url && <SlideLink
            className='bsbSlideOverlay'
            href={imageHref}
            linkTarget={image?.linkTarget}
            rel={'_blank' === image?.linkTarget ? 'noopener noreferrer' : undefined}
            isBackEnd={isBackEnd}
            isSelected={isSelected}
            aria-hidden='true'
            tabIndex='-1'
        />}
        <div className="b-slider-img">
            {slideImg?.url && <LinkedPicture
                href={imageHref}
                linkTarget={image?.linkTarget}
                /* The picture here carries no `alt`, so without this the link would have no accessible
                   name — an image inside a link is what names that link, and there is none to read. */
                label={accessibleLabel}
                lightbox={isLightbox}
                caption={lbCaption}
                clientId={clientId}
                attributes={attributes}
                isBackEnd={isBackEnd}
                isSelected={isSelected}
            >
                <img src={slideImg.url} />
            </LinkedPicture>}
        </div>

        <div className={classNames.contentArea || 'b-slider-content-area'}>
            <div className={`b-slider-caption-content ${classNames.captionContent || ''}`}>
                {!isPlaced(attributes, 'title') && titleEl}

                {!isPlaced(attributes, 'desc') && descEl}

                {!isPlaced(attributes, 'button') && btnEl}
            </div>
        </div>

        <FreeParts parts={[['title', isPlaced(attributes, 'title') && titleEl], ['desc', isPlaced(attributes, 'desc') && descEl], ['button', isPlaced(attributes, 'button') && btnEl]]} />

        {/* Last, so the ACF layer paints over the image and caption rather than under them. */}
        <AcfFields post={post} attributes={attributes} classNames={classNames} isBackEnd={isBackEnd} isSelected={isSelected} />
    </div>
}
export default PostItem;
