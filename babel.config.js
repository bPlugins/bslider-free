// bpl-tools strings get bSlider's text domain, and every JS string goes to languages/b-slider-js.pot while it builds (see ../bpl-tools/i18n/readme.md).
module.exports = {
	presets: ['@wordpress/babel-preset-default'],
	plugins: [
		['../bpl-tools/i18n/babel-plugin-text-domain', { domain: 'b-slider' }],
		['@wordpress/babel-plugin-makepot', { output: 'languages/b-slider-js.pot' }]
	]
};
