import { __ } from '@wordpress/i18n';
import { useState } from '@wordpress/element';
import apiFetch from '@wordpress/api-fetch';
import { Button, Icon, Notice } from '@wordpress/components';
import { download, image, link, search, shield } from '@wordpress/icons';

// Connect (true) or disconnect (false) the tab for the whole site. Administrators only, checked again on the server.
export const setStockConsent = allow => apiFetch({ path: '/b-slider/v1/stock/consent', method: 'POST', data: { allow } });

// Shown in place of the Stock Images tab until an administrator connects it: nothing is searched before that.
const StockConnect = ({ canConnect, onConnected }) => {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');

	const connect = async () => {
		setBusy(true);
		setError('');

		try {
			const res = await setStockConsent(true);
			if (res?.connected) {
				onConnected();
				return;
			}
			setError(__('Stock Images could not be connected. Please try again.', 'b-slider'));
		} catch (e) {
			setError(e?.message || __('Stock Images could not be connected. Please try again.', 'b-slider'));
		}

		setBusy(false);
	};

	const shared = [
		{
			icon: search,
			title: __('Your search words', 'b-slider'),
			desc: __('Sent to Openverse from your browser, and to Pixabay and Unsplash through the bPlugins stock service.', 'b-slider'),
		},
		{
			icon: download,
			title: __('The photo you pick', 'b-slider'),
			desc: __('It is downloaded into your Media Library. Unsplash is told the photo was downloaded.', 'b-slider'),
		},
		{
			icon: image,
			title: __('Thumbnails, loaded in your browser', 'b-slider'),
			desc: __('The photo sites see your IP address, as any website does.', 'b-slider'),
		},
	];

	return <div className='bsbStockConnect'>
		<div className='bsbStockConnectCard'>
			<span className='bsbStockConnectLogo'><Icon icon={image} size={28} /></span>

			<h2>{__('Connect to Stock Images', 'b-slider')}</h2>
			<p className='bsbStockConnectIntro'>{__('Free photos are searched on Openverse, Pixabay and Unsplash. Nothing is sent to them until you connect.', 'b-slider')}</p>

			<div className='bsbStockConnectList'>
				<p className='bsbStockConnectHeading'>{__('Shared while you browse', 'b-slider')}</p>

				<ul>
					{shared.map(item => <li key={item.title}>
						<span className='bsbStockConnectIcon'><Icon icon={item.icon} size={18} /></span>
						<span>
							<strong>{item.title}</strong>
							<span className='bsbStockConnectDesc'>{item.desc}</span>
						</span>
					</li>)}
				</ul>
			</div>

			<p className='bsbStockConnectNever'>
				<Icon icon={shield} size={18} />
				<span><strong>{__('Never shared:', 'b-slider')}</strong> {__('your site address, your content, or anything about your visitors.', 'b-slider')}</span>
			</p>

			{error && <Notice status='error' isDismissible={false} className='bsbStockConnectError'>{error}</Notice>}

			{canConnect ? <>
				<Button variant='primary' icon={link} onClick={connect} isBusy={busy} disabled={busy} className='bsbStockConnectButton'>
					{__('Connect', 'b-slider')}
				</Button>
				<p className='bsbStockConnectNote'>{__('You can disconnect at any time from the bottom of the Stock Images tab.', 'b-slider')}</p>
			</> : <p className='bsbStockConnectNote'>{__('An administrator has to connect Stock Images before it can be used.', 'b-slider')}</p>}
		</div>
	</div>;
};

export default StockConnect;
