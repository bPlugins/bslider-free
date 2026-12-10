import { getTypoCSS } from '../../../bpl-tools/utils/getCSS';
import { setGoogleFonts } from '../../../bpl-tools/utils/googleFonts';

/**
 * Whether Google Fonts may be loaded: the site's "Load Google Fonts" setting, off by default.
 * render.php passes it in the slider's data on the front end; the editor gets it from GoogleFonts.php.
 */
export const googleFontsOn = (attributes) => {
	if ('boolean' === typeof attributes?._googleFonts) {
		return attributes._googleFonts;
	}

	return 'undefined' !== typeof window && true === window.bSliderGoogleFonts;
};

/**
 * Points bpl-tools' Google Fonts switch (off until set) at the site's setting, so getTypoCSS() builds
 * the @import and <Typography /> shows its "Load Google Font" toggle only while it is on. Each bundle
 * (slider editor, slide editor, front end) has its own copy of the switch, so each one calls this.
 */
export const syncGoogleFonts = (attributes) => setGoogleFonts({ enabled: googleFontsOn(attributes), settingsUrl: '' });

/** getTypoCSS's Google font @import for the weight actually drawn; a stale fontVariant (e.g. after AI style) loaded only 400. */
export const fontLinkCSS = (typo, attributes) => {
	syncGoogleFonts(attributes);

	if (!googleFontsOn(attributes)) {
		return '';
	}

	const weight = /^\d{3}$/.test(String(typo?.fontWeight ?? '')) ? String(typo.fontWeight) : '';
	const italic = String(typo?.fontVariant ?? '').endsWith('i');
	const variant = weight ? (italic ? `${weight}i` : ('400' === weight ? 400 : weight)) : typo?.fontVariant;

	return getTypoCSS('', typo ? { ...typo, fontVariant: variant } : typo)?.googleFontLink || '';
};
