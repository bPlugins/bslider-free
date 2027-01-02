import { __ } from '@wordpress/i18n';
import { __experimentalNumberControl as NumberControl, ToggleControl } from "@wordpress/components";
import { SlideSpeed } from '../SpeedControl';

/**
 * Loop and autoplay, shared by the carousel and thumbnails panels.
 *
 * It carries no upsell notice of its own. Which of these controls Premium adds depends on the panel
 * it is dropped into — the carousel panel draws Direction and Show Arrow/Navigation for free, the
 * thumbnails panel does not — so each parent names its own list and prints the single notice.
 * Keeping one here is what put two notices in both panels, the carousel one contradicting the
 * controls sitting right above it.
 */
const Controls = ({ attributes, setAttributes, updateObject }) => {

    const { carousel } = attributes;
    const { loop, isAutoPlay, autoPlayDelay, mousewheel } = carousel;

    return <>
        <ToggleControl className='' label={__("Loop", 'b-slider')} checked={loop} onChange={val => updateObject("carousel", "loop", val)} />

        <ToggleControl className='bPlMT10' label={__("Auto Play", 'b-slider')} checked={isAutoPlay} onChange={val => updateObject("carousel", "isAutoPlay", val)} />

        {isAutoPlay && <NumberControl className='bPlMT10' label={__("Duration", 'b-slider')} isShiftStepEnabled={true} shiftStep={10} value={autoPlayDelay} min={100} onChange={val => updateObject("carousel", "autoPlayDelay", parseInt(val, 10) || 2000)} />}

        {setAttributes && <SlideSpeed attributes={attributes} setAttributes={setAttributes} initial={300} className='bPlMT10' />}

        <ToggleControl className='bPlMT10' label={__("Mouse Wheel", 'b-slider')} checked={Boolean(mousewheel)} onChange={val => updateObject("carousel", "mousewheel", val)} />
    </>
}
export default Controls;
