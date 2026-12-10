import { __, _n, sprintf } from '@wordpress/i18n';
import { createInterpolateElement } from '@wordpress/element';
import { useState } from 'react';

import '../../../../bpl-tools/Admin/FeatureCompare/style.scss';

import { freeFeatures, proOnlyFeatures, moneyBackDays, lowestPrice, checkoutUrl, formatPrice, checkIcon, crossIcon, searchIcon } from '../utils/plans';

const Cell = ({ included }) => included
	? <span className='fcCell isCheck' aria-label={__('Included', 'b-slider')}>{checkIcon}</span>
	: <span className='fcCell isCross' aria-label={__('Not included', 'b-slider')}>{crossIcon}</span>;

// The Free vs Pro page, drawn from the data bundled with the plugin (no remote request).
const FeatureCompare = () => {
	const [search, setSearch] = useState('');

	const rows = [
		...freeFeatures.map(title => ({ title, free: true })),
		...proOnlyFeatures.map(title => ({ title, free: false }))
	];
	const q = search.trim().toLowerCase();
	const shown = q ? rows.filter(r => r.title.toLowerCase().includes(q)) : rows;

	const proCount = proOnlyFeatures.length;

	return <div className='bPlDashboardFeatureCompare'>
		<header className='fcHero'>
			<span className='fcEyebrow'>{__('Compare', 'b-slider')}</span>
			<h1>{__('Free vs Pro at a glance', 'b-slider')}</h1>
			<p>{createInterpolateElement(sprintf(
				/* translators: %d: Number of features that are only in Pro. */
				_n('See what Pro adds. <strong>%d</strong> feature is only in Pro.', 'See what Pro adds. <strong>%d</strong> features are only in Pro.', proCount, 'b-slider'),
				proCount
			), { strong: <strong /> })}</p>
		</header>

		<div className='fcPlans'>
			<div className='fcPlan fcPlanFree'>
				<div className='fcPlanHead'>
					<div className='fcPlanTag'>{__('Free', 'b-slider')}</div>
					<h3>{__('Free', 'b-slider')}</h3>
					<p>{__('Free forever — all the essentials to get started.', 'b-slider')}</p>
				</div>
				<div className='fcPlanPrice'>
					<span className='fcCurr'>$</span>
					<span className='fcAmt'>0</span>
					<span className='fcCyc'>{__('forever', 'b-slider')}</span>
				</div>
				<div className='fcPlanCtaHave' aria-disabled='true'>{checkIcon}{__('You Already Have It', 'b-slider')}</div>
			</div>

			<div className='fcPlan fcPlanPro'>
				<div className='fcPlanHead'>
					<div className='fcPlanTag'>{__('Pro', 'b-slider')}</div>
					<h3>{__('Pro', 'b-slider')}</h3>
					<p>{__('Everything in Free, plus advanced features and priority support.', 'b-slider')}</p>
				</div>
				<div className='fcPlanPrice'>
					<span className='fcCurr'>$</span>
					<span className='fcAmt'>{formatPrice(lowestPrice)}</span>
					<span className='fcCyc'>{__('one-time', 'b-slider')}</span>
				</div>
				<a href={checkoutUrl(1)} target='_blank' rel='noopener noreferrer' className='bPlButton variant-primary fcPlanCta'>{__('Get Pro →', 'b-slider')}</a>
			</div>
		</div>

		<div className='fcTableWrap'>
			<div className='fcTableHead'>
				<h2>{__('Feature breakdown', 'b-slider')}</h2>
				<div className='fcSearchBox'>
					{searchIcon}
					<input type='text' placeholder={__('Filter features…', 'b-slider')} value={search} onChange={e => setSearch(e.target.value)} />
				</div>
			</div>
			<div className='fcTableScroll'>
				<table className='fcTable'>
					<thead>
						<tr>
							<th>{__('Feature', 'b-slider')}</th>
							<th className='isFreeCol'>{__('Free', 'b-slider')}</th>
							<th className='isProCol'>{__('Pro', 'b-slider')}</th>
						</tr>
					</thead>
					<tbody>
						{shown.length
							? shown.map(({ title, free }) => <tr key={title} className={free ? '' : 'isProOnly'}>
								<td>
									<span>{title}</span>
									{!free && <span className='fcRowTag'>{__('Pro only', 'b-slider')}</span>}
								</td>
								<td className='isFreeCol'><Cell included={free} /></td>
								<td className='isProCol'><Cell included /></td>
							</tr>)
							: <tr><td colSpan='3' className='fcEmpty'>{__('No features match your search.', 'b-slider')}</td></tr>}
					</tbody>
				</table>
			</div>
		</div>

		<section className='fcCtaBanner'>
			<div>
				<h2>{__('Ready to go Pro?', 'b-slider')}</h2>
				<p>{sprintf(
					/* translators: %d: Number of days. */
					__('Pro adds every feature above, future updates and priority support, backed by a %d days money-back guarantee.', 'b-slider'),
					moneyBackDays
				)}</p>
			</div>
			<a href={checkoutUrl(1)} target='_blank' rel='noopener noreferrer' className='bPlButton variant-primary fcPlanCta'>{__('Get Pro now →', 'b-slider')}</a>
		</section>
	</div>;
};

export default FeatureCompare;
