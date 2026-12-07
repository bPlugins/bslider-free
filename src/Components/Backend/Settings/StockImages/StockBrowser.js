import { __, sprintf } from '@wordpress/i18n';
import { useEffect, useState } from '@wordpress/element';
import apiFetch from '@wordpress/api-fetch';
import { Button, ExternalLink, Notice, SearchControl, Spinner } from '@wordpress/components';
import useStockSearch, { fetchOpenversePhoto } from '../../../../hooks/useStockSearch';
import StockConnect, { setStockConsent } from './StockConnect';
import './style.scss';

const UNSPLASH = 'https://unsplash.com/?utm_source=bslider&utm_medium=referral';
const PIXABAY = 'https://pixabay.com/';

const LICENSES = {
	openverse: { url: 'https://creativecommons.org/publicdomain/zero/1.0/', label: 'CC0 / Public Domain' },
	unsplash: { url: 'https://unsplash.com/license', label: 'Unsplash License' },
	pixabay: { url: 'https://pixabay.com/service/license-summary/', label: 'Pixabay Content License' },
};

const SOURCES = [
	{ value: 'openverse', label: 'Openverse' },
	{ value: 'unsplash', label: 'Unsplash' },
	{ value: 'pixabay', label: 'Pixabay' },
];

const importPhoto = async (id, source) => {
	const request = photo => apiFetch({ path: '/bsb/v1/stock/import', method: 'POST', data: { id, source, ...(photo ? { photo } : {}) } });

	try {
		return await request();
	} catch (e) {
		if ('openverse' !== source || 'bsb_stock_unreachable' !== e?.code) {
			throw e;
		}
		const photo = await fetchOpenversePhoto(id).catch(() => null);
		if (!photo) {
			throw e;
		}
		return request(photo);
	}
};

