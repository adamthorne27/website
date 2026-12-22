import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

async function filesUnder(directory) {
	const entries = await readdir(directory, { withFileTypes: true });
	return (await Promise.all(entries.map(async (entry) => {
		const file = path.join(directory, entry.name);
		return entry.isDirectory() ? filesUnder(file) : [file];
	}))).flat();
}

const routes = ['index.html', 'obsessions/index.html', 'obsessions/autoencoders/index.html'];
const standaloneRoute = '68-61-70-70-79-20-61-6e-6e-69-76-65-72-73-61-72-79/index.html';
const files = (await filesUnder('dist')).map((file) => path.relative('dist', file));
assert.deepEqual(files.filter((file) => file.endsWith('.html')).sort(), [...routes, standaloneRoute, 'steadydays/privacy/index.html', 'steadydays/support/index.html'].sort(), 'Only the approved pages belong in the upload');
assert.deepEqual(files.filter((file) => file.endsWith('.pdf')), ['Adam_Thorne_PINN_Paper.pdf'], 'Do not publish the private resume');
assert.ok(!files.some((file) => /^(mockup|designs|projects)\//.test(file)), 'Design previews must stay outside the upload');

for (const asset of ['favicon.svg', 'robots.txt', 'portfolio-preview-2026-10.jpg', 'scripts/MODEL.txt', 'fonts/bricolage-OFL.txt', 'fonts/plex-mono-OFL.txt']) {
	await access(path.join('dist', asset));
}

const lessonDate = '2026-12-10';
const lessonRoot = 'api/lessons';
const lessonImages = [
	'gravitational-waves', 'ocean-currents', 'ligo', 'first-gw-detection',
	'maersk-fuel', 'china-trade', 'shipping-map', 'blue-sky',
	'embedding-space', 'product-options', 'rows-backtests', 'leap-vla',
	'retrieval-practice', 'interleaving', 'learning-techniques', 'spacing-effects',
	'great-wave', 'fall-leaves', 'japanese-woodcuts', 'vermeer-technique',
];
const sourceImages = [
	'ligo-gw150914-figure-1.png', 'ligo-gw150914-figure-2.png',
	'ligo-gw150914-figure-3.png', 'ligo-gw150914-figure-4.png',
	'vermeer-woman-holding-a-balance.jpg',
];
const readingBands = {
	light: [250, 900],
	standard: [1000, 1300],
	deep: [1400, 1800],
	technical: [2000, 2800],
};
for (const asset of ['index.php', '.htaccess', `days/${lessonDate}.json`, ...lessonImages.map((name) => `images/${name}.jpg`), ...sourceImages.map((name) => `images/${name}`)]) {
	await access(path.join('dist', lessonRoot, asset));
}

const lessonFeed = JSON.parse(await readFile(path.join('dist', lessonRoot, 'days', `${lessonDate}.json`), 'utf8'));
assert.equal(lessonFeed.date, lessonDate, 'The published lesson feed must match its filename');
assert.deepEqual(lessonFeed.articles.map((article) => article.id), lessonImages, 'Publish all twenty readings in the supplied order');
assert.equal(new Set(lessonFeed.articles.map((article) => article.id)).size, lessonFeed.articles.length, 'Lesson IDs must be unique');
for (const article of lessonFeed.articles) {
	assert.ok(article.id && article.title && article.summary, 'Each lesson needs an ID, title, and summary');
	const citationURL = new URL(article.sourceURL ?? article.originalURL);
	assert.equal(citationURL.protocol, 'https:', `${article.id} citation URL must use HTTPS`);
	assert.ok(citationURL.hostname && !citationURL.username && !citationURL.password, `${article.id} citation URL must be public`);
	if (article.sourceURL) assert.notEqual(citationURL.pathname.toLowerCase().split('.').pop(), 'pdf', `${article.id} must use reader-compatible HTML, not a PDF`);
	assert.ok(Number.isInteger(article.minutes) && article.minutes > 0, 'Each lesson needs a positive integer reading time');
	assert.ok(Array.isArray(article.interests) && article.interests.length > 0, 'Each lesson needs at least one interest');
	assert.ok(article.blocks.some((block) => block.type === 'paragraph' && block.text), 'Each lesson needs a paragraph');
	assert.equal(article.questions.length, 5, 'Each lesson needs exactly five questions');
	assert.equal(new Set(article.questions.map((question) => question.prompt)).size, 5, 'Lesson question prompts must be unique');
	const readingText = article.blocks.map((block) => block.text ?? block.caption ?? '').join(' ');
	const normalizedText = readingText.toLowerCase().replaceAll('*', '');
	const wordCount = readingText.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
	assert.equal(article.minutes, Math.ceil(wordCount / 200), `${article.id} reading time must use 200 words per minute`);
	assert.ok(['light', 'standard', 'deep', 'technical'].includes(article.level), `${article.id} needs a valid reading level`);
	if (article.id === 'first-gw-detection') {
		assert.ok(wordCount >= 12000, 'The licensed LIGO paper must include its complete text, authors, affiliations, and references');
		for (const required of ['VIII. CONCLUSION', 'B. P. Abbott [1]', 'J. Zweizig [1]', '[118]', 'Creative Commons Attribution 3.0']) {
			assert.ok(readingText.includes(required), `The complete LIGO paper is missing ${required}`);
		}
		const authorStart = article.blocks.findIndex((block) => block.text === 'Full author list');
		const affiliationStart = article.blocks.findIndex((block) => block.text === 'Affiliations');
		const referenceStart = article.blocks.findIndex((block) => block.text === 'References');
		const authors = article.blocks.slice(authorStart + 1, affiliationStart).map((block) => block.text ?? '').join(' ');
		const affiliations = article.blocks.slice(affiliationStart + 1, referenceStart);
		const references = article.blocks.slice(referenceStart + 1).map((block) => block.text ?? '').join(' ');
		assert.equal((authors.match(/\[[0-9,]+\]/g) ?? []).length, 1011, 'The LIGO paper must retain all 1,011 authors');
		assert.equal(affiliations.reduce((count, block) => count + block.text.split('; ').length, 0), 133, 'The LIGO paper must retain all 133 affiliations');
		assert.equal((references.match(/\[[0-9]+\]/g) ?? []).length, 118, 'The LIGO paper must retain all 118 references');
	} else {
		const [minimumWords, maximumWords] = readingBands[article.level];
		assert.ok(wordCount >= minimumWords && wordCount <= maximumWords, `${article.id} must contain ${minimumWords}–${maximumWords} words`);
	}
	if (article.level === 'technical') assert.ok(article.blocks[0]?.text.startsWith('Source'), `${article.id} needs a source and rights note`);
	for (const question of article.questions) {
		assert.ok(question.prompt && question.explanation, 'Each lesson question needs a prompt and explanation');
		assert.ok(question.options.length >= 2 && question.options.length <= 6, 'Each question needs two to six options');
		assert.equal(new Set(question.options).size, question.options.length, 'Question options must be distinct');
		assert.ok(Number.isInteger(question.correctIndex) && question.correctIndex >= 0 && question.correctIndex < question.options.length, 'Question answer index is invalid');
		const answer = question.options[question.correctIndex].toLowerCase().replaceAll('*', '');
		assert.ok(normalizedText.includes(answer), `${article.id} correct answer is not stated in the reading: ${answer}`);
	}
	const imageBlocks = article.blocks.filter((block) => block.type === 'image');
	assert.equal(imageBlocks.length, article.id === 'first-gw-detection' ? 4 : 1, `${article.id} has the wrong number of article images`);
	assert.ok(imageBlocks.every((block) => block.alt && block.caption), `${article.id} images need alt text and captions`);
	if (article.id === 'vermeer-technique') assert.ok(imageBlocks[0].url.endsWith('/vermeer-woman-holding-a-balance.jpg'), 'Use the National Gallery public-domain Vermeer image');
	const imageURLs = [article.thumbnail, ...imageBlocks.map((block) => block.url)];
	for (const source of imageURLs) {
		const url = new URL(source);
		assert.equal(url.origin, 'https://adamthorne.com', 'Lesson images must use the public HTTPS site');
		await access(path.join('dist', decodeURIComponent(url.pathname.slice(1))));
	}
}
assert.equal(lessonFeed.articles.find((article) => article.id === 'blue-sky')?.sourceURL, 'https://spaceplace.nasa.gov/blue-sky/en/', 'The blue-sky light read must use its tested NASA HTML page');
assert.equal(lessonFeed.articles.find((article) => article.id === 'fall-leaves')?.sourceURL, 'https://www.nps.gov/articles/why-do-leaves-change-in-the-fall.htm', 'The fall-leaves light read must use its tested NPS HTML page');
for (const name of lessonImages) {
	const image = await readFile(path.join('dist', lessonRoot, 'images', `${name}.jpg`));
	assert.deepEqual([...image.subarray(0, 3)], [255, 216, 255], `${name}.jpg must be a JPEG file`);
	let offset = 2;
	let dimensions;
	while (offset + 9 < image.length) {
		if (image[offset] !== 255) { offset += 1; continue; }
		const marker = image[offset + 1];
		if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker)) {
			dimensions = [image.readUInt16BE(offset + 7), image.readUInt16BE(offset + 5)];
			break;
		}
		if (marker === 216 || marker === 217) { offset += 2; continue; }
		const length = image.readUInt16BE(offset + 2);
		if (length < 2) break;
		offset += 2 + length;
	}
	assert.deepEqual(dimensions, [1200, 1200], `${name}.jpg must be 1200 × 1200`);
}

