import { __ } from '@wordpress/i18n';
import { produce } from 'immer';
import { ToggleControl, __experimentalUnitControl as UnitControl, __experimentalBoxControl as BoxControl, __experimentalAlignmentMatrixControl as AlignmentMatrixControl, RangeControl, BorderControl, SelectControl, PanelRow } from "@wordpress/components";
import { PanelBody } from '../../../Panel/AccordionPanel';
import { useState } from 'react';

import { ColorControl } from '../../../../../../bpl-tools/Components/ColorControl/ColorControl';
import ColorsControl from '../../../../../../bpl-tools/Components/ColorsControl/ColorsControl';
import Label from '../../../../../../bpl-tools/Components/Label/Label';
import Typography from '../../../../../../bpl-tools/Components/Typography/Typography';
import { arrowAnimOnOpt, arrowAnimOpt, emUnit, perUnit, pxUnit, styles, vhUnit } from '../../../../utils/options';
import HelpTip from '../../../Panel/HelpTip';
import GoogleFontHint from '../../../Panel/GoogleFontHint';
import ProNotice from '../../../Panel/ProNotice';
import ProPanel from '../../../Panel/ProPanel';
import { PRO_FEATURES } from '../../../../utils/pro-features';

import { BDevice } from '../../../../../../bpl-tools/Components/Deprecated';

