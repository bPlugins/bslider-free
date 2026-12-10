function bSliderHandleShortcode(id) {
	var input = document.querySelector('#bSliderFrontShortcode-' + id + ' input');
	var tooltip = document.querySelector('#bSliderFrontShortcode-' + id + ' .tooltip');
	input.select();
	input.setSelectionRange(0, 30);
	document.execCommand('copy');
	tooltip.innerHTML = wp.i18n.__('Copied Successfully!', 'b-slider');
	setTimeout(() => {
		tooltip.innerHTML = wp.i18n.__('Copy To Clipboard', 'b-slider');
	}, 1500);
}