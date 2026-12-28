const defaultConfig = require('@wordpress/scripts/config/webpack.config');
const DependencyExtractionWebpackPlugin = require('@wordpress/dependency-extraction-webpack-plugin');
const ESLintPlugin = require('eslint-webpack-plugin');
const { BannerPlugin } = require('webpack');
const swiperVersion = require('swiper/package.json').version;
const bootstrapVersion = require('bootstrap/package.json').version;

// WordPress 6.6+ ships the JSX runtime as `react-jsx-runtime`; this wp-scripts version would bundle a copy.
const isJsxRuntime = request => 'react/jsx-runtime' === request || 'react/jsx-dev-runtime' === request;

const plugins = defaultConfig.plugins.filter(p => {
	if (Object.values(p).length === 2 && Object.values(p)?.[1]['filename'] && Object.values(p)?.[1]['filename'] === '[name]-rtl.css') {
		return false;
	}
	return 'DependencyExtractionWebpackPlugin' !== p?.constructor?.name;
});

plugins.push(new DependencyExtractionWebpackPlugin({
	requestToExternal: request => (isJsxRuntime(request) ? 'ReactJSXRuntime' : undefined),
	requestToHandle: request => (isJsxRuntime(request) ? 'react-jsx-runtime' : undefined),
}));

/**
 * Takes the Google Fonts `@import` out of the built CSS.
 *
 * The shared dashboard styles (bpl-tools, read-only here) import Lato and Roboto from
 * fonts.googleapis.com. The dashboard then uses the system font stack, and no admin page asks
 * Google for anything.
 */
