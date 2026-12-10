import { __, sprintf } from '@wordpress/i18n';

import data from '../data.json';

// Prices and features come from ../data.json, which is bundled with the plugin: these pages send no request.
export const { moneyBackDays, pricing } = data;

export const freeFeatures = data.features.filter(f => f.free).map(f => f.title);
export const proOnlyFeatures = data.features.filter(f => !f.free).map(f => f.title);

// A plain link to the checkout page; it opens only when the user clicks it.
export const checkoutUrl = (licenses = 1) => `https://checkout.freemius.com/product/${data.productId}/plan/${data.planId}/?billing_cycle=lifetime&licenses=${licenses || 'unlimited'}`;

export const lowestPrice = Math.min(...pricing.map(p => p.price));

export const formatPrice = n => Number.isInteger(n) ? String(n) : n.toFixed(2);

export const planLabels = licenses => {
	if (!licenses) {
		return { title: __('Unlimited Sites', 'b-slider'), audience: __('For agencies & enterprise', 'b-slider') };
	}
	if (1 === licenses) {
		return { title: __('Single Site', 'b-slider'), audience: __('For solo creators', 'b-slider') };
	}
	return {
		/* translators: %d: Number of sites. */
		title: sprintf(__('%d Sites', 'b-slider'), licenses),
		audience: __('For freelancers', 'b-slider')
	};
};

export const checkIcon = <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.5' strokeLinecap='round' strokeLinejoin='round'><polyline points='20 6 9 17 4 12' /></svg>;
export const crossIcon = <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><line x1='18' y1='6' x2='6' y2='18' /><line x1='6' y1='6' x2='18' y2='18' /></svg>;
export const searchIcon = <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><circle cx='11' cy='11' r='7' /><line x1='21' y1='21' x2='16.65' y2='16.65' /></svg>;
export const chevronIcon = <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><polyline points='6 9 12 15 18 9' /></svg>;
export const shieldIcon = <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><path d='M12 2L4 6v6c0 5 3.5 9.6 8 10 4.5-.4 8-5 8-10V6l-8-4z' /><polyline points='9 12 11 14 15 10' /></svg>;
export const refreshIcon = <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><polyline points='23 4 23 10 17 10' /><polyline points='1 20 1 14 7 14' /><path d='M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15' /></svg>;
export const chatIcon = <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><path d='M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z' /></svg>;
export const lockIcon = <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><rect x='3' y='11' width='18' height='11' rx='2' /><path d='M7 11V7a5 5 0 0110 0v4' /></svg>;
