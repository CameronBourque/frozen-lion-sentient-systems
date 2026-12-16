// Console text's width in the terminal's columns, and lines wrapped to a width
// as the terminal wraps them. The design is in
// docs/design/core/bridge-window/console/full-screen/layout.md#character-width.

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

// A grapheme that the terminal draws in 2 columns, by its first character:
// East Asian wide and full-width characters, by Unicode's EastAsianWidth.txt,
// which no regular expression property names. Emoji are 2 columns too, by
// their own test.
const WIDE = /^[\u{1100}-\u{115f}\u{2e80}-\u{303e}\u{3041}-\u{33ff}\u{3400}-\u{4dbf}\u{4e00}-\u{9fff}\u{a000}-\u{a4cf}\u{ac00}-\u{d7a3}\u{f900}-\u{faff}\u{fe30}-\u{fe4f}\u{ff00}-\u{ff60}\u{ffe0}-\u{ffe6}\u{20000}-\u{2fffd}\u{30000}-\u{3fffd}]/u;

// A grapheme that draws no column: a control character, or marks and joiners
// with no base character.
const ZERO_WIDTH = /^[\p{Cc}\p{Mn}\p{Me}\p{Cf}]+$/u;
// An emoji drawn as a picture: one that is a picture by default, or a
// pictograph that the variation selector U+FE0F turns into one.
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u;

// The columns one grapheme takes. The terminals the bridge supports draw an
// ambiguous-width character, such as U+2019, in one column.
function graphemeWidth(grapheme: string): number {
	if (ZERO_WIDTH.test(grapheme)) {
		return 0;
	}

	if (EMOJI.test(grapheme)) {
		return 2;
	}

	return WIDE.test(grapheme) ? 2 : 1;
}

// The graphemes of a line, each with the columns it takes.
function measured(line: string): { grapheme: string; width: number }[] {
	return Array.from(graphemes.segment(line), ({ segment }) => ({ grapheme: segment, width: graphemeWidth(segment) }));
}

// The line split into rows of at most width columns. A wide grapheme that
// doesn't fit at a row's end starts the next row, as the terminal draws it.
// An empty line is one empty row, and an unknown width or one under 1 leaves
// the line whole.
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

// The line cut to one row of at most width columns, with an ellipsis where it
// was cut. A width under 2 leaves no room for the ellipsis.
export function cutLine(line: string, width: number): string {
	const [first, ...rest] = wrapLine(line, width);

	return rest.length === 0 || width < 2 ? first : `${wrapLine(line, width - 1)[0]}…`;
}

// The line without its last grapheme, so Backspace removes an emoji or an
// accented letter whole.
export function dropLastGrapheme(line: string): string {
	return measured(line).slice(0, -1).map(({ grapheme }) => grapheme).join("");
}