class StripGoogleFontsImport {
	apply(compiler) {
		const { Compilation, sources } = compiler.webpack;

		compiler.hooks.thisCompilation.tap('StripGoogleFontsImport', compilation => {
			compilation.hooks.processAssets.tap({ name: 'StripGoogleFontsImport', stage: Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_SIZE + 1 }, assets => {
				Object.keys(assets).filter(name => name.endsWith('.css')).forEach(name => {
					const css = assets[name].source().toString();
					const stripped = css.replace(/@import\s+url\(\s*["']?https?:\/\/fonts\.googleapis\.com[^)]*\)\s*;?/g, '');

					if (stripped !== css) {
						compilation.updateAsset(name, new sources.RawSource(stripped));
					}
				});
			});
		});
	}
}

/**
 * Puts the ABSPATH guard at the top of every generated `*.asset.php`.
 *
 * WordPress.org asks that no PHP file in a plugin can be opened directly by URL. wp-scripts writes these
 * files fresh on each build, so the guard is added here rather than by hand.
 */
class AssetPhpAbspathGuard {
	apply(compiler) {
		const { Compilation, sources } = compiler.webpack;
		const guard = "<?php if ( ! defined( 'ABSPATH' ) ) { exit; } ";

		compiler.hooks.thisCompilation.tap('AssetPhpAbspathGuard', compilation => {
			compilation.hooks.processAssets.tap({ name: 'AssetPhpAbspathGuard', stage: Compilation.PROCESS_ASSETS_STAGE_REPORT }, assets => {
				Object.keys(assets).filter(name => name.endsWith('.asset.php')).forEach(name => {
					const php = assets[name].source().toString();

					if (php.startsWith('<?php ') && !php.includes("defined( 'ABSPATH' )")) {
						compilation.updateAsset(name, new sources.RawSource(guard + php.slice('<?php '.length)));
					}
				});
			});
		});
	}
}

/**
 * Keeps the Swiper and Peekbox stylesheets inside the slider.
 *
 * Both libraries ship global CSS: Swiper sets `:root` variables and bare `.swiper*` rules, and the
 * Peekbox root rule `.peekbox` turns any element with that class into a fixed full-screen layer.
 * Swiper rules get a `:where(.wp-block-bsb-slider)` ancestor, `.peekbox` and its modifiers match only
 * the lightbox `<dialog>`, its other parts (`.peekbox-item` …) only inside that dialog, and the
 * keyframes get a `bsb-` prefix. Plyr's and Bootstrap's static copies in assets/css are scoped the
 * same way (see their headers). `:where()` adds no specificity, so the
 * cascade inside the slider stays the same.
 */
const sliderScope = ':where(.wp-block-bsb-slider)';
const libraryCssScope = () => ({
	postcssPlugin: 'bsb-library-css-scope',
	Once(root, { result }) {
		const file = (result.opts.from || '').replace(/\\/g, '/');
		const isSwiper = file.includes('/node_modules/swiper/');
		const isPeekbox = file.includes('/node_modules/peekbox/');

		if (!isSwiper && !isPeekbox) {
			return;
		}

		const keyframes = new Map();
		root.walkAtRules(/keyframes$/i, atRule => {
			const name = atRule.params.trim();
			keyframes.set(name, `bsb-${name}`);
			atRule.params = `bsb-${name}`;
		});
		root.walkDecls(/^(-webkit-)?animation(-name)?$/i, decl => {
			decl.value = decl.value.replace(/[\w-]+/g, word => keyframes.get(word) || word);
		});
		root.walkRules(rule => {
			if ('atrule' === rule.parent?.type && /keyframes$/i.test(rule.parent.name)) {
				return;
			}
			// A nested rule (`&::-webkit-scrollbar`, `> .swiper-wrapper`) is already inside its scoped parent.
			for (let parent = rule.parent; parent; parent = parent.parent) {
				if ('rule' === parent.type) {
					return;
				}
			}
			rule.selectors = rule.selectors.map(selector => {
				if (isPeekbox) {
					// The root and its modifiers (`.peekbox--fade`) sit on the <dialog>; every other part is inside it.
					const scoped = selector.replace(/\.peekbox(?=--|(?![\w-]))/g, ':where(dialog).peekbox');
					return scoped.trimStart().startsWith(':where(dialog).peekbox') ? scoped : `:where(dialog.peekbox) ${scoped.trimStart()}`;
				}
				return ':root' === selector.trim() ? sliderScope : `${sliderScope} ${selector}`;
			});
		});
	}
});
libraryCssScope.postcss = true;

// Adds the scope step in front of the wp-scripts PostCSS plugins (the loader list is shared by the CSS and Sass rules).
defaultConfig.module.rules.forEach(rule => {
	(Array.isArray(rule.use) ? rule.use : []).forEach(use => {
		const plugins = use?.options?.postcssOptions?.plugins;

		if (String(use?.loader).includes('postcss-loader') && Array.isArray(plugins) && !plugins.includes(libraryCssScope)) {
			plugins.unshift(libraryCssScope);
		}
	});
});

module.exports = {
	...defaultConfig,
	entry: {
		...defaultConfig.entry(),
		'admin-dashboard': './src/admin/dashboard.js',
		'template-library': './src/template-library/index.js',
		'bootstrap-carousel': './src/bootstrap-carousel.js',
	},
	module: {
		...defaultConfig.module,
		rules: [
			...defaultConfig.module.rules,
			{
				test: /ace-builds.*snippets[\\/]html\.js$/,
				loader: 'string-replace-loader',
				options: {
					multiple: [
						{ search: 'https://cdnjs.cloudflare.com/ajax/libs/html5shiv/3.7.3/html5shiv.min.js', replace: '' },
						{ search: 'https://cdnjs.cloudflare.com/ajax/libs/html5shiv/3.7.3/html5shiv-printshiv.min.js', replace: '' }
					]
				}
			}
		]
	},
	plugins: [
		...plugins,
		new ESLintPlugin(),
		new StripGoogleFontsImport(),
		new AssetPhpAbspathGuard(),
		// Swiper's own licence comment does not survive the build, so it is added to the two bundles that include Swiper.
		new BannerPlugin({ banner: `Swiper ${swiperVersion} | MIT License | Copyright 2014-2026 Vladimir Kharlampidi | https://swiperjs.com`, test: /^(index|view)\.js$/ }),
		new BannerPlugin({ banner: `Bootstrap ${bootstrapVersion} (Carousel only) | MIT License | Copyright 2011-2026 The Bootstrap Authors | https://getbootstrap.com`, test: /^bootstrap-carousel\.js$/ })
	],
	optimization: {}
};