import { __ } from '@wordpress/i18n';

import { gutenbergTabIcon, shortcodeTabIcon } from '../utils/icons';

const QuickCreate = ({ adminUrl }) => <div className='bsbQuickCreate bPlDashboardCard'>
    <div className='bsbQuickCreateText'>
        <h3>{__('Create a new slider', 'b-slider')}</h3>
        <p>{__('Add it to a page with the block, or make a shortcode for Elementor, Divi and widgets.', 'b-slider')}</p>
    </div>

    <div className='bsbQuickCreateButtons'>
        <a className='bsbQuickCreateBtn isPrimary' href={`${adminUrl}post-new.php?post_type=page&bsb-new-slider=1`}>
            {gutenbergTabIcon}
            {__('Create with Block', 'b-slider')}
        </a>

        <a className='bsbQuickCreateBtn' href={`${adminUrl}post-new.php?post_type=bsb`}>
            {shortcodeTabIcon}
            {__('Create Shortcode', 'b-slider')}
        </a>
    </div>
</div>;
export default QuickCreate;
