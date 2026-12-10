/*
 * The plugin's assets/ folder. b-slider.php prints it as window.bSliderAssetsUrl. A page cached before
 * 2.5.2 printed it under another name, so the folder is also worked out from the address this script
 * loaded from: …/plugins/b-slider/build/view.js → …/plugins/b-slider/assets/. Read while the script
 * runs for the first time, the only moment document.currentScript points at it.
 */
const loadedFrom = 'undefined' !== typeof document && document.currentScript?.src || '';

const fromScript = () => {
	const match = loadedFrom.match(/^(.*\/plugins\/[^/]+\/)build\//);

	return match ? `${match[1]}assets/` : '';
};

export const assetsUrl = () => ('undefined' !== typeof window && window.bSliderAssetsUrl) || fromScript();
