import { __ } from '@wordpress/i18n';
import { TextControl, TextareaControl } from "@wordpress/components";
import Label from '../../../../../bpl-tools/Components/Label/Label';
import { InlineDetailMediaUpload } from '../../../../../bpl-tools/Components/MediaControl/MediaControl';
import { isDefaultLayout, isPostSource, localSamplePicture, updateArrayItem } from '../../../utils/functions';
import ProNotice from '../../Panel/ProNotice';
import { PRO_FEATURES } from '../../../utils/pro-features';

const Item = ({ attributes, setAttributes, arrKey, index, setActiveIndex = false }) => {
    const { sourceType, layoutType } = attributes;
    const sliders = attributes[arrKey];
    const { title, img, video, desc, altText, } = sliders[index];

    const updateSlider = (type, val, childType = false) => {
        setAttributes({ [arrKey]: updateArrayItem(sliders, index, type, val, childType) });
    }

    return <>
        <div key={index} className="components_button_main" onClick={() => setActiveIndex(index)}>
            <Label className="bPlMT10" >{__('Slide', 'b-slider')} {sourceType === 'video' ? __('Video', 'b-slider') : __('Image', 'b-slider')}</Label>

            {sourceType === 'video' && <InlineDetailMediaUpload className='bPlMT10' value={video} types={['video']} onChange={val => updateSlider('video', val)} placeholder={__('Enter Video URL', 'b-slider')} />}

            <InlineDetailMediaUpload label={sourceType === 'video' ? __('Poster Url', 'b-slider') : ''} value={img?.url ? { ...img, url: localSamplePicture(img.url) } : img} types={['image']} onChange={val => updateSlider('img', val)} placeholder={__('Enter Image URL', 'b-slider')} />

            {/* Where Pro has its per-slide Rewrite with AI button. */}
            {'image' === sourceType && <ProNotice className='bPlMT10 bPlMB10' features={PRO_FEATURES.slideRewriteAi} />}

            {/* Shown over the poster, and over an inline player until it plays; only the Default layout prints them. */}
            {'video' === sourceType && isDefaultLayout(layoutType) && <>
                <TextControl className='bPlMT15' label={__("Title", 'b-slider')} labelPosition={__('top', 'b-slider')} value={title} placeholder={__('Enter Title', 'b-slider')} onChange={val => updateSlider('title', val)} />

                <TextareaControl label={__("Description", 'b-slider')} labelPosition={__('top', 'b-slider')} value={desc} placeholder={__('Enter desc', 'b-slider')} onChange={val => updateSlider('desc', val)} />
            </>}

            {(!isPostSource(sourceType) && sourceType !== 'video') && <>
                <TextControl label={__("Image Alt", 'b-slider')} labelPosition={__('top', 'b-slider')} value={altText != null ? altText : img?.caption || img?.title} placeholder={__('Enter Image Alt Text', 'b-slider')} onChange={val => updateSlider('altText', val)} />

                <TextControl label={__("Title", 'b-slider')} labelPosition={__('top', 'b-slider')} value={title} placeholder={__('Enter Title', 'b-slider')} onChange={val => updateSlider('title', val)} />

                <TextareaControl label={__("Description", 'b-slider')} labelPosition={__('top', 'b-slider')} value={desc} placeholder={__('Enter desc', 'b-slider')} onChange={val => updateSlider('desc', val)} />

                {/**
                  * Two notices rather than one, and that is a deliberate exception.
                  *
                  * `ProNotice` takes an array so a panel can merge lists into a single sentence, and
                  * that is right where the lists name the same kind of thing — the carousel panels
                  * that used to print two notices about the same controls. Here they do not: one is
                  * about the slide's button fields, the other about the lightbox, and merged they ran
                  * to six names in one sentence, eight lines deep in a 280px column. Two short
                  * sentences read faster than one long one, and nothing is repeated between them.
                  */}
                <ProNotice className='bPlMT15' features={PRO_FEATURES.slides} />

                {/* Always, not only while the slider's `Lightbox on click` is on. A free build has no
                    per-slide lightbox settings at all, so there is nothing here for the switch to
                    reveal — the notice is the whole of what this panel says about them, and hiding it
                    behind a setting in another panel would leave an author who has not found that
                    switch believing the feature does not exist. */}
                <ProNotice className='bPlMT10' features={PRO_FEATURES.lightboxSlide} />
            </>}
        </div>
    </>
}
export default Item;