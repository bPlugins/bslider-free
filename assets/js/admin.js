/* All Sliders screen: clicking a slider's shortcode copies it and says so in the tooltip next to it. */
document.addEventListener('click', function (event) {
	var input = event.target.closest('.bSliderFrontShortcode input');

	if (!input) {
		return;
	}

	var tooltip = input.parentElement.querySelector('.b-slider-tooltip');
	var done = function () {
		if (!tooltip) {
			return;
		}

		tooltip.textContent = wp.i18n.__('Copied Successfully!', 'b-slider');
		setTimeout(function () {
			tooltip.textContent = wp.i18n.__('Copy To Clipboard', 'b-slider');
		}, 1500);
	};

	input.select();

	if (navigator.clipboard && window.isSecureContext) {
		navigator.clipboard.writeText(input.value).then(done);
		return;
	}

	// Sites served over plain http have no Clipboard API; the selected text is copied the old way.
	document.execCommand('copy');
	done();
});
