import { __ } from '@wordpress/i18n';
import { RangeControl } from '@wordpress/components';
import HelpTip from '../../../Panel/HelpTip';

/** Slide change time in ms; empty keeps the layout's own speed. */
export const SlideSpeed = ({ attributes, setAttributes, initial = 600, className = 'bPlMT20' }) => <RangeControl
    className={className}
    label={<>{__('Transition Speed (ms)', 'b-slider')} <HelpTip label={__('About transition speed', 'b-slider')}>
        {__('How long one slide change takes. Reset goes back to the built-in speed.', 'b-slider')}
    </HelpTip></>}
    value={attributes.slideSpeed}
    onChange={val => setAttributes({ slideSpeed: val })}
    min={100}
    max={3000}
    step={50}
    initialPosition={initial}
    allowReset
    resetFallbackValue={undefined}
/>;