const fridayDate = '2026-12-11';
const fridayImages = [
	'wages-of-sin',
	'barbie-start', 'film-registry-2026', 'comics-cold-war', 'kpop-latin-america',
	'qr-code-origin', 'internet-exchange', 'apple-lisa', 'totnet-ball-tracking',
	'compound-interest', 'bond-prices-rates', 'treasury-tantrum', 'credit-card-issuers',
	'aurora-glow', 'webb-exoplanets', 'enceladus-organics', 'bennu-water',
	'un-secretary-general', 'plastics-treaty', 'eu-trade-review', 'trade-barometer',
];
const fridayBreakdowns = new Set([
	'wages-of-sin',
	'qr-code-origin', 'internet-exchange', 'apple-lisa', 'enceladus-organics',
	'un-secretary-general', 'plastics-treaty',
]);
for (const asset of [`days/${fridayDate}.json`, ...fridayImages.map((name) => `images/${name}.jpg`)]) {
	await access(path.join('dist', lessonRoot, asset));
}

const fridayFeed = JSON.parse(await readFile(path.join('dist', lessonRoot, 'days', `${fridayDate}.json`), 'utf8'));
assert.equal(fridayFeed.date, fridayDate, 'The Friday lesson feed must match its filename');
assert.deepEqual(fridayFeed.articles.map((article) => article.id), fridayImages, 'Publish the featured report first and retain the Friday readings in order');
assert.equal(new Set(fridayImages).size, fridayFeed.articles.length, 'Friday lesson IDs must be unique');
for (const article of fridayFeed.articles) {
	assert.ok(article.id && article.title && article.summary, 'Each Friday lesson needs an ID, title, and summary');
	const sourceURL = new URL(article.sourceURL ?? article.originalURL);
	assert.equal(sourceURL.protocol, 'https:', `${article.id} source URL must use HTTPS`);
	if (article.sourceURL) assert.notEqual(sourceURL.pathname.toLowerCase().split('.').pop(), 'pdf', `${article.id} must use reader-compatible HTML, not a PDF`);
	if (article.originalURL) assert.equal(new URL(article.originalURL).protocol, 'https:', `${article.id} original citation must use HTTPS`);
	assert.ok(article.rights?.publisher && article.rights?.licenseURL, `${article.id} needs publisher and rights information`);
	assert.ok(Number.isInteger(article.minutes) && article.minutes > 0, `${article.id} needs a positive reading time`);
	if (fridayBreakdowns.has(article.id)) {
		assert.equal(article.readingMode, 'breakdownOrPublisher', `${article.id} needs the breakdown choice`);
		assert.equal(article.sourceURL, undefined, `${article.id} must use originalURL for older app compatibility`);
		assert.ok(article.aiBreakdown?.trim(), `${article.id} needs a prepared breakdown`);
		const words = article.aiBreakdown.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
		assert.equal(article.minutes, Math.ceil(words / 200), `${article.id} reading time must match its breakdown`);
	} else {
		assert.equal(article.readingMode, 'reader', `${article.id} must use reader mode`);
		assert.ok(article.sourceURL, `${article.id} needs its tested HTML source`);
	}
	assert.ok(['light', 'standard', 'deep', 'technical'].includes(article.level), `${article.id} needs a valid reading level`);
	assert.ok(Array.isArray(article.interests) && article.interests.length === 2, `${article.id} needs a topic and difficulty`);
	assert.equal(article.questions.length, 5, `${article.id} needs exactly five questions`);
	assert.equal(new Set(article.questions.map((question) => question.prompt)).size, 5, `${article.id} question prompts must be unique`);
	const previewText = article.blocks.map((block) => block.text ?? block.caption ?? '').join(' ');
	const normalizedPreview = previewText.toLowerCase().replaceAll('*', '');
	for (const question of article.questions) {
		assert.ok(question.prompt && question.explanation, `${article.id} questions need prompts and explanations`);
		assert.ok(question.options.length >= 2 && question.options.length <= 6, `${article.id} questions need two to six options`);
		assert.equal(new Set(question.options).size, question.options.length, `${article.id} question options must be distinct`);
		assert.ok(Number.isInteger(question.correctIndex) && question.correctIndex >= 0 && question.correctIndex < question.options.length, `${article.id} has an invalid answer index`);
		const answer = question.options[question.correctIndex].toLowerCase().replaceAll('*', '');
		assert.ok(normalizedPreview.includes(answer), `${article.id} correct answer is not stated in the preview: ${answer}`);
		if (fridayBreakdowns.has(article.id)) {
			assert.ok(article.aiBreakdown.toLowerCase().includes(answer), `${article.id} correct answer is not stated in the breakdown: ${answer}`);
		}
	}
	const imageBlocks = article.blocks.filter((block) => block.type === 'image');
	assert.equal(imageBlocks.length, 1, `${article.id} needs one original cover image`);
	assert.ok(imageBlocks[0].alt && imageBlocks[0].caption, `${article.id} image needs alt text and a caption`);
	assert.equal(article.thumbnail, `https://adamthorne.com/api/lessons/images/${article.id}.jpg`, `${article.id} thumbnail URL is wrong`);
	assert.equal(imageBlocks[0].url, article.thumbnail, `${article.id} preview image must match its thumbnail`);
}
for (const [id, expectedSource] of Object.entries({
	'kpop-latin-america': 'https://ijoc.org/index.php/ijoc/article/view/6304',
	'totnet-ball-tracking': 'https://github.com/AugustRushG/TOTNet',
	'credit-card-issuers': 'https://www.consumerfinance.gov/data-research/credit-card-data/terms-credit-card-plans-survey/technical-qas/',
	'trade-barometer': 'https://data.wto.org/dataset/wto_brm',
})) {
	assert.equal(fridayFeed.articles.find((article) => article.id === id)?.sourceURL, expectedSource, `${id} must use its tested HTML companion page`);
	assert.ok(fridayFeed.articles.find((article) => article.id === id)?.originalURL, `${id} must retain the original PDF citation`);
}
for (const name of fridayImages) {
	const image = await readFile(path.join('dist', lessonRoot, 'images', `${name}.jpg`));
	assert.deepEqual([...image.subarray(0, 3)], [255, 216, 255], `${name}.jpg must be a JPEG file`);
	let offset = 2;
	let dimensions;
	while (offset + 9 < image.length) {
		if (image[offset] !== 255) { offset += 1; continue; }
		const marker = image[offset + 1];
		if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker)) {
			dimensions = [image.readUInt16BE(offset + 7), image.readUInt16BE(offset + 5)];
			break;
		}
		if (marker === 216 || marker === 217) { offset += 2; continue; }
		const length = image.readUInt16BE(offset + 2);
		if (length < 2) break;
		offset += 2 + length;
	}
	assert.deepEqual(dimensions, [1200, 1200], `${name}.jpg must be 1200 × 1200`);
}

