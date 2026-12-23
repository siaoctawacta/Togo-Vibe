import type { ViewStyle } from 'react-native';

/**
 * Widest a column of cards and text gets. Phones are narrower, so nothing changes there;
 * on tablets lists, forms and reading text stay centred at a comfortable width while
 * headers and photos still run edge to edge.
 */
export const READABLE_MAX = 720;

export const readable: ViewStyle = { width: '100%', maxWidth: READABLE_MAX, alignSelf: 'center' };

/** Bottom sheets and dialogs on tablets. */
export const SHEET_MAX = 640;

/** Side padding that keeps content within READABLE_MAX: 20 on phones, wider on tablets. */
export const gutterFor = (screenWidth: number, base = 20) => Math.max(base, (screenWidth - READABLE_MAX) / 2 + base);

/** Sign-in forms: a narrower column than READABLE_MAX, so fields and buttons stay a sensible width. */
export const FORM_MAX = 480;
