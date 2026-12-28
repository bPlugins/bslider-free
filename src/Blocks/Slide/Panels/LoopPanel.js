import { __ } from '@wordpress/i18n';
import { SelectControl } from '@wordpress/components';
import ProNotice from '../../../Components/Panel/ProNotice';
import { PRO_FEATURES } from '../../../utils/pro-features';
import { loopEffectOpt, loopSpeedOpt, LOOP_EFFECTS } from '../../../utils/options';

/** The animation that never stops, such as a pulsing button. */
const LoopPanel = ({ layer, update }) => {
	const loop = layer.loop || {};

	// A saved effect this plugin does not play shows as None.
	const effect = LOOP_EFFECTS.includes(loop.effect) ? loop.effect : '';

	return <>
		<SelectControl
			label={__('Loop animation', 'b-slider')}
			value={effect}
			options={loopEffectOpt}
			onChange={val => update('loop', { effect: val })}
		/>

		{effect && <SelectControl
			label={__('Speed', 'b-slider')}
			value={String(loop.speed ?? 2)}
			options={loopSpeedOpt.map(o => ({ ...o, value: String(o.value) }))}
			onChange={val => update('loop', { speed: parseFloat(val) })}
		/>}

		<ProNotice className='bPlMT10' features={PRO_FEATURES.loopAnimation} />
	</>;
};

export default LoopPanel;