const saturdayDate = '2026-12-12';
const saturdayIDs = [
	'salty-ocean', 'roman-first-images', 'global-literacy', 'october-trade', 'digital-twins',
	'multivariate-forecasts', 'emergency-fund', 'new-year-resolutions', 'yellow-wallpaper', 'decay-of-lying',
];
const saturdayFeed = JSON.parse(await readFile(path.join('dist', lessonRoot, 'days', `${saturdayDate}.json`), 'utf8'));
assert.equal(saturdayFeed.date, saturdayDate, 'Saturday edition must match its date');
assert.deepEqual(saturdayFeed.articles.map((article) => article.id), saturdayIDs, 'Publish all ten Saturday readings in the supplied order');
for (const article of saturdayFeed.articles) {
	assert.equal(article.readingMode, 'reader', `${article.id} must display its embedded reading`);
	assert.equal(article.sourceURL, undefined, `${article.id} must not fetch the publisher during reading`);
	assert.equal(new URL(article.originalURL).protocol, 'https:', `${article.id} needs a secure source citation`);
	assert.ok(article.rights?.author && article.rights?.publisher && article.rights?.licenseURL && article.rights?.changes, `${article.id} needs author, rights, and change information`);
	assert.ok(article.blocks.some((block) => block.type === 'paragraph'), `${article.id} needs readable content`);
	const reading = article.blocks.map((block) => block.text ?? '').join(' ');
	const wordCount = reading.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
	assert.ok(Math.abs(article.minutes - Math.ceil(wordCount / 200)) <= 1, `${article.id} needs a reading-time estimate based on its text`);
	assert.equal(article.questions.length, 5, `${article.id} needs five questions`);
	assert.equal(new Set(article.questions.map((q) => q.prompt)).size, 5, `${article.id} question prompts must be unique`);
	for (const question of article.questions) {
		assert.ok(question.prompt && question.explanation && question.options.length >= 2 && question.options.length <= 6);
		assert.equal(new Set(question.options).size, question.options.length);
		assert.ok(Number.isInteger(question.correctIndex) && question.correctIndex >= 0 && question.correctIndex < question.options.length);
		assert.ok(reading.toLowerCase().includes(question.options[question.correctIndex].toLowerCase()), `${article.id} answer must appear in its text`);
	}
	const cover = new URL(article.thumbnail);
	assert.equal(cover.href, `https://adamthorne.com/api/lessons/images/${article.id}.jpg`);
	const image = await readFile(path.join('dist', decodeURIComponent(cover.pathname.slice(1))));
	assert.deepEqual([...image.subarray(0, 3)], [255, 216, 255], `${article.id} cover must be JPEG`);
	let offset = 2, dimensions;
	while (offset + 9 < image.length) {
		if (image[offset] !== 255) { offset++; continue; }
		const marker = image[offset + 1];
		if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker)) {
			dimensions = [image.readUInt16BE(offset + 7), image.readUInt16BE(offset + 5)]; break;
		}
		if (marker === 216 || marker === 217) { offset += 2; continue; }
		const length = image.readUInt16BE(offset + 2);
		if (length < 2) break;
		offset += 2 + length;
	}
	assert.deepEqual(dimensions, [1200, 1200], `${article.id} cover must be 1200 × 1200`);
}
for (const id of ['global-literacy', 'multivariate-forecasts', 'new-year-resolutions']) {
	assert.equal(saturdayFeed.articles.find((a) => a.id === id).rights.licenseURL, 'https://creativecommons.org/licenses/by/4.0/', `${id} needs CC BY attribution`);
}
for (const id of ['yellow-wallpaper', 'decay-of-lying']) {
	const content = saturdayFeed.articles.find((a) => a.id === id).blocks.map((b) => b.text).join(' ');
	assert.ok(!/project gutenberg/i.test(content), `${id} must not include the Gutenberg wrapper`);
}
assert.ok(saturdayFeed.articles.find((a) => a.id === 'yellow-wallpaper').blocks.length > 200, 'Include the complete story');
assert.ok(saturdayFeed.articles.find((a) => a.id === 'decay-of-lying').blocks.length > 60, 'Include the complete first essay');
assert.ok(saturdayFeed.articles.find((a) => a.id === 'multivariate-forecasts').blocks.some((b) => b.text.includes('\\mathcal{F}')), 'Preserve mathematical font distinctions in the forecast excerpt');

