import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import { ToggleControl } from '@wordpress/components';
import { useDispatch, useSelect } from '@wordpress/data';
import { PanelBody } from '../../../Panel/AccordionPanel';
import { syncGoogleFonts } from '../../../../utils/fontLink';

/**
 * The site-wide "Load Google Fonts" setting (option `b_slider_google_fonts`, off by default).
 *
 * Off, a font picked from the Google Fonts list keeps its name in the CSS and the browser uses it
 * only if it already has it. On, it is loaded from fonts.googleapis.com, which sends each
 * visitor's IP address to Google. Only someone who can manage options can change it.
 */
const GoogleFontsPanel = () => {
	const canManage = useSelect(select => select('core').canUser('update', 'settings'), []);
	const { saveEntityRecord } = useDispatch('core');
	const [on, setOn] = useState(() => true === window.bSliderGoogleFonts);
	const [busy, setBusy] = useState(false);

	const toggle = val => {
		setBusy(true);
		setOn(val);
		window.bSliderGoogleFonts = val;
		syncGoogleFonts();

		// Without throwOnError a refused save is swallowed and the panel keeps showing the wrong state.
		saveEntityRecord('root', 'site', { b_slider_google_fonts: val }, { throwOnError: true })
			.catch(() => {
				setOn(!val);
				window.bSliderGoogleFonts = !val;
				syncGoogleFonts();
			})
			.finally(() => setBusy(false));
	};

	return <PanelBody className='bPlPanelBody' title={__('Google Fonts', 'b-slider')} initialOpen={false}>
		<ToggleControl
			className='bPlMT10'
			label={__('Load Google Fonts', 'b-slider')}
			checked={on}
			disabled={!canManage || busy}
			onChange={toggle}
		/>

		<small className='bsb_field_hint'>
			{__('Fonts picked from the Google Fonts list are loaded from fonts.googleapis.com, which sends each visitor’s IP address to Google. While this is off, those fonts are not loaded and the theme’s font is used. It applies to every slider on the site.', 'b-slider')}
		</small>

		{!canManage && <small className='bsb_field_hint'>{__('Only an administrator can change this.', 'b-slider')}</small>}
	</PanelBody>;
};

export default GoogleFontsPanel;
