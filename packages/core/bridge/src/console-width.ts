// docs/design/core/bridge-window/console/full-screen/layout.md#character-width

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

// No regex property names EastAsianWidth.txt's wide characters.
const WIDE = /^[\u{1100}-\u{115f}\u{2e80}-\u{303e}\u{3041}-\u{33ff}\u{3400}-\u{4dbf}\u{4e00}-\u{9fff}\u{a000}-\u{a4cf}\u{ac00}-\u{d7a3}\u{f900}-\u{faff}\u{fe30}-\u{fe4f}\u{ff00}-\u{ff60}\u{ffe0}-\u{ffe6}\u{20000}-\u{2fffd}\u{30000}-\u{3fffd}]/u;

// Marks and joiners with no base character draw no column.
const ZERO_WIDTH = /^[\p{Cc}\p{Mn}\p{Me}\p{Cf}]+$/u;
// A pictograph that U+FE0F turns into a picture counts too.
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u;

// Supported terminals draw ambiguous width, such as U+2019, in one column.
function graphemeWidth(grapheme: string): number {
	if (ZERO_WIDTH.test(grapheme)) {
		return 0;
	}

	if (EMOJI.test(grapheme)) {
		return 2;
	}

	return WIDE.test(grapheme) ? 2 : 1;
}

function measured(line: string): { grapheme: string; width: number }[] {
	return Array.from(graphemes.segment(line), ({ segment }) => ({ grapheme: segment, width: graphemeWidth(segment) }));
}

// A wide grapheme that doesn't fit at a row's end starts the next row.
export function wrapLine(line: string, width: number | undefined): string[] {
	if (width === undefined || width < 1) {
		return [line];
	}

	const rows = [""];
	let used = 0;

	for (const { grapheme, width: columns } of measured(line)) {
		if (used + columns > width && used > 0) {
			rows.push("");
			used = 0;
		}

		rows[rows.length - 1] += grapheme;
		used += columns;
	}

	return rows;
}

// A width under 2 leaves no room for the ellipsis.
export function cutLine(line: string, width: number): string {
	const [first, ...rest] = wrapLine(line, width);

	return rest.length === 0 || width < 2 ? first : `${wrapLine(line, width - 1)[0]}…`;
}

// Whole graphemes, so Backspace removes an emoji or accented letter.
export function dropLastGrapheme(line: string): string {
	return measured(line).slice(0, -1).map(({ grapheme }) => grapheme).join("");
}
