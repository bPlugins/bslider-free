import { createElement, useEffect, useRef } from 'react';
import { bSliderOpenPopup, galleryOf, GALLERY_ATTR } from '../../../utils/config';
import { lightboxCaption, safeMediaUrl } from '../../../utils/functions';
import FreeParts, { isPlaced } from './FreeParts';

/**
 * The picture, wrapped in a lightbox trigger where the slider asks for one.
 *
 * **Off means no anchor at all**, which is the whole of the off state: the markup is exactly what it
 * was before the setting existed, so a slider saved without it renders byte for byte as it did.
 *
 * No `data-type`: Peekbox's `defaultType` is `image`. Videos carry `data-type="video"`, and both share
 * one gallery name so that a slider holding both opens as a single gallery.
 */
const LightboxPicture = ({ enabled, clientId, href, caption = '', attributes, isBackEnd = false, isSelected = false, children }) => {
    const anchor = useRef(null);
    const wasSelected = useRef(false);

    /**
     * Opening the lightbox in the editor, where Peekbox's own listener never sees the click: it listens
     * on the editor's document, and the slide is in the canvas iframe. `bSliderOpenPopup` opens it instead.
     *
     * The first click on an unselected slider is not the lightbox's to take: it is how the editor
     * selects the block, so it only has its default prevented (the anchor must not navigate).
     * `wasSelected` is recorded on mousedown because selecting a block is over before a click event exists.
     *
     * A hook cannot be skipped on some renders and not others, so this is called before the early
     * return below. It costs one ref on a slide that has no lightbox.
     */
    useEffect(() => {
        const trigger = anchor.current;

        if (!isBackEnd || !enabled || !trigger) {
            return;
        }

        const onDown = () => { wasSelected.current = isSelected; };

        const onClick = event => {
            // A keyboard-raised click has no mousedown behind it — `detail` is 0 — and reaching the
            // anchor with the keyboard means the block is already selected, so the prop is honest there.
            if (!(0 === event.detail ? isSelected : wasSelected.current)) {
                event.preventDefault();
                return;
            }

            event.preventDefault();
            event.stopPropagation();

            bSliderOpenPopup(clientId, attributes, trigger);
        };

        trigger.addEventListener('mousedown', onDown);
        trigger.addEventListener('click', onClick);

        return () => {
            trigger.removeEventListener('mousedown', onDown);
            trigger.removeEventListener('click', onClick);
        };
    }, [isBackEnd, enabled, isSelected, clientId, attributes]);

    if (!enabled || !href) {
        return <>{children}</>;
    }

    return <a
        ref={anchor}
        className='bsbLightboxImage'
        {...{ [GALLERY_ATTR]: galleryOf(clientId) }}
        href={href}
        /* The thumbnail in the lightbox's strip. */
        data-thumb={href}
        /* Left off where there is no caption: absence is the off state. */
        {...(caption ? { 'data-caption': caption } : {})}
    >
        {children}
    </a>;
};

const ImageItem = (props) => {

    const { attributes, slide, index, classNames = {}, clientId, isBackEnd = false, isSelected = false } = props;
    const { titleFCaption, title, desc: descOptions, image, lightbox } = attributes;

    // The same two switches the post source reads, so "hide the captions" means the same thing whatever
    // a slider is built from. Only an explicit `false` hides anything: a slider saved before these keys
    // existed has neither of them, and a missing key has to keep meaning "shown".
    const showTitle = title?.isVisible !== false;
    const showDesc = descOptions?.isVisible !== false;

    const { img, title: slideTitle, desc, altText } = slide || {};

    const titleCheck = titleFCaption ?
        (img?.caption || img?.title || slideTitle) :
        ((slideTitle !== null && slideTitle !== undefined) ?
            slideTitle :
            img?.caption || img?.title);

    /**
     * `is-linked` where the picture is a lightbox trigger, for the same reason a post slide carries it.
     *
     * Without it the click never reaches the anchor: `Style.js` lays `.b-slider-item:after` across the whole
     * slide to paint the overlay tint, and a pseudo-element is credited to the element it belongs to,
     * so hit-testing names `.b-slider-item` and Peekbox's `closest()` finds no trigger. The rule that makes
     * that layer transparent to clicks lives behind this class — see `.b-slider-item.is-linked` in style.scss.
     */
    const isLightbox = 'lightbox' === image?.link && !!img?.url;

    /* The line under the picture inside the lightbox. `titleCheck` for the `title` mode rather than
       `slideTitle` alone, so the caption is the words the slide is already showing — having the two
       disagree would mean one picture with two titles. */
    const lbCaption = isLightbox
        ? lightboxCaption(lightbox?.caption, {
            imageCaption: img?.caption || img?.alt || '',
            title: titleCheck
        })
        : '';

    const titleEl = showTitle && (slideTitle || img?.caption || img?.title) && createElement('h5', {
        className: `bsbTitle ${classNames.title || ''}`, dangerouslySetInnerHTML: { __html: titleCheck }
    }, null);
    const descEl = showDesc && desc && <p className={classNames.desc || ''} dangerouslySetInnerHTML={{ __html: desc }} />;

    // Wrapped in a box when the content background is "Box behind the text".
    const captionParts = <>
        {!isPlaced(attributes, 'title') && titleEl}

        {!isPlaced(attributes, 'desc') && descEl}
    </>;

    return <div className={`b-slider-item ${index === 0 ? 'active' : ''} ${isLightbox ? 'is-linked' : ''} ${classNames.item || ''}`}>
        <div className="b-slider-img">
            {img?.url && <LightboxPicture enabled={isLightbox} clientId={clientId} href={safeMediaUrl(img.url)} caption={lbCaption} attributes={attributes} isBackEnd={isBackEnd} isSelected={isSelected}>
                <img src={img.url} alt={altText || img?.alt || img?.title || String(slideTitle || '').replace(/<[^>]*>/g, '').trim()} />
            </LightboxPicture>}
        </div>

        <div className={classNames.contentArea || 'b-slider-content-area'}>
            <div className={`b-slider-caption-content ${classNames.captionContent || ''}`}>
                {'box' === attributes?.caption?.background ? <div className='bsb-caption-box'>{captionParts}</div> : captionParts}
            </div>
        </div>

        <FreeParts parts={[['title', isPlaced(attributes, 'title') && titleEl], ['desc', isPlaced(attributes, 'desc') && descEl]]} />
    </div>
}
export default ImageItem;