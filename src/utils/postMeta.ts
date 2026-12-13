const TECH_KEYWORDS = /\b(google|igoogle|rss|podcast|android|opendns|drupal|password|cloud|pc|xbox|mythtv|video|site|blog)\b/i;
const TRAVEL_KEYWORDS = /\b(namibia|beijing|germany|mallorca|pollenca|silverstone|brookland|london|gps|holiday|summer)\b/i;

export function stripMarkdown(raw = ''): string {
	return raw
		.replace(/```[\s\S]*?```/g, ' ')
		.replace(/`[^`]*`/g, ' ')
		.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
		.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
		.replace(/<[^>]+>/g, ' ')
		.replace(/[#>*_~|-]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

export function getReadingTime(body = ''): string {
	const plain = stripMarkdown(body);
	const words = plain ? plain.split(/\s+/).length : 0;
	const mins = Math.max(1, Math.round(words / 200));
	return `${mins} min read`;
}

export function getDisplayCategories(categories?: string[], title = ''): string[] {
	const cleaned = (categories ?? []).filter(
		(c) => c && c.toLowerCase() !== 'uncategorized',
	);
	if (cleaned.length > 0) return cleaned;
	if (TRAVEL_KEYWORDS.test(title)) return ['Travel'];
	if (TECH_KEYWORDS.test(title)) return ['Technology'];
	return ['Journal'];
}

export function getCategoryTone(category: string): 'tech' | 'travel' | 'journal' {
	const lower = category.toLowerCase();
	if (lower === 'technology') return 'tech';
	if (lower === 'travel') return 'travel';
	return 'journal';
}
