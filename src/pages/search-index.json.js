import { getCollection } from 'astro:content';
import { getDisplayCategories, getReadingTime, stripMarkdown } from '../utils/postMeta';

export async function GET() {
	const posts = await getCollection('blog', ({ data }) =>
		import.meta.env.PROD ? data.draft !== true : true,
	);
	const pages = await getCollection('pages');

	const postEntries = posts
		.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf())
		.map((post) => ({
			title: post.data.title,
			description: post.data.description,
			url: `/blog/${post.id}/`,
			type: 'Post',
			date: post.data.pubDate.toISOString().slice(0, 10),
			categories: getDisplayCategories(post.data.categories, post.data.title),
			readingTime: getReadingTime(post.body ?? ''),
			text: stripMarkdown(post.body ?? '').slice(0, 500),
		}));

	const pageEntries = pages
		.sort((a, b) => a.data.title.localeCompare(b.data.title))
		.map((page) => ({
			title: page.data.title,
			description: page.data.description,
			url: `/${page.id}/`,
			type: 'Page',
			date: page.data.pubDate.toISOString().slice(0, 10),
			categories: getDisplayCategories(undefined, page.data.title),
			readingTime: getReadingTime(page.body ?? ''),
			text: stripMarkdown(page.body ?? '').slice(0, 500),
		}));

	return new Response(JSON.stringify([...postEntries, ...pageEntries]), {
		headers: {
			'Content-Type': 'application/json; charset=utf-8',
			'Cache-Control': 'public, max-age=3600',
		},
	});
}