const sundayDate = '2026-12-13';
const sundayFeed = JSON.parse(await readFile(path.join('dist', lessonRoot, 'days', `${sundayDate}.json`), 'utf8'));
assert.equal(sundayFeed.date, sundayDate, 'The Sunday feed must match its filename');
assert.equal(sundayFeed.articles.length, 20, 'Sunday needs all twenty readings');
assert.equal(new Set(sundayFeed.articles.map((a) => a.id)).size, 20, 'Sunday IDs must be unique');
assert.equal(sundayFeed.articles[0].id, 'dance-heritage', 'Feature the recommended dance story');
for (const article of sundayFeed.articles) {
	assert.ok(article.title && article.summary && article.rights?.author && article.rights?.publisher && article.rights?.licenseURL, `${article.id} needs its title and attribution`);
	assert.equal(new URL(article.originalURL).protocol, 'https:', `${article.id} needs an HTTPS source`);
	assert.equal(article.readingMode, article.id === 'digital-euro' ? 'breakdownOrPublisher' : 'reader');
	if (article.id === 'digital-euro') assert.ok(article.aiBreakdown?.includes('not the publisher’s article text'));
	assert.equal(article.sourceURL, undefined, `${article.id} should use its prepared text`);
	assert.ok(Number.isInteger(article.minutes) && article.minutes > 0);
	const readingText = article.blocks.map((block) => block.text ?? '').join(' ').toLowerCase();
	assert.ok(readingText.length > 200, `${article.id} needs readable text`);
	assert.equal(article.questions.length, 5);
	assert.equal(new Set(article.questions.map((question) => question.prompt)).size, 5);
	for (const question of article.questions) {
		assert.ok(question.options.length >= 2 && question.options.length <= 6);
		assert.equal(new Set(question.options).size, question.options.length);
		assert.ok(Number.isInteger(question.correctIndex) && question.correctIndex >= 0 && question.correctIndex < question.options.length);
		assert.ok(readingText.includes(question.options[question.correctIndex].toLowerCase()), `${article.id} answer must appear in the reading`);
	}
	const cover = new URL(article.thumbnail);
	assert.equal(cover.origin, 'https://adamthorne.com');
	const image = await readFile(path.join('dist', decodeURIComponent(cover.pathname.slice(1))));
	assert.deepEqual([...image.subarray(0, 3)], [255, 216, 255]);
	let dimensions;
	for (let offset = 2; offset + 9 < image.length;) {
		if (image[offset] !== 255) { offset += 1; continue; }
		const marker = image[offset + 1];
		if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker)) {
			dimensions = [image.readUInt16BE(offset + 7), image.readUInt16BE(offset + 5)]; break;
		}
		if (marker === 216 || marker === 217) { offset += 2; continue; }
		const length = image.readUInt16BE(offset + 2);
		if (length < 2) break;
		offset += 2 + length;
	}
	assert.deepEqual(dimensions, [1200, 1200], `${article.id} cover must be 1200 × 1200`);
}
assert.ok(sundayFeed.articles.find((a) => a.id === 'dance-heritage').rights.visibleCredit.includes('originally published in Horizon'));

const mondayDate = '2026-12-14';
const mondayFeed = JSON.parse(await readFile(path.join('dist', lessonRoot, 'days', `${mondayDate}.json`), 'utf8'));
const mondayIDs = ['open-window', 'geysers', 'future-bandages', 'ocean-worlds', 'bumblebee-strings', 'britain-rail', 'esafety-tiktok', 'g20-miami', 'uk-trade-methods', 'airplane-forces', 'solar-cells', 'css-color', 'functional-conformal', 'track-spending', 'healthy-habits', 'micro-breaks', 'physical-activity-planning', 'sculpture-installation', 'byzantine-book', 'prehistoric-oak'];
assert.equal(mondayFeed.date, mondayDate);
assert.deepEqual(mondayFeed.articles.map((article) => article.id), mondayIDs, 'Publish all Monday readings with the recommended story first');
for (const article of mondayFeed.articles) {
	assert.ok(article.title && article.summary && article.rights?.author && article.rights?.publisher && article.rights?.licenseURL && article.rights?.changes, `${article.id} needs attribution and reuse information`);
	assert.equal(new URL(article.originalURL).protocol, 'https:');
	assert.equal(article.sourceURL, undefined, `${article.id} must use the prepared text`);
	assert.equal(article.readingMode, article.id === 'g20-miami' ? 'breakdownOrPublisher' : 'reader');
	if (article.id === 'g20-miami') assert.ok(article.aiBreakdown?.includes('does not report summit outcomes'));
	assert.ok(Number.isInteger(article.minutes) && article.minutes > 0);
	const text = article.blocks.map((block) => block.text ?? '').join(' ').toLowerCase();
	assert.ok(text.length > 200, `${article.id} needs readable text`);
	assert.equal(article.questions.length, 5);
	assert.equal(new Set(article.questions.map((question) => question.prompt)).size, 5);
	for (const question of article.questions) {
		assert.ok(question.options.length >= 2 && question.options.length <= 6);
		assert.equal(new Set(question.options).size, question.options.length);
		assert.ok(Number.isInteger(question.correctIndex) && question.correctIndex >= 0 && question.correctIndex < question.options.length);
		assert.ok(text.includes(question.options[question.correctIndex].toLowerCase()), `${article.id} answer must appear in its reading`);
	}
	const cover = new URL(article.thumbnail);
	assert.equal(cover.origin, 'https://adamthorne.com');
	const image = await readFile(path.join('dist', decodeURIComponent(cover.pathname.slice(1))));
	assert.deepEqual([...image.subarray(0, 3)], [255, 216, 255]);
	let dimensions;
	for (let offset = 2; offset + 9 < image.length;) {
		if (image[offset] !== 255) { offset += 1; continue; }
		const marker = image[offset + 1];
		if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker)) {
			dimensions = [image.readUInt16BE(offset + 7), image.readUInt16BE(offset + 5)]; break;
		}
		if (marker === 216 || marker === 217) { offset += 2; continue; }
		const length = image.readUInt16BE(offset + 2);
		if (length < 2) break;
		offset += 2 + length;
	}
	assert.deepEqual(dimensions, [1200, 1200], `${article.id} cover must be 1200 × 1200`);
}
const mondayStory = mondayFeed.articles[0].blocks.map((b) => b.text).join(' ');
assert.ok(mondayStory.split(/\s+/).length > 1100 && mondayStory.includes('Romance at short notice was her speciality.'), 'Include the complete Open Window story');
const mondayConformal = mondayFeed.articles.find((a) => a.id === 'functional-conformal').blocks.map((b) => b.text).join(' ');
assert.ok(mondayConformal.includes('Abstract') && mondayConformal.includes('\\mathcal') && mondayConformal.includes('References'), 'Preserve the forecasting paper abstract, equations, and references');
assert.ok(mondayFeed.articles.find((a) => a.id === 'future-bandages').rights.visibleCredit.includes('originally published in Horizon'));