const StockSearch = ({ onImported, multiple = false, canConnect, onDisconnected }) => {
	const [query, setQuery] = useState('');
	const [from, setFrom] = useState('openverse');
	const [importing, setImporting] = useState('');
	const [importError, setImportError] = useState('');
	const [added, setAdded] = useState([]);
	const [disconnecting, setDisconnecting] = useState(false);
	const { items, loading, error, term, search, loadMore, hasMore } = useStockSearch();


	useEffect(() => {
		setImportError('');
		const timer = setTimeout(() => search(query, from), 500);
		return () => clearTimeout(timer);
	}, [query, from]);

	const pick = async item => {
		if (importing) {
			return;
		}

		setImporting(item.id);
		setImportError('');

		try {
			const media = await importPhoto(item.id, from);
			await onImported(media);
			setAdded(prev => [...prev, `${from}:${item.id}`]);
		} catch (e) {
			setImportError(e?.message || __('The image could not be added. Your site’s server did not respond, please try again.', 'b-slider'));
		}

		setImporting('');
	};

	const disconnect = async () => {
		setDisconnecting(true);
		setImportError('');

		try {
			await setStockConsent(false);
			onDisconnected();
		} catch (e) {
			setImportError(e?.message || __('Stock Images could not be disconnected. Please try again.', 'b-slider'));
			setDisconnecting(false);
		}
	};

	// translators: %s: search term.
	const noResults = sprintf(__('No photos found for “%s”. Try another word.', 'b-slider'), term);

	return <div className='bsbStockBrowser'>
		<div className='bsbStockTop'>
			<div className='bsbStockBar'>
				<div className='bsbStockSources' role='group' aria-label={__('Photo source', 'b-slider')}>
					{SOURCES.map(source => <Button
						key={source.value}
						size='compact'
						variant={from === source.value ? 'primary' : 'secondary'}
						aria-pressed={from === source.value}
						onClick={() => setFrom(source.value)}
						disabled={!!importing}
					>
						{source.label}
					</Button>)}
				</div>

				<p className='bsbStockFilters'>{__('Orientation and colour filters are available in bSlider Pro, a separate plugin.', 'b-slider')}</p>
			</div>

			<SearchControl
				__nextHasNoMarginBottom
				value={query}
				onChange={setQuery}
				placeholder={__('Search free photos, e.g. mountain, coffee, office', 'b-slider')}
			/>
		</div>

		{error && <Notice status='error' isDismissible={false} className='bsbStockNotice'>{error}</Notice>}
		{importError && <Notice status='error' isDismissible={false} className='bsbStockNotice'>{importError}</Notice>}

		{!term && !loading && <p className='bsbStockEmpty'>{__('Type a word to find free photos you can use anywhere.', 'b-slider')}</p>}

		{term && !loading && !error && !items.length && <p className='bsbStockEmpty'>{noResults}</p>}

		{!!items.length && <div className='bsbStockGrid'>
			{items.map(item => {
				const isImporting = importing === item.id;
				const isAdded = added.includes(`${from}:${item.id}`);
				// translators: %1$s: photo title, %2$s: photographer name.
				const label = item.creator ? sprintf(__('%1$s by %2$s', 'b-slider'), item.title || __('Photo', 'b-slider'), item.creator) : (item.title || __('Photo', 'b-slider'));
				// translators: %s: photo title and photographer.
				const useLabel = sprintf(__('Use %s', 'b-slider'), label);

				return <div key={item.id} className='bsbStockCell'>
					<button
						type='button'
						className={`bsbStockItem${isImporting ? ' isImporting' : ''}${isAdded ? ' isAdded' : ''}`}
						onClick={() => pick(item)}
						disabled={!!importing || (multiple && isAdded)}
						title={label}
						aria-label={useLabel}
					>
						<img src={item.thumbnail} alt='' loading='lazy' />
						{isImporting && <span className='bsbStockBusy'><Spinner /> {__('Adding…', 'b-slider')}</span>}
						{multiple && isAdded && <span className='bsbStockBusy'>✓ {__('Added', 'b-slider')}</span>}
					</button>

					{item.creator && <span className='bsbStockBy'>
						{item.creatorUrl ? <a href={item.creatorUrl} target='_blank' rel='noopener noreferrer'>{item.creator}</a> : item.creator}
					</span>}
				</div>;
			})}
		</div>}

		{loading && <div className='bsbStockLoading'><Spinner /></div>}

		{hasMore && !loading && !!items.length && <div className='bsbStockMore'>
			<Button variant='secondary' onClick={loadMore} disabled={!!importing}>{__('Load more', 'b-slider')}</Button>
		</div>}

		<p className='bsbStockCredit'>
			{'unsplash' === from && <>{__('Photos from', 'b-slider')} <ExternalLink href={UNSPLASH}>Unsplash</ExternalLink>.</>}
			{'pixabay' === from && <>{__('Images from', 'b-slider')} <ExternalLink href={PIXABAY}>Pixabay</ExternalLink>.</>}
			{'openverse' === from && <>{__('Public domain photos (CC0 / PDM) from', 'b-slider')} <ExternalLink href='https://openverse.org/'>Openverse</ExternalLink>.</>}
			{' '}{multiple ? __('Click photos to add them to your Media Library and to this pick.', 'b-slider') : __('Clicking a photo adds it to your Media Library and selects it.', 'b-slider')}
		</p>

		<p className='bsbStockLicense'>
			{__('Free to use, also for commercial work. No credit needed.', 'b-slider')} <ExternalLink href={LICENSES[from].url}>{LICENSES[from].label}</ExternalLink>
		</p>

		{canConnect && <p className='bsbStockDisconnect'>
			<Button variant='link' isDestructive onClick={disconnect} disabled={disconnecting || !!importing}>
				{__('Disconnect Stock Images', 'b-slider')}
			</Button>
		</p>}
	</div>;
};

// The search only appears once an administrator has connected the tab; until then the Connect screen does.
const StockBrowser = props => {
	const settings = window.bsbStockImages || {};
	const canConnect = !!settings.canConnect;
	const [connected, setConnected] = useState(!!settings.connected);

	// Kept on the page's settings too, so the next media window opens in the same state.
	const change = value => {
		if (window.bsbStockImages) {
			window.bsbStockImages.connected = value;
		}
		setConnected(value);
	};

	return connected
		? <StockSearch {...props} canConnect={canConnect} onDisconnected={() => change(false)} />
		: <StockConnect canConnect={canConnect} onConnected={() => change(true)} />;
};

export default StockBrowser;
