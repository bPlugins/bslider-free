/**
 * Two WordPress controls under one name.
 *
 * WordPress 6.8 and newer export them without the `__experimental` prefix; 6.6 and 6.7, which this plugin supports,
 * only with it. A missing one is `undefined`, and React stops the whole block for it.
 */
import * as components from '@wordpress/components';

export const BorderControl = components.BorderControl || components.__experimentalBorderControl;
export const AlignmentMatrixControl = components.AlignmentMatrixControl || components.__experimentalAlignmentMatrixControl;
