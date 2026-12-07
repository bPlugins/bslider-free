import { __ } from '@wordpress/i18n';
import { googleFontsOn } from '../../utils/fontLink';

// Shown under a Typography control when a Google font is picked but the site's "Load Google Fonts" setting is off.
const GoogleFontHint = ({ typo }) => {
	if (!typo?.fontFamily || 'Default' === typo.fontFamily || googleFontsOn()) {
		return null;
	}

	return <small className='bsb_field_hint'>
		{__('Google Fonts are not loaded on this site. Turn on Load Google Fonts in the slider’s Style tab, or this text uses the theme’s font.', 'b-slider')}
	</small>;
};

export default GoogleFontHint;
