import { __ } from '@wordpress/i18n';

// A CSS spinner rather than the one from @wordpress/components, which would load that whole package on the front end.
const Loading = () => <h3 className='bsbLoading'><span className='b-slider-spinner' aria-hidden='true' /> {__('Loading...', 'b-slider')}</h3>;
export default Loading;
