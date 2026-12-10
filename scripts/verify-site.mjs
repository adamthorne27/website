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
assert.deepEqual(files.filter((file) => file.endsWith('.html')).sort(), [...routes, standaloneRoute].sort(), 'Only the approved pages belong in the upload');
assert.deepEqual(files.filter((file) => file.endsWith('.pdf')), ['Adam_Thorne_PINN_Paper.pdf'], 'Do not publish the private resume');
assert.ok(!files.some((file) => /^(mockup|designs|projects)\//.test(file)), 'Design previews must stay outside the upload');

for (const asset of ['favicon.svg', 'robots.txt', 'portfolio-preview-2026-10.jpg', 'scripts/MODEL.txt', 'fonts/bricolage-OFL.txt', 'fonts/plex-mono-OFL.txt']) {
	await access(path.join('dist', asset));
}

const lessonDate = '2026-12-10';
const lessonRoot = 'api/lessons';
const lessonImages = ['strings', 'strings-detail', 'moon', 'moon-detail', 'space', 'space-detail', 'spin', 'spin-detail'];
await access(path.join('dist', 'api', '.htaccess'));
for (const asset of ['index.php', '.htaccess', `days/${lessonDate}.json`, ...lessonImages.map((name) => `images/${name}.png`)]) {
	await access(path.join('dist', lessonRoot, asset));
}

const lessonFeed = JSON.parse(await readFile(path.join('dist', lessonRoot, 'days', `${lessonDate}.json`), 'utf8'));
const answerEvidence = {
	strings: ['timbre', 'third harmonic is 660 hertz', 'stationary points called nodes', 'close to the bridge', 'bridge transfers the string’s vibration'],
	moon: ['different fractions of its sunlit half', 'visible bright portion is growing', 'one quarter of the way', 'during a lunar eclipse', 'about 29.5 days'],
	space: ['background around the mug—and the opening enclosed by its handle—is negative space', 'opening inside the handle', 'legs may be too far apart', 'enclosed or partly enclosed space inside a letter is called a counter', 'more open interior spaces'],
	spin: ['weight pulls downward', 'magnus effect', 'off-center strike creates a turning effect called torque', 'spin axis is mostly vertical', 'usual curve reverses too'],
};
assert.equal(lessonFeed.date, lessonDate, 'The published lesson feed must match its filename');
assert.equal(lessonFeed.articles.length, 4, 'Publish the complete four-story reading list');
assert.equal(new Set(lessonFeed.articles.map((article) => article.id)).size, lessonFeed.articles.length, 'Lesson IDs must be unique');
for (const article of lessonFeed.articles) {
	assert.ok(article.id && article.title && article.summary, 'Each lesson needs an ID, title, and summary');
	assert.ok(Number.isInteger(article.minutes) && article.minutes > 0, 'Each lesson needs a positive integer reading time');
	assert.ok(Array.isArray(article.interests) && article.interests.length > 0, 'Each lesson needs at least one interest');
	assert.ok(article.blocks.some((block) => block.type === 'paragraph' && block.text), 'Each lesson needs a paragraph');
	assert.equal(article.questions.length, 5, 'Each lesson needs exactly five questions');
	assert.equal(new Set(article.questions.map((question) => question.prompt)).size, 5, 'Lesson question prompts must be unique');
	const readingText = article.blocks.map((block) => block.text ?? block.caption ?? '').join(' ');
	const normalizedText = readingText.toLowerCase().replaceAll('*', '');
	const wordCount = readingText.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
	assert.equal(article.minutes, Math.ceil(wordCount / 200), `${article.id} reading time must use 200 words per minute`);
	assert.equal(answerEvidence[article.id]?.length, 5, `${article.id} needs evidence for every answer`);
	for (const evidence of answerEvidence[article.id]) {
		assert.ok(normalizedText.includes(evidence), `${article.id} answer evidence is missing from the reading: ${evidence}`);
	}
	for (const question of article.questions) {
		assert.ok(question.prompt && question.explanation, 'Each lesson question needs a prompt and explanation');
		assert.ok(question.options.length >= 2 && question.options.length <= 6, 'Each question needs two to six options');
		assert.equal(new Set(question.options).size, question.options.length, 'Question options must be distinct');
		assert.ok(Number.isInteger(question.correctIndex) && question.correctIndex >= 0 && question.correctIndex < question.options.length, 'Question answer index is invalid');
	}
	const imageURLs = [article.thumbnail, ...article.blocks.filter((block) => block.type === 'image').map((block) => block.url)];
	for (const source of imageURLs) {
		const url = new URL(source);
		assert.equal(url.origin, 'https://adamthorne.com', 'Lesson images must use the public HTTPS site');
		await access(path.join('dist', decodeURIComponent(url.pathname.slice(1))));
	}
}
for (const name of lessonImages) {
	const image = await readFile(path.join('dist', lessonRoot, 'images', `${name}.png`));
	assert.deepEqual([...image.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], `${name}.png must be a PNG file`);
}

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
