import { loadFont } from '@remotion/fonts';
import { staticFile } from 'remotion';

// Fonts are self-hosted in public/fonts so renders don't depend on Google Fonts at render time.
export const FONT_DISPLAY = 'Anton';
export const FONT_BODY = 'Inter';

loadFont({ family: FONT_DISPLAY, url: staticFile('fonts/Anton-latin.woff2'), weight: '400' });
loadFont({ family: FONT_BODY, url: staticFile('fonts/Inter-latin-var.woff2'), weight: '100 900' });
export const FONT_CAPTION = 'Montserrat';
loadFont({ family: FONT_CAPTION, url: staticFile('fonts/Montserrat-latin-var.woff2'), weight: '100 900' });
