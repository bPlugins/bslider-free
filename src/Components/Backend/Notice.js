import { __ } from '@wordpress/i18n';
import { noticeIcon } from '../../utils/icons';

/** `children` is the message; the default is kept for the call sites that relied on it. */
const Notice = ({ children }) => {
    return <div className='bsbNotice'>
        <div className="icon">{noticeIcon}</div>
        <p>{children || __('Only works on the front end', 'b-slider')}</p>
    </div>
}
export default Notice;