import { __ } from '@wordpress/i18n';
import { PanelBody } from './AccordionPanel';
import PremiumBadge from '../../../../bpl-tools/ProControls/PremiumPanel/PremiumBadge';
import PremiumPanel from '../../../../bpl-tools/ProControls/PremiumPanel';
import { adminUrl } from '../../utils/functions';

/**
 * The one place in the inspector that names what bSlider Pro adds. Pro is a separate plugin, and
 * nothing it lists here is in this plugin.
 */
const ProFeaturesPanel = () => <PanelBody className='bPlPanelBody' title={<>{__('bSlider Pro', 'b-slider')}<PremiumBadge /></>} initialOpen={false}>
	<PremiumPanel
		title={__('bSlider Pro', 'b-slider')}
		description={__('Social feeds, more layouts and carousels, exit and word by word animations, Style with AI, post fields in block-built slides and button styling are available in bSlider Pro, a separate plugin.', 'b-slider')}
		pricingUrl={adminUrl()}
		demoUrl='https://bplugins.com/products/b-slider/#demos'
	/>
</PanelBody>;

export default ProFeaturesPanel;