const tuesdayDate = '2026-12-15';
const tuesdayFeed = JSON.parse(await readFile(path.join('dist', lessonRoot, 'days', `${tuesdayDate}.json`), 'utf8'));
const tuesdayIDs = ['dunes', 'bioluminescence', 'dogs-speech', 'invasive-plants', 'cyber-security', 'swiss-trade', 'india-uk-dialogue', 'retail-statistics', 'quantum-computing', 'web-works', 'html-performance', 'weather-gnn', 'mindfulness', 'financial-wellbeing', 'spaced-learning', 'activity-intentions', 'new-colossus', 'ptolemy-bindings', 'irish-language', 'zanzibar-glass'];
assert.equal(tuesdayFeed.date, tuesdayDate);
assert.deepEqual(tuesdayFeed.articles.map((a) => a.id), tuesdayIDs, 'Publish the twenty Tuesday readings with dunes first');
assert.equal(new Set(tuesdayIDs).size, 20);
for (const article of tuesdayFeed.articles) {
	assert.ok(article.title && article.summary && article.rights?.author && article.rights?.publisher && article.rights?.licenseURL && article.rights?.changes, `${article.id} needs source and rights information`);
	assert.equal(new URL(article.originalURL).protocol, 'https:');
	assert.equal(article.sourceURL, undefined, `${article.id} must contain prepared readable text`);
	assert.equal(article.readingMode, 'reader');
	assert.ok(Number.isInteger(article.minutes) && article.minutes > 0);
	const text = article.blocks.map((block) => block.text ?? '').join(' ').toLowerCase();
	assert.ok(text.length > 200, `${article.id} needs substantive text`);
	assert.equal(article.questions.length, 5);
	assert.equal(new Set(article.questions.map((q) => q.prompt)).size, 5);
	for (const question of article.questions) {
		assert.ok(question.options.length >= 2 && question.options.length <= 6);
		assert.equal(new Set(question.options).size, question.options.length);
		assert.ok(Number.isInteger(question.correctIndex) && question.correctIndex >= 0 && question.correctIndex < question.options.length);
		assert.ok(text.includes(question.options[question.correctIndex].toLowerCase()), `${article.id} answer is absent from the reading`);
	}
	const cover = new URL(article.thumbnail);
	assert.equal(cover.origin, 'https://adamthorne.com');
	const image = await readFile(path.join('dist', decodeURIComponent(cover.pathname.slice(1))));
	assert.deepEqual([...image.subarray(0, 3)], [255, 216, 255]);
	let dimensions;
	for (let offset = 2; offset + 9 < image.length;) {
		if (image[offset] !== 255) { offset += 1; continue; }
		const marker = image[offset + 1];
		if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker)) { dimensions = [image.readUInt16BE(offset + 7), image.readUInt16BE(offset + 5)]; break; }
		if (marker === 216 || marker === 217) { offset += 2; continue; }
		const length = image.readUInt16BE(offset + 2);
		if (length < 2) break;
		offset += 2 + length;
	}
	assert.deepEqual(dimensions, [1200, 1200], `${article.id} cover must be 1200 × 1200`);
}
const poem = tuesdayFeed.articles.find((a) => a.id === 'new-colossus').blocks[1].text;
assert.equal(poem.split('\n').length, 14, 'Preserve the sonnet’s fourteen lines');
assert.ok(poem.startsWith('Not like the brazen giant') && poem.includes('golden door!'));
assert.equal(tuesdayFeed.articles.find((a) => a.id === 'web-works').rights.licenseURL, 'https://creativecommons.org/licenses/by-sa/2.5/');
assert.equal(tuesdayFeed.articles.find((a) => a.id === 'irish-language').rights.licenseURL, 'https://creativecommons.org/licenses/by/3.0/');
assert.ok(tuesdayFeed.articles.find((a) => a.id === 'weather-gnn').blocks[0].text.includes('equations did not import'));

const wednesdayDate = '2026-12-16';
const wednesdayFeed = JSON.parse(await readFile(path.join('dist', lessonRoot, 'days', `${wednesdayDate}.json`), 'utf8'));
assert.equal(wednesdayFeed.date, wednesdayDate);
assert.equal(wednesdayFeed.articles.length, 20);
assert.equal(wednesdayFeed.articles[0].id, 'royal-spices');
assert.equal(new Set(wednesdayFeed.articles.map((a) => a.id)).size, 20);
for (const article of wednesdayFeed.articles) {
	assert.ok(article.title && article.summary && article.rights?.author && article.rights?.publisher && article.rights?.licenseURL && article.rights?.changes, `${article.id} needs source and rights information`);
	assert.equal(new URL(article.originalURL).protocol, 'https:');
	assert.equal(article.sourceURL, undefined);
	assert.equal(article.readingMode, 'reader');
	assert.ok(Number.isInteger(article.minutes) && article.minutes > 0);
	const text = article.blocks.map((block) => block.text ?? '').join(' ').toLowerCase();
	assert.ok(text.length > 200, `${article.id} needs substantive text`);
	assert.equal(article.questions.length, 5);
	assert.equal(new Set(article.questions.map((q) => q.prompt)).size, 5);
	for (const question of article.questions) {
		assert.equal(question.options.length, 4);
		assert.equal(new Set(question.options).size, 4);
		assert.ok(Number.isInteger(question.correctIndex) && question.correctIndex >= 0 && question.correctIndex < 4);
		assert.ok(text.includes(question.options[question.correctIndex].toLowerCase()), `${article.id} answer is absent from the reading`);
	}
	const cover = new URL(article.thumbnail);
	assert.equal(cover.origin, 'https://adamthorne.com');
	const image = await readFile(path.join('dist', decodeURIComponent(cover.pathname.slice(1))));
	assert.deepEqual([...image.subarray(0, 3)], [255, 216, 255]);
	let dimensions;
	for (let offset = 2; offset + 9 < image.length;) {
		if (image[offset] !== 255) { offset += 1; continue; }
		const marker = image[offset + 1];
		if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker)) { dimensions = [image.readUInt16BE(offset + 7), image.readUInt16BE(offset + 5)]; break; }
		if (marker === 216 || marker === 217) { offset += 2; continue; }
		const length = image.readUInt16BE(offset + 2);
		if (length < 2) break;
		offset += 2 + length;
	}
	assert.deepEqual(dimensions, [1200, 1200], `${article.id} cover must be 1200 × 1200`);
}
const hopeStanzas = wednesdayFeed.articles.find((a) => a.id === 'hope-feathers').blocks.slice(-3);
assert.deepEqual(hopeStanzas.map((b) => b.text.split('\n').length), [4, 4, 4], 'Preserve the poem’s stanza breaks');
assert.ok(wednesdayFeed.articles.find((a) => a.id === 'balance-controller').blocks[0].text.includes('equations'));

