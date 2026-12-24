/*
 * The plugin's assets/ folder. b-slider.php prints it as window.bSliderAssetsUrl. A page cached before
 * 2.5.2 printed it under another name, so the folder is also worked out from the address this script
 * loaded from: …/build/view.js → …/assets/, whatever the plugins folder or the plugin's own folder is
 * called. Read while the script runs for the first time, the only moment document.currentScript points at it.
 */
const loadedFrom = 'undefined' !== typeof document && document.currentScript?.src || '';

const fromScript = () => {
	const path = loadedFrom.split(/[?#]/)[0];
	const at = path.lastIndexOf('/build/');

	return -1 === at ? '' : `${path.slice(0, at)}/assets/`;
};

export const assetsUrl = () => ('undefined' !== typeof window && window.bSliderAssetsUrl) || fromScript();
