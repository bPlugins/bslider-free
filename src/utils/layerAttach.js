/** A layer's own anchor point (one of nine), for its position styles. */

/** Share of the layer's own size its anchor point sits in: 0, 0.5 or 1 across, 0, 0.5 or 1 down. */
export const pointShare = (point = 'top-left') => {
	const [vertical, horizontal] = point.split('-');

	return {
		x: 'right' === horizontal ? 1 : 'center' === horizontal ? 0.5 : 0,
		y: 'bottom' === vertical ? 1 : 'middle' === vertical ? 0.5 : 0,
	};
};

/** The own-point shift that puts the layer's anchor point, not its corner, on the target point. */
export const ownShift = (anchor) => {
	const { x, y } = pointShare(anchor);

	return x || y ? `${-x * 100}% ${-y * 100}%` : '';
};

