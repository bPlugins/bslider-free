/** A layer attached to another sits by CSS anchor positioning; shared by the editor's styles and the front end's upgrade. */

export const anchorName = (id) => `--bsb-${id}`;

/** The anchor() sides of a 9-point name, e.g. "top-right" → right, top; a missing target falls back to the area's corner. */
export const pointSides = (point = 'top-left') => {
	const [vertical, horizontal] = point.split('-');

	return { x: horizontal, y: 'middle' === vertical ? 'center' : vertical };
};

/** Share of the layer's own size its anchor point sits in: 0, 0.5 or 1 across, 0, 0.5 or 1 down. */
export const pointShare = (point = 'top-left') => {
	const [vertical, horizontal] = point.split('-');

	return {
		x: 'right' === horizontal ? 1 : 'center' === horizontal ? 0.5 : 0,
		y: 'bottom' === vertical ? 1 : 'middle' === vertical ? 0.5 : 0,
	};
};

export const insetFrom = (id, side, length) => `calc(anchor(${anchorName(id)} ${side}, 0px) + ${length})`;

/** The own-point shift that puts the layer's anchor point, not its corner, on the target point. */
export const ownShift = (anchor) => {
	const { x, y } = pointShare(anchor);

	return x || y ? `${-x * 100}% ${-y * 100}%` : '';
};

