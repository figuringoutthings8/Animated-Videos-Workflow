import React, {useEffect, useState} from 'react';
import {continueRender, delayRender} from 'remotion';
import inter400 from '../assets/fonts/inter-latin-400-normal.woff2';
import inter600 from '../assets/fonts/inter-latin-600-normal.woff2';
import inter700 from '../assets/fonts/inter-latin-700-normal.woff2';

/**
 * Loads the bundled Inter typeface before any frame is captured.
 * delayRender keeps Remotion waiting so text never falls back to a
 * system font (which would make renders machine-dependent).
 */
export const FontLoader: React.FC = () => {
	const [handle] = useState<number>(() => delayRender('Loading Inter typeface'));
	useEffect(() => {
		let settled = false;
		const release = () => {
			if (!settled) {
				settled = true;
				continueRender(handle);
			}
		};
		try {
			const faces = [
				new FontFace('Inter', `url(${inter400})`, {weight: '400', style: 'normal'}),
				new FontFace('Inter', `url(${inter600})`, {weight: '600', style: 'normal'}),
				new FontFace('Inter', `url(${inter700})`, {weight: '700', style: 'normal'}),
			];
			const fontSet = document.fonts as unknown as {add(face: FontFace): unknown};
			Promise.all(faces.map((f) => f.load().then((loaded) => fontSet.add(loaded))))
				.then(release)
				.catch(release);
		} catch {
			release();
		}
	}, [handle]);
	return null;
};

export const FONT_FAMILY = 'Inter, Arial, sans-serif';
