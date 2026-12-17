// Section sizes: docs/design/testing.md#state-size

export type SectionSize = { name: string; bytes: number; share: number };

// total is the whole as the game sent it, a little more than the sum.
export function sectionSizes(value: object, total: number): SectionSize[] {
	const sizes: SectionSize[] = [];

	for (const [name, section] of Object.entries(value)) {
		const json = JSON.stringify(section);

		if (json !== undefined) {
			const bytes = Buffer.byteLength(json);

			sizes.push({ name, bytes, share: bytes / total });
		}
	}

	return sizes.sort((a, b) => b.bytes - a.bytes);
}

export function formatSectionSizes(sizes: SectionSize[]): string {
	const bytes = sizes.map((size) => size.bytes.toLocaleString("en-US"));
	const nameWidth = Math.max(...sizes.map((size) => size.name.length));
	const bytesWidth = Math.max(...bytes.map((text) => text.length));

	return sizes
		.map((size, i) => `  ${size.name.padEnd(nameWidth)}  ${bytes[i]!.padStart(bytesWidth)}  ${Math.round(size.share * 100)}%`)
		.join("\n");
}