const thursdayDate = '2026-12-17';
const thursdayFeed = JSON.parse(await readFile(path.join('dist', lessonRoot, 'days', `${thursdayDate}.json`), 'utf8'));
assert.equal(thursdayFeed.date, thursdayDate);
assert.equal(thursdayFeed.articles.length, 20);
assert.equal(thursdayFeed.articles[0].id, 'fog');
assert.equal(new Set(thursdayFeed.articles.map((a) => a.id)).size, 20);
for (const article of thursdayFeed.articles) {
	assert.ok(article.title && article.summary && article.rights?.author && article.rights?.publisher && article.rights?.licenseURL && article.rights?.changes, `${article.id} needs source and rights information`);
	assert.equal(new URL(article.originalURL).protocol, 'https:');
	assert.equal(article.sourceURL, undefined);
	assert.equal(article.readingMode, 'reader');
	assert.ok(Number.isInteger(article.minutes) && article.minutes > 0);
	const text = article.blocks.map((block) => block.text ?? '').join(' ').toLowerCase();
	assert.ok(text.length > (article.id === 'fog' ? 60 : 200), `${article.id} needs substantive text`);
	assert.equal(article.questions.length, 5);
	assert.equal(new Set(article.questions.map((q) => q.prompt)).size, 5);
	for (const question of article.questions) {
		assert.equal(question.options.length, 4);
		assert.equal(new Set(question.options).size, 4);
		assert.ok(Number.isInteger(question.correctIndex) && question.correctIndex >= 0 && question.correctIndex < 4);
		assert.ok(text.includes(question.options[question.correctIndex].toLowerCase()), `${article.id} answer is absent from the reading`);
	}
	const cover = new URL(article.thumbnail);
	assert.equal(cover.origin, 'https://adamthorne.com');
	const image = await readFile(path.join('dist', decodeURIComponent(cover.pathname.slice(1))));
	assert.deepEqual([...image.subarray(0, 3)], [255, 216, 255]);
	let dimensions;
	for (let offset = 2; offset + 9 < image.length;) {
		if (image[offset] !== 255) { offset += 1; continue; }
		const marker = image[offset + 1];
		if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker)) { dimensions = [image.readUInt16BE(offset + 7), image.readUInt16BE(offset + 5)]; break; }
		if (marker === 216 || marker === 217) { offset += 2; continue; }
		const length = image.readUInt16BE(offset + 2);
		if (length < 2) break;
		offset += 2 + length;
	}
	assert.deepEqual(dimensions, [1200, 1200], `${article.id} cover must be 1200 × 1200`);
}
assert.deepEqual(thursdayFeed.articles[0].blocks.map((b) => b.text.split('\n').length), [2, 4], 'Preserve Fog’s stanzas and six lines');
assert.ok(thursdayFeed.articles.find((a) => a.id === 'solar-forecast').blocks[0].text.includes('equations'));
assert.ok(thursdayFeed.articles.find((a) => a.id === 'retail-sales').rights.notice.includes('CB26-203'));

const december19Date = '2026-12-19';
const december19Feed = JSON.parse(await readFile(path.join('dist', lessonRoot, 'days', `${december19Date}.json`), 'utf8'));
assert.equal(december19Feed.date, december19Date);
assert.equal(december19Feed.articles.length, 20);
assert.equal(december19Feed.articles[0].id, 'ozymandias');
assert.equal(new Set(december19Feed.articles.map((a) => a.id)).size, 20);
for (const article of december19Feed.articles) {
	assert.ok(article.title && article.summary && article.rights?.author && article.rights?.publisher && article.rights?.licenseURL && article.rights?.changes, `${article.id} needs source and rights information`);
	assert.equal(new URL(article.originalURL).protocol, 'https:');
	assert.equal(article.sourceURL, undefined);
	assert.equal(article.readingMode, 'reader');
	assert.ok(Number.isInteger(article.minutes) && article.minutes > 0);
	const text = article.blocks.map((block) => block.text ?? '').join(' ').toLowerCase();
	assert.ok(text.length > 200, `${article.id} needs substantive text`);
	assert.equal(article.questions.length, 5);
	assert.equal(new Set(article.questions.map((q) => q.prompt)).size, 5);
	for (const question of article.questions) {
		assert.equal(question.options.length, 4);
		assert.equal(new Set(question.options).size, 4);
		assert.ok(Number.isInteger(question.correctIndex) && question.correctIndex >= 0 && question.correctIndex < 4);
		assert.ok(text.includes(question.options[question.correctIndex].toLowerCase()), `${article.id} answer is absent from the reading`);
	}
	const cover = new URL(article.thumbnail);
	assert.equal(cover.origin, 'https://adamthorne.com');
	const image = await readFile(path.join('dist', decodeURIComponent(cover.pathname.slice(1))));
	assert.deepEqual([...image.subarray(0, 3)], [255, 216, 255]);
	let dimensions;
	for (let offset = 2; offset + 9 < image.length;) {
		if (image[offset] !== 255) { offset += 1; continue; }
		const marker = image[offset + 1];
		if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker)) { dimensions = [image.readUInt16BE(offset + 7), image.readUInt16BE(offset + 5)]; break; }
		if (marker === 216 || marker === 217) { offset += 2; continue; }
		const length = image.readUInt16BE(offset + 2);
		if (length < 2) break;
		offset += 2 + length;
	}
	assert.deepEqual(dimensions, [1200, 1200], `${article.id} cover must be 1200 × 1200`);
}
assert.equal(december19Feed.articles[0].blocks[0].text.split('\n').length, 14, 'Preserve the 1819 sonnet’s fourteen lines');
assert.ok(december19Feed.articles.find((a) => a.id === 'regime-forecast').blocks[0].text.includes('Equation-heavy'));
assert.ok(december19Feed.articles.find((a) => a.id === 'retail-volumes').summary.includes('quantity'));

