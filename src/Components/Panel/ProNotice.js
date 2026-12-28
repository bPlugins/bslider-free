/**
 * The one upsell notice a panel is allowed to show.
 *
 * Takes feature names rather than a finished sentence, so a panel that pulls in a shared control
 * group can hand over both its own list and the group's and still print a single notice — which is
 * what the carousel `Controls` and `Thumbnails` panels used to get wrong, showing two.
 *
 * @props features (required): (Array) names from `PRO_FEATURES`; nested arrays are flattened
 * @props className (optional): 'bPlMT10' (String)
 */

import { proFeatureSentence } from '../../utils/pro-features';
import './ProNotice.scss';

const ProNotice = ({ features = [], className }) => {
	const message = proFeatureSentence(features);

	if (!message) {
		return null;
	}

	// The plugin's own plain notice: no icon, so no lock or crown is drawn or shipped.
	return <div className={['b-slider-pro-notice', className].filter(Boolean).join(' ')}><span>{message}</span></div>;
};

export default ProNotice;
