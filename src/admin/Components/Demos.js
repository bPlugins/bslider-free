import { __, _n, sprintf } from '@wordpress/i18n';
import { createInterpolateElement } from '@wordpress/element';
import { useMemo, useState } from 'react';

import { searchIcon, externalIcon } from '../../../../bpl-tools/utils/icons';
import '../../../../bpl-tools/Admin/Demos/style.scss';

const CATEGORY_COLORS = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4', '#f43f5e', '#14b8a6'];

// The Demos page. Each demo opens on the demo site in a new tab; nothing is framed inside wp-admin.
const Demos = ({ name, demoInfo }) => {
	const { demos } = demoInfo;

	const [activeCategory, setActiveCategory] = useState('All');
	const [search, setSearch] = useState('');

	const categories = useMemo(() => [
		'All',
		...demos.filter(d => d.children?.length > 0 || (d.url && d.url !== '#')).map(d => d.title)
	], [demos]);

	const accents = useMemo(() => Object.fromEntries(
		categories.filter(cat => 'All' !== cat).map((cat, i) => [cat, CATEGORY_COLORS[i % CATEGORY_COLORS.length]])
	), [categories]);

	const cards = useMemo(() => demos.flatMap(demo => {
		const items = demo.children?.length ? demo.children : (demo.url && demo.url !== '#' ? [demo] : []);

		return items.map(item => ({
			...item,
			category: demo.title,
			categoryIcon: demo.icon,
			accent: accents[demo.title],
			searchText: `${item.title} ${demo.title}`.toLowerCase(),
		}));
	}), [demos, accents]);

	const filtered = useMemo(() => {
		const q = search.trim().toLowerCase();
		return cards.filter(card => ('All' === activeCategory || card.category === activeCategory) && (!q || card.searchText.includes(q)));
	}, [cards, activeCategory, search]);

	const count = filtered.length;
	const countText = 'All' !== activeCategory
		? sprintf(
			/* translators: 1: Number of demos, 2: Demo category name. */
			_n('<strong>%1$d</strong> demo in %2$s', '<strong>%1$d</strong> demos in %2$s', count, 'b-slider'),
			count,
			activeCategory
		)
		: sprintf(
			/* translators: %d: Number of demos. */
			_n('<strong>%d</strong> demo', '<strong>%d</strong> demos', count, 'b-slider'),
			count
		);

	return <div className='bPlDashboardDemos'>
		<header className='hero'>
			<span className='eyebrow'>{__('Live Demos', 'b-slider')}</span>
			<h1>{sprintf(
				/* translators: %s: Plugin name. */
				__('See the %s in action', 'b-slider'),
				name
			)}</h1>
			<p>{__('Browse ready-made demos. Each one opens on the demo site in a new tab.', 'b-slider')}</p>
		</header>

		<div className='toolbar'>
			<div className='search'>
				{searchIcon}
				<input type='text' value={search} placeholder={__('Search demos…', 'b-slider')} onChange={e => setSearch(e.target.value)} />
				{search && <button className='searchClear' onClick={() => setSearch('')} aria-label={__('Clear search', 'b-slider')}>×</button>}
			</div>

			<div className='chips' role='tablist'>
				{categories.map(cat => <button
					key={cat}
					type='button'
					role='tab'
					aria-selected={activeCategory === cat}
					className={`chip ${activeCategory === cat ? 'isActive' : ''}`}
					style={'All' !== cat ? { '--accent': accents[cat] } : undefined}
					onClick={() => setActiveCategory(cat)}
				>
					<span className='chipDot' />
					{'All' === cat ? __('All', 'b-slider') : cat}
				</button>)}
			</div>
		</div>

		<p className='count'>{createInterpolateElement(countText, { strong: <strong /> })}</p>

		{0 === count
			? <div className='empty'>
				{searchIcon}
				<h3>{__('No demos found', 'b-slider')}</h3>
				<p>{__('Try a different search or category.', 'b-slider')}</p>
			</div>
			: <div className='grid'>
				{filtered.map((card, i) => <a
					key={`${card.title}-${i}`}
					className='card'
					href={card.url}
					target='_blank'
					rel='noopener noreferrer'
					style={card.accent ? { '--accent': card.accent } : undefined}
				>
					{card.categoryIcon && <div className='cardIcon'>{card.categoryIcon}</div>}
					<span className='cardCat'>{card.category}</span>
					<h3 className='cardTitle'>{card.title}</h3>
					<span className='cardAction'>
						{__('Open demo', 'b-slider')}
						{externalIcon}
					</span>
				</a>)}
			</div>
		}
	</div>;
};

export default Demos;
