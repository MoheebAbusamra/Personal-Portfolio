// Local font files for in-world text (troika needs woff, not woff2), so the
// world never fetches a font from a CDN.
import monoUrl from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff?url';
import condensedUrl from '@fontsource/ibm-plex-sans-condensed/files/ibm-plex-sans-condensed-latin-700-normal.woff?url';

export const FONT_MONO = monoUrl;
export const FONT_DISPLAY = condensedUrl;
