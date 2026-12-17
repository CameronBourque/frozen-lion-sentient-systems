// Opt-out marker: docs/rules/code/lint.md

const OPT_OUT = /comment-lint-ignore:\s*\S/;

// A marker with no reason skips nothing.
export function hasOptOut(text) {
	return OPT_OUT.test(text);
}