const december20Date = '2026-12-20';
const december20Feed = JSON.parse(await readFile(path.join('dist', lessonRoot, 'days', `${december20Date}.json`), 'utf8'));
assert.equal(december20Feed.date, december20Date);
assert.equal(december20Feed.articles.length, 20);
assert.equal(december20Feed.articles[0].id, 'dec20-sky');
for (const field of ['id', 'title', 'originalURL']) assert.equal(new Set(december20Feed.articles.map((a) => a[field])).size, 20);
for (const category of ['Science', 'News / geopolitics', 'Tech / AI', 'Self-improvement', 'Art / humanities']) {
	const group = december20Feed.articles.filter((a) => a.category === category);
	assert.deepEqual(group.map((a) => a.level).sort(), ['deep', 'light', 'standard', 'technical']);
}
for (const article of december20Feed.articles) {
	assert.ok(article.title && article.summary && article.rights?.author && article.rights?.publisher && article.rights?.licenseURL && article.rights?.changes);
	assert.equal(new URL(article.originalURL).protocol, 'https:');
	assert.equal(article.sourceURL, undefined);
	assert.equal(article.readingMode, 'reader');
	assert.ok(Number.isInteger(article.minutes) && article.minutes > 0);
	const body = article.blocks.map((b) => b.text ?? '').join(' ').toLowerCase();
	assert.ok(body.length > 200, `${article.id} needs readable text`);
	assert.equal(article.questions.length, 5);
	assert.equal(new Set(article.questions.map((q) => q.prompt)).size, 5);
	for (const q of article.questions) {
		assert.equal(q.options.length, 4);
		assert.equal(new Set(q.options).size, 4);
		assert.ok(Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < 4);
		assert.ok(body.includes(q.options[q.correctIndex].toLowerCase()), `${article.id}: answer not found in reading`);
	}
	const cover = new URL(article.thumbnail);
	assert.equal(cover.origin, 'https://adamthorne.com');
	const image = await readFile(path.join('dist', decodeURIComponent(cover.pathname.slice(1))));
	assert.deepEqual([...image.subarray(0, 3)], [255, 216, 255]);
	let dimensions;
	for (let offset = 2; offset + 9 < image.length;) {
		if (image[offset] !== 255) { offset += 1; continue; }
		const marker = image[offset + 1];
		if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker)) { dimensions = [image.readUInt16BE(offset + 7), image.readUInt16BE(offset + 5)]; break; }
		if (marker === 216 || marker === 217) { offset += 2; continue; }
		const length = image.readUInt16BE(offset + 2);
		if (length < 2) break;
		offset += 2 + length;
	}
	assert.deepEqual(dimensions, [1200, 1200], `${article.id} cover must be 1200 × 1200`);
}
assert.equal(december20Feed.articles.find((a) => a.id === 'dec20-lamb').blocks[0].text.split('\n').length, 21);
assert.ok(december20Feed.articles.find((a) => a.id === 'dec20-train').rights.changes.includes('excerpt'));

const december21Date = '2026-12-21';
const december21Feed = JSON.parse(await readFile(path.join('dist', lessonRoot, 'days', `${december21Date}.json`), 'utf8'));
assert.equal(december21Feed.date, december21Date);
assert.equal(december21Feed.articles.length, 20);
assert.equal(december21Feed.articles[0].id, 'dec21-seasons');
for (const field of ['id', 'title', 'originalURL']) assert.equal(new Set(december21Feed.articles.map((a) => a[field])).size, 20);
for (const category of ['Science', 'News / geopolitics', 'Tech / AI', 'Self-improvement', 'Art / humanities']) {
	const group = december21Feed.articles.filter((a) => a.category === category);
	assert.deepEqual(group.map((a) => a.level).sort(), ['deep', 'light', 'standard', 'technical']);
}
for (const article of december21Feed.articles) {
	assert.ok(article.title && article.summary && article.rights?.author && article.rights?.publisher && article.rights?.licenseURL && article.rights?.changes);
	assert.equal(new URL(article.originalURL).protocol, 'https:');
	assert.equal(article.sourceURL, undefined);
	assert.equal(article.readingMode, 'reader');
	assert.ok(Number.isInteger(article.minutes) && article.minutes > 0);
	const body = article.blocks.map((b) => b.text ?? '').join(' ').toLowerCase();
	assert.ok(body.length > 200, `${article.id} needs readable text`);
	assert.equal(article.questions.length, 5);
	assert.equal(new Set(article.questions.map((q) => q.prompt)).size, 5);
	for (const q of article.questions) {
		assert.equal(q.options.length, 4);
		assert.equal(new Set(q.options).size, 4);
		assert.ok(Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < 4);
		assert.ok(body.includes(q.options[q.correctIndex].toLowerCase()), `${article.id}: answer not found in reading`);
	}
	const cover = new URL(article.thumbnail);
	assert.equal(cover.origin, 'https://adamthorne.com');
	const image = await readFile(path.join('dist', decodeURIComponent(cover.pathname.slice(1))));
	assert.deepEqual([...image.subarray(0, 3)], [255, 216, 255]);
	let dimensions;
	for (let offset = 2; offset + 9 < image.length;) {
		if (image[offset] !== 255) { offset += 1; continue; }
		const marker = image[offset + 1];
		if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker)) { dimensions = [image.readUInt16BE(offset + 7), image.readUInt16BE(offset + 5)]; break; }
		if (marker === 216 || marker === 217) { offset += 2; continue; }
		const length = image.readUInt16BE(offset + 2);
		if (length < 2) break;
		offset += 2 + length;
	}
	assert.deepEqual(dimensions, [1200, 1200], `${article.id} cover must be 1200 × 1200`);
}
assert.equal(december21Feed.articles.find((a) => a.id === 'dec21-spider').blocks[0].text.split('\n').length, 11);
assert.ok(december21Feed.articles.find((a) => a.id === 'dec21-active').rights.changes.includes('Mathematical derivations'));

