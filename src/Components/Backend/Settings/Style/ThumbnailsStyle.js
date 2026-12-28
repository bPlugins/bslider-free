import { __ } from '@wordpress/i18n';
import { PanelBody } from '../../../Panel/AccordionPanel';
import { ColorControl } from '../../../../../../bpl-tools/Components/ColorControl/ColorControl';
import ProNotice from '../../../Panel/ProNotice';
import { PRO_FEATURES } from '../../../../utils/pro-features';

const ThumbnailsStyle = ({ attributes, multipleAttrChange }) => {
    const { thumbnails } = attributes;
    const { overly = {} } = thumbnails;

    return <>
        <PanelBody className='bPlPanelBody' title={__('Thumbnails', 'b-slider')} initialOpen={false}>
            <ColorControl className='bPlMB20' label={__('Overlay Color', 'b-slider')} value={overly?.color} defaultColor="" onChange={(val) => { multipleAttrChange('thumbnails', 'overly', 'color', val) }} />
            <small className="bsb_field_hint">{__('Tints every thumbnail. Leave it empty to show the images untouched.', 'b-slider')}</small>

            <ProNotice features={PRO_FEATURES.thumbnailsStyle} />
        </PanelBody>

    </>
}
export default ThumbnailsStyle;
