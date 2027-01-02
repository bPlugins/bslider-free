import { __ } from '@wordpress/i18n';
import { __experimentalBoxControl as BoxControl } from "@wordpress/components";
import { BorderControl } from '../../../../utils/wpControls';
import { PanelBody } from '../../../Panel/AccordionPanel';
import ColorsControl from '../../../../../../bpl-tools/Components/ColorsControl/ColorsControl';
import Typography from '../../../../../../bpl-tools/Components/Typography/Typography';
import { emUnit, pxUnit } from '../../../../utils/options';
import GoogleFontHint from '../../../Panel/GoogleFontHint';
import { cssSafe } from '../../../../utils/functions';


const GridStyle = ({ attributes, multipleAttrChange }) => {
    const { grid } = attributes;
    const { loadMoreBtn, paginationType } = grid;
    const { typo, colors, hovColors, border, padding, radius } = loadMoreBtn;

    return (
        paginationType !== 'none' && <PanelBody className='bPlPanelBody' title={paginationType === 'pagination' ? __('Pagination Button', 'b-slider') : __('Load More Button', 'b-slider')} initialOpen={false}>
            <Typography className="bPlMT20" label={__('Typography:', 'b-slider')} value={typo} onChange={(val) => multipleAttrChange('grid', 'loadMoreBtn', 'typo', val)} defaults={{ fontSize: 14 }} />
            <GoogleFontHint typo={typo} />

            <ColorsControl className='' label={__('Colors', 'b-slider')} value={cssSafe(colors)} onChange={(val) => multipleAttrChange('grid', 'loadMoreBtn', 'colors', val)} defaults={{ color: '#fff', bg: '#ff3b5c' }} />

            <ColorsControl className='' label={__('Hover Colors', 'b-slider')} value={cssSafe(hovColors)} onChange={(val) => multipleAttrChange('grid', 'loadMoreBtn', 'hovColors', val)} defaults={{ color: '#000', bg: '#fff' }} />

            <BoxControl label={__('Padding', 'b-slider')} values={padding} onChange={(val) => multipleAttrChange('grid', 'loadMoreBtn', 'padding', val)} resetValues={{ top: '0px', left: '0px', right: '0px', bottom: '0px' }} />

            <BorderControl className='bPlMT10' label={__('Border', 'b-slider')} value={cssSafe(border)} onChange={(val) => multipleAttrChange('grid', 'loadMoreBtn', 'border', val)} />

            <BoxControl className='bPlMT20' label={__('Border Radius', 'b-slider')} values={radius} onChange={(val) => multipleAttrChange('grid', 'loadMoreBtn', 'radius', val)} resetValues={{ top: '0px', right: '0px', bottom: '0px', left: '0px' }} units={[pxUnit(3), emUnit(2)]} />
        </PanelBody>
    );
};
export default GridStyle;