const december22Date = '2026-12-22';
const december22Feed = JSON.parse(await readFile(path.join('dist', lessonRoot, 'days', `${december22Date}.json`), 'utf8'));
assert.equal(december22Feed.date, december22Date);
assert.equal(december22Feed.articles.length, 20);
assert.equal(december22Feed.articles[0].id, 'dec22-winter-prints');
for (const field of ['id', 'title', 'originalURL']) assert.equal(new Set(december22Feed.articles.map((a) => a[field])).size, 20);
for (const category of ['Science', 'News / geopolitics', 'Tech / AI', 'Self-improvement', 'Art / humanities']) {
	const group = december22Feed.articles.filter((a) => a.category === category);
	assert.deepEqual(group.map((a) => a.level).sort(), ['deep', 'light', 'standard', 'technical']);
}
for (const article of december22Feed.articles) {
	assert.ok(article.title && article.summary && article.rights?.author && article.rights?.publisher && article.rights?.licenseURL && article.rights?.changes);
	assert.equal(new URL(article.originalURL).protocol, 'https:');
	assert.equal(article.sourceURL, undefined);
	assert.equal(article.readingMode, 'reader');
	assert.ok(Number.isInteger(article.minutes) && article.minutes > 0);
	const body = article.blocks.map((b) => b.text ?? '').join(' ').toLowerCase();
	assert.ok(body.length > 200, `${article.id} needs readable text`);
	assert.equal(article.questions.length, 5);
	assert.equal(new Set(article.questions.map((q) => q.prompt)).size, 5);
	for (const q of article.questions) {
		assert.equal(q.options.length, 4);
		assert.equal(new Set(q.options).size, 4);
		assert.ok(Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < 4);
		assert.ok(body.includes(q.options[q.correctIndex].toLowerCase()), `${article.id}: answer not found in reading`);
	}
	const cover = new URL(article.thumbnail);
	assert.equal(cover.origin, 'https://adamthorne.com');
	const image = await readFile(path.join('dist', decodeURIComponent(cover.pathname.slice(1))));
	assert.deepEqual([...image.subarray(0, 3)], [255, 216, 255]);
	let dimensions;
	for (let offset = 2; offset + 9 < image.length;) {
		if (image[offset] !== 255) { offset += 1; continue; }
		const marker = image[offset + 1];
		if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker)) { dimensions = [image.readUInt16BE(offset + 7), image.readUInt16BE(offset + 5)]; break; }
		if (marker === 216 || marker === 217) { offset += 2; continue; }
		const length = image.readUInt16BE(offset + 2);
		if (length < 2) break;
		offset += 2 + length;
	}
	assert.deepEqual(dimensions, [1200, 1200], `${article.id} cover must be 1200 × 1200`);
}
assert.equal(december22Feed.articles.find((a) => a.id === 'dec22-book-poem').blocks[0].text.split('\n').length, 8);
assert.ok(december22Feed.articles.find((a) => a.id === 'dec22-coral-larvae').rights.changes.includes('did not physiologically bleach'));

const pages = new Map(await Promise.all(routes.map(async (route) => [route, await readFile(path.join('dist', route), 'utf8')])));
const base = 'https://adamthorne.com';
const demoIds = ['digit-canvas', 'completion-canvas', 'encoder-state', 'encoder-values', 'digit-guess', 'digit-confidence', 'digit-alternatives', 'digit-announcement', 'drawing-hint', 'digit-clear', 'digit-example', 'state-editor', 'state-slider', 'state-restore'];

async function checkLink(reference, source) {
	const url = new URL(reference, new URL(source, base));
	if (url.origin !== base) return;
	const route = decodeURIComponent(url.pathname.slice(1)) + (url.pathname.endsWith('/') ? 'index.html' : '');
	await access(path.join('dist', route));
	if (url.hash) {
		const target = await readFile(path.join('dist', route), 'utf8');
		assert.ok(target.includes(`id="${decodeURIComponent(url.hash.slice(1))}"`), `${source} links to a missing anchor: ${reference}`);
	}
}

for (const [route, html] of pages) {
	assert.equal((html.match(/<h1(?:\s|>)/g) ?? []).length, 1, `${route} needs one page heading`);
	const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
	assert.equal(ids.length, new Set(ids).size, `${route} has duplicate IDs`);
	for (const id of demoIds) assert.ok(ids.includes(id), `${route} is missing drawing control ${id}`);
	for (const required of ['Skip to content', 'name="description"', 'rel="canonical"', 'property="og:title"', 'property="og:image"', 'name="twitter:image"', 'name="twitter:card"']) {
		assert.ok(html.includes(required), `${route} is missing ${required}`);
	}
	const previewImage = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
	assert.equal(previewImage, `${base}/portfolio-preview-2026-10.jpg`, `${route} needs the current absolute sharing image URL`);
	await checkLink(previewImage, `/${route}`);
	assert.ok(!/direction-switch|All designs|\/mockup|\/designs|\bLSE\b/i.test(html), `${route} contains preview or confidential content`);
	const scripts = [...html.matchAll(/<script\b([^>]+)>/g)].map((match) => match[1]);
	assert.equal(scripts.length, 2, `${route} must retain both drawing scripts`);
	assert.ok(scripts[0].includes('/scripts/digit-model.js') && scripts[1].includes('/scripts/drawing-demo.js'), 'Load the model before the controller');
	assert.ok(scripts.every((script) => /\bdefer(?:\s|$)/.test(script) && !script.includes('type="module"')), 'Preserve deferred global model loading');
	for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) await checkLink(match[1], `/${route}`);
}

for (const file of files.filter((file) => file.endsWith('.css'))) {
	const css = await readFile(path.join('dist', file), 'utf8');
	for (const match of css.matchAll(/url\(\s*['"]?([^'"\s)]+)['"]?\s*\)/g)) await checkLink(match[1], `/${file}`);
}

for (const [published, approvedHash] of [
	['scripts/digit-model.js', 'eed2e69f13c15f9f3696d6124de2288355c0d7509bb862b226473353fa8eed0c'],
]) {
	const hash = createHash('sha256').update(await readFile(path.join('dist', published))).digest('hex');
	assert.equal(hash, approvedHash, 'The approved drawing model weights must remain intact');
}
assert.deepEqual(await readFile('dist/scripts/drawing-demo.js'), await readFile('site/public/scripts/drawing-demo.js'), 'Publish the current drawing controller');

const home = pages.get('index.html');
const experience = home.match(/<section id="experience"[\s\S]*?<\/section>/)?.[0];
assert.equal((experience?.match(/<li>/g) ?? []).length, 10, 'Retain all ten experience bullets');
assert.ok(home.includes('Lightshift Energy'), 'Use the supplied employer name');
assert.equal((experience.match(/<details[^>]*\bopen(?:\s|>)/g) ?? []).length, 5, 'Open every experience entry by default');
assert.ok(home.includes('href="https://verazoi.com"'), 'Link to Verazoi');
const obsessions = pages.get('obsessions/index.html');
for (const interest of ['Running', 'Dexter', 'Tyler Childers', 'Darknet Diaries']) assert.ok(obsessions.includes(interest), `Missing personal interest: ${interest}`);
assert.ok(obsessions.includes('https://www.strava.com/athletes/142209134/activity-summary/9fb6c3df8173b7d7711161aa1cb786447bfbd87f'), 'Keep the supplied Strava summary');

console.log('Standalone site verified: three portfolio pages plus the isolated page, working local links, intact demo, and no design previews or private resume.');