const DefaultStyle = ({ attributes, setAttributes, updateObject }) => {

    const [DArrowWidth, setDArrowWidth] = useState('desktop');
    const [DArrowHeight, setDArrowHeight] = useState('desktop');

    const { layoutType, sourceType, titleTypo, titleColor, descTypo, descColor, titleMargin, descMargin, SliderOverly, borderRadius, arrowRadius, arrow, indicator, arrowBorder, deviceArrowWidth, arrowHeight, deviceArrowHeight, arrowWidth, arrowOffset, arrowPlacement = 'split', arrowGroupPosition = 'center right', arrowGap = '10px', arrowGroupDirection = 'auto', arrowOffsetY = '', arrowHideOn = {}, arrowHov = {}, arrowNext = {}, arrowAnim = '', arrowAnimOn = 'view' } = attributes;

    return <>
        {/* Hidden for `blocks` at the user's direction. Border Radius inside does still reach
            that source — it lands on the slides themselves — so this is a deliberate trade, not
            a dead panel: a blocks slider gives up slider-level radius, and a slide's own radius
            is set on the Slide block instead. Overly Color was the one with nothing to do here,
            going only to `.carousel-caption` and the lightbox play button. */}
        {'blocks' !== sourceType && <>
        <PanelBody className='bPlPanelBody' title={__('Slider', 'b-slider')} initialOpen={false}>
            <ColorControl className='mb20' label={__('Overly Color', 'b-slider')} value={SliderOverly} defaultColor="#59595952" onChange={(val) => { setAttributes({ SliderOverly: val }) }} />
            <small className="bsb_field_hint">{__('Laid over the image, under the title and description. Use a transparent colour to keep the image readable.', 'b-slider')}</small>

            <BoxControl className='mt20' label={__('Border Radius', 'b-slider')} values={borderRadius} onChange={val => setAttributes({ borderRadius: val })} resetValues={{ top: '0px', right: '0px', bottom: '0px', left: '0px' }} units={[pxUnit(3), emUnit(2)]} />

            <BorderControl className='mt20' label={__('Border', 'b-slider')} value={attributes.sliderBorder} onChange={val => setAttributes({ sliderBorder: val || {} })} />
            <ProNotice features={PRO_FEATURES.sliderStyle} />

        </PanelBody>
        </>}


        {/* The look of a slide's title and text — two elements a `blocks` slider does not have.
            Its slides are whatever blocks the user stacked in them, each styled by its own
            Gutenberg controls, and these rules are written against `.bsbTitle` and
            `.carousel-caption` (see Style.js), which that markup never emits. Left on show they
            were panels of settings that changed nothing. */}
        {'blocks' !== sourceType && <>
        <PanelBody className='bPlPanelBody' title={__('Title', 'b-slider')} initialOpen={false}>
            <Typography className='mt20 mb10' label={__('Typography:', 'b-slider')} value={titleTypo} onChange={val => setAttributes({ titleTypo: val })} defaults={{ fontSize: 25 }} produce={produce} />
            <GoogleFontHint typo={titleTypo} />

            <ColorControl className='mb20' label={__('Color', 'b-slider')} value={titleColor} defaultColor="#fff" onChange={val => setAttributes({ titleColor: val })} />

            <BoxControl label={__('Padding', 'b-slider')} values={titleMargin} onChange={val => setAttributes({ titleMargin: val })} resetValues={{ top: '0px', left: '0px', right: '0px', bottom: '0px' }} />

            <ProNotice features={PRO_FEATURES.contentStyle} />
        </PanelBody>

        <PanelBody className='bPlPanelBody' title={__('Description', 'b-slider')} initialOpen={false}>
            <Typography className='mt20 mb10' label={__('Typography:', 'b-slider')} value={descTypo} onChange={val => setAttributes({ descTypo: val })} defaults={{ fontSize: 25 }} produce={produce} />
            <GoogleFontHint typo={descTypo} />

            <ColorControl className='mb20' label={__('Color', 'b-slider')} value={descColor} defaultColor="#000" onChange={val => { setAttributes({ descColor: val }) }} />

            <BoxControl label={__("Margin", 'b-slider')} values={descMargin} onChange={val => setAttributes({ descMargin: val })} resetValues={{ top: '0px', left: '0px', right: '0px', bottom: '0px' }} />

            <ProNotice features={PRO_FEATURES.contentStyle} />
        </PanelBody>
        </>}



        {/* Same reasoning as Title and Description above: the button these style rules target
            is the one a slide's own content emits, which a `blocks` slider never has. Any
            button in it is a Gutenberg block carrying its own styling. */}
        {'blocks' !== sourceType &&
            <ProPanel title={__('Button', 'b-slider')} proTitle={__('Premium Button', 'b-slider')} features={PRO_FEATURES.buttonStyle} />}


        {(layoutType !== "grid") && <>

            {arrow.visibility && <PanelBody className='bPlPanelBody' title={__('Arrow', 'b-slider')} initialOpen={false}>
                <RangeControl className='mt20' label={__('Icon Size', 'b-slider')} value={arrow.size} onChange={(value) => {
                    updateObject('arrow', 'size', value)
                }} min={1} max={100} />

                {/* The device switch belongs to the control under it, so it goes in that control's
                    heading row. It used to be pushed across by an empty `<p>`, which left the row
                    looking like a stray blank field. */}
                <PanelRow className='bsb_device_row mt20'>
                    <Label className='mb0'>{__('Width:', 'b-slider')}</Label>
                    <BDevice device={DArrowWidth} onChange={val => setDArrowWidth(val)} />
                </PanelRow>

                <UnitControl className='mb0' value={deviceArrowWidth[DArrowWidth] || arrowWidth} onChange={val => { setAttributes({ deviceArrowWidth: { ...deviceArrowWidth, [DArrowWidth]: val } }) }} units={[pxUnit(400), vhUnit(30)]} isResetValueOnUnitChange={true} beforeIcon='grid-view' />

                <PanelRow className='bsb_device_row mt20'>
                    <Label className='mb0'>{__('Height:', 'b-slider')}</Label>
                    <BDevice device={DArrowHeight} onChange={val => setDArrowHeight(val)} />
                </PanelRow>

                <UnitControl className='' value={deviceArrowHeight[DArrowHeight] || arrowHeight} onChange={val => { setAttributes({ deviceArrowHeight: { ...deviceArrowHeight, [DArrowHeight]: val } }) }} units={[pxUnit(400), vhUnit(30)]} isResetValueOnUnitChange={true} beforeIcon='grid-view' />
                <small className="bsb_field_hint">{__('Set per device. Tablet falls back to desktop, and mobile to tablet, wherever a size is left unset.', 'b-slider')}</small>

                <ColorsControl className='mt10' label={__('Background', 'b-slider')} value={arrow}
                    onChange={val => setAttributes({ arrow: { ...arrow, ...val } })} defaults={{ bg: 'transparent' }} isColor={false} />

                {/* Empty = the next arrow uses Background. */}
                <ColorsControl className='mt10' label={__('Next Arrow Background', 'b-slider')} value={arrowNext}
                    onChange={val => setAttributes({ arrowNext: { ...arrowNext, ...val } })} defaults={{ bg: '' }} isColor={false} />

                <ColorsControl className='mt10' label={__('Hover Colors', 'b-slider')} value={arrowHov}
                    onChange={val => setAttributes({ arrowHov: val })} defaults={{ color: '', bg: '' }} />

                <BorderControl className='mt10' label={__("Border", "b-slider")} value={arrowBorder} onChange={val => setAttributes({ arrowBorder: val })} />

                <BoxControl className='mt10' label={__("Border Radius", 'b-slider')} values={arrowRadius} onChange={val => setAttributes({ arrowRadius: val })} resetValues={{ top: '0px', left: '0px', right: '0px', bottom: '0px' }} />

                {/* Split = one arrow per edge (the original layout); Group = both together at one spot.
                    Only the Default layout draws these buttons — Carousel/Thumbnails have their own. */}
                {'carousel' !== layoutType && 'thumbnails' !== layoutType && <>
                    <UnitControl className='mt10' label={__('Edge Spacing', 'b-slider')} labelPosition='left' value={arrowOffset} onChange={val => setAttributes({ arrowOffset: val })} units={[pxUnit(200), perUnit(20)]} isResetValueOnUnitChange={true} beforeIcon='align-center' />

                    <SelectControl className='mt10' label={__('Position', 'b-slider')} labelPosition='left' value={arrowPlacement}
                        options={[
                            { label: __('Split (opposite edges)', 'b-slider'), value: 'split' },
                            { label: __('Grouped together', 'b-slider'), value: 'group' },
                        ]}
                        onChange={val => setAttributes({ arrowPlacement: val })} />

                    {'group' === arrowPlacement && <>
                        <PanelRow className='mt10'>
                            <span>{__('Group Position', 'b-slider')}</span>
                            <AlignmentMatrixControl value={arrowGroupPosition} onChange={val => setAttributes({ arrowGroupPosition: val })} />
                        </PanelRow>

                        <UnitControl className='mt10' label={__('Gap Between Arrows', 'b-slider')} labelPosition='left' value={arrowGap} onChange={val => setAttributes({ arrowGap: val })} units={[pxUnit(100)]} isResetValueOnUnitChange={true} />

                        <SelectControl className='mt10' label={__('Arrow Direction', 'b-slider')} labelPosition='left' value={'column' === arrowGroupDirection ? 'column' : 'row'}
                            options={[
                                { label: __('Side by side', 'b-slider'), value: 'row' },
                                { label: __('Stacked', 'b-slider'), value: 'column' },
                            ]}
                            onChange={val => setAttributes({ arrowGroupDirection: val })} />

                        {/* Edge Spacing stays the left/right inset; empty here = the same for top/bottom. */}
                        <UnitControl className='mt10' label={__('Top/Bottom Spacing', 'b-slider')} labelPosition='left' value={arrowOffsetY} placeholder={arrowOffset} onChange={val => setAttributes({ arrowOffsetY: val })} units={[pxUnit(200), perUnit(20)]} isResetValueOnUnitChange={true} />
                    </>}

                    {/* Hides the built-in arrows on that device; swiping still changes slides. */}
                    <ToggleControl className='mt10' label={__('Hide on Tablet', 'b-slider')} checked={Boolean(arrowHideOn?.tablet)} onChange={val => setAttributes({ arrowHideOn: { ...arrowHideOn, tablet: val } })} />
                    <ToggleControl className='mt10' label={__('Hide on Mobile', 'b-slider')} checked={Boolean(arrowHideOn?.mobile)} onChange={val => setAttributes({ arrowHideOn: { ...arrowHideOn, mobile: val } })} />
                </>}

                <SelectControl className='mt20' label={__('Entrance', 'b-slider')} labelPosition='left' value={arrowAnim} options={arrowAnimOpt} onChange={val => setAttributes({ arrowAnim: val })} />

                {arrowAnim && <SelectControl className='mt10' label={<>{__('Play', 'b-slider')} <HelpTip label={__('About arrow entrance', 'b-slider')}>
                    {'hover' === arrowAnimOn
                        ? __('The arrows stay hidden until the mouse is over the slider. On touch screens they are always shown.', 'b-slider')
                        : __('The arrows come in once, the first time the slider scrolls into view.', 'b-slider')}
                </HelpTip></>} labelPosition='left' value={arrowAnimOn} options={arrowAnimOnOpt} onChange={val => setAttributes({ arrowAnimOn: val })} />}

            </PanelBody>}
        </>}

        {(layoutType !== "grid" && layoutType !== "thumbnails" && indicator?.visibility) && <>
            <PanelBody className='bPlPanelBody' title={__('Indicators', 'b-slider')} initialOpen={false}>


                {(layoutType === 'default' || layoutType === 'carousel') && <SelectControl className='mt20' label={__('Style', 'b-slider')} labelPosition='left' value={indicator.style}
                    onChange={(val) => {
                        setAttributes({
                            indicator: {
                                ...indicator,
                                style: val,
                                width: 'dot' === val ? '10px' : '30px',
                                height: 'dot' === val ? '10px' : '3px',
                                radius: 'dot' === val ? '50%' : '0px'
                            }
                        });
                    }} options={styles}
                    __nextHasNoMarginBottom
                />}

                <ColorControl label={__('Color', 'b-slider')} value={indicator.color} defaultColor="#000" onChange={(val) => updateObject('indicator', 'color', val)} />

                <ColorControl label={__('Active Color', 'b-slider')} value={indicator.activeColor} defaultColor="#000" onChange={(val) => updateObject('indicator', 'activeColor', val)} />


                <UnitControl label={__('Width', 'b-slider')} labelPosition='left' value={indicator?.width} onChange={(val) => updateObject('indicator', 'width', val)} units={[pxUnit(10), emUnit(1)]} isResetValueOnUnitChange={true} />

                <UnitControl className='mt20' label={__('Height', 'b-slider')} labelPosition='left' value={indicator?.height} onChange={(val) => updateObject('indicator', 'height', val)} units={[pxUnit(10), emUnit(1)]} isResetValueOnUnitChange={true} />

                <UnitControl className='mt20' label={__('Radius:', 'b-slider')} labelPosition='left' value={indicator.radius}
                    onChange={val => updateObject('indicator', 'radius', val)} units={[pxUnit(10), perUnit(100)]} isResetValueOnUnitChange={true} />

                <BorderControl className='mt20' label={__('Active Border', 'b-slider')} value={indicator?.activeBorder} onChange={(val) => updateObject('indicator', 'activeBorder', val)} />
            </PanelBody>
        </>}
    </>
}
export default DefaultStyle;