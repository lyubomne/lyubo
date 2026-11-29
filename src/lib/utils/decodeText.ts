const SNIFF_BYTES = 1_024;

// Text files without a byte order mark: UTF-16 has a zero byte in most pairs of Latin text
const sniffUtf16 = (bytes: Uint8Array): 'utf-16le' | 'utf-16be' | null => {
	const length = Math.min(bytes.length - (bytes.length % 2), SNIFF_BYTES);
	let evenZeros = 0;
	let oddZeros = 0;

	for (let i = 0; i < length; i += 2) {
		evenZeros += bytes[i] === 0 ? 1 : 0;
		oddZeros += bytes[i + 1] === 0 ? 1 : 0;
	}

	const pairs = length / 2;

	if (pairs && oddZeros / pairs > 0.3 && evenZeros === 0) {
		return 'utf-16le';
	}

	return pairs && evenZeros / pairs > 0.3 && oddZeros === 0 ? 'utf-16be' : null;
};

// Letters of both code pages: Cyrillic in Windows-1251 (with Ё, ё), accented Latin in Windows-1252
const isUpperHalfLetter = (byte: number | undefined) =>
	byte !== undefined && (byte >= 0xc0 || byte === 0xa8 || byte === 0xb8);

/*
 * Windows-1251 or Windows-1252: both put their letters at 0xC0–0xFF. A Cyrillic word is a run of
 * such bytes; an accented letter stands alone in a Latin word (Amélie, Café)
 */
const guessCodePage = (bytes: Uint8Array): 'windows-1251' | 'windows-1252' => {
	let inRun = 0;
	let alone = 0;

	for (let i = 0; i < bytes.length; i++) {
		if (!isUpperHalfLetter(bytes[i])) {
			continue;
		}

		if (isUpperHalfLetter(bytes[i - 1]) || isUpperHalfLetter(bytes[i + 1])) {
			inRun++;
		} else {
			alone++;
		}
	}

	return alone > inRun ? 'windows-1252' : 'windows-1251';
};

/*
 * The text of a file in an unknown encoding: the byte order mark (UTF-8, UTF-16), UTF-16 by its
 * zero bytes, UTF-8, and for text that is not valid UTF-8 the code page of Excel's CSV on a
 * Russian (Windows-1251) or a Western (Windows-1252) Windows.
 */
export const decodeText = (bytes: Uint8Array): string => {
	if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
		return new TextDecoder('utf-8').decode(bytes.subarray(3));
	}

	if (bytes[0] === 0xff && bytes[1] === 0xfe) {
		return new TextDecoder('utf-16le').decode(bytes.subarray(2));
	}

	if (bytes[0] === 0xfe && bytes[1] === 0xff) {
		return new TextDecoder('utf-16be').decode(bytes.subarray(2));
	}

	const utf16 = sniffUtf16(bytes);

	if (utf16) {
		return new TextDecoder(utf16).decode(bytes);
	}

	try {
		return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
	} catch {
		return new TextDecoder(guessCodePage(bytes)).decode(bytes);
	}
};
