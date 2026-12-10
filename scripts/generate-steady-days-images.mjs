import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const output = new URL('../site/public/api/lessons/images/', import.meta.url);
await mkdir(output, { recursive: true });

const readings = [
	['gravitational-waves', 'SCIENCE · EASY', ['Gravitational', 'waves'], 'science', 'waves'],
	['ocean-currents', 'SCIENCE · MEDIUM', ['Ocean', 'currents'], 'science', 'currents'],
	['ligo', 'SCIENCE · DEEP', ['How LIGO', 'listens'], 'science', 'ligo'],
	['first-gw-detection', 'SCIENCE · TECHNICAL', ['The first', 'detection'], 'science', 'signal'],
	['maersk-fuel', 'NEWS · EASY', ['Fuel costs', 'and shipping'], 'news', 'ship'],
	['china-trade', 'NEWS · MEDIUM', ['Balancing', 'trade'], 'news', 'balance'],
	['shipping-map', 'NEWS · DEEP', ['Shipping’s', 'changing map'], 'news', 'routes'],
	['freight-rates', 'NEWS · TECHNICAL', ['Reading', 'freight rates'], 'news', 'freight'],
	['embedding-space', 'TECH / AI · EASY', ['Inside an', 'embedding space'], 'tech', 'embedding'],
	['product-options', 'TECH / AI · MEDIUM', ['Clear product', 'options'], 'tech', 'options'],
	['rows-backtests', 'TECH / AI · DEEP', ['Messy data', 'into rows'], 'tech', 'rows'],
	['leap-vla', 'TECH / AI · TECHNICAL', ['When a robot', 'looks again'], 'tech', 'robot'],
	['retrieval-practice', 'LEARNING · EASY', ['Practice', 'retrieving'], 'learning', 'retrieval'],
	['interleaving', 'LEARNING · MEDIUM', ['Mix the', 'problem types'], 'learning', 'interleave'],
	['learning-techniques', 'LEARNING · DEEP', ['Which methods', 'hold up?'], 'learning', 'methods'],
	['spacing-effects', 'LEARNING · TECHNICAL', ['Timing', 'your review'], 'learning', 'spacing'],
	['great-wave', 'ART · EASY', ['Hokusai’s', 'Great Wave'], 'art', 'greatwave'],
	['woman-balance', 'ART · MEDIUM', ['Woman Holding', 'a Balance'], 'art', 'vermeer'],
	['japanese-woodcuts', 'ART · DEEP', ['Woodcuts', 'cross borders'], 'art', 'prints'],
	['vermeer-technique', 'ART · TECHNICAL', ['Inside', 'Vermeer’s paint'], 'art', 'layers'],
];

const palettes = {
	science: ['#eaf4ff', '#1459a6', '#2d8ad8', '#0a2342'],
	news: ['#fff0e6', '#b6481d', '#ec7b45', '#3d1d14'],
	tech: ['#e9f7ef', '#147a52', '#4db98b', '#10382b'],
	learning: ['#fff8d9', '#8b6412', '#ddb62f', '#3c2d0b'],
	art: ['#f4edff', '#6d3eb2', '#ad7de0', '#28153f'],
};

function icon(name, primary, accent, ink) {
	const common = `fill="none" stroke="${primary}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"`;
	switch (name) {
	case 'waves': return `<g ${common}><path d="M560 220c70-110 140-110 210 0s140 110 210 0"/><path d="M520 290c95-145 190-145 285 0s190 145 285 0" opacity=".55"/><circle cx="805" cy="255" r="145" stroke="${accent}" opacity=".35"/></g>`;
	case 'currents': return `<g ${common}><path d="M520 190c130-70 260-60 390 20l-45-70m45 70-80 5"/><path d="M1050 330c-150 70-300 55-450-30l40 75m-40-75 85 2"/><path d="M540 255h500" stroke="${accent}" opacity=".45"/></g>`;
	case 'ligo': return `<g ${common}><path d="M650 390V165h330"/><circle cx="650" cy="390" r="28" fill="${accent}" stroke="none"/><path d="M650 250c70-55 140-55 210 0s140 55 210 0" stroke="${accent}"/></g>`;
	case 'signal': return `<g ${common}><path d="M500 270h90l35-105 55 220 55-160 45 90 35-45h275"/><path d="M520 390h500" stroke="${accent}" opacity=".35"/><path d="M560 120v310m120-310v310m120-310v310m120-310v310" stroke="${accent}" opacity=".18"/></g>`;
	case 'ship': return `<g ${common}><path d="M520 325h540l-70 95H615z"/><path d="M650 325V195h230l70 130"/><path d="M695 195v-55h125v55"/><path d="M540 465c70-35 140-35 210 0s140 35 210 0" stroke="${accent}"/></g>`;
	case 'balance': return `<g ${common}><path d="M805 130v300m-170 0h340M640 210h330"/><path d="M680 210l-90 150h180zm250 0-90 150h180z"/><circle cx="805" cy="125" r="22" fill="${accent}" stroke="none"/></g>`;
	case 'routes': return `<g ${common}><circle cx="600" cy="210" r="24" fill="${accent}"/><circle cx="840" cy="155" r="24" fill="${accent}"/><circle cx="1030" cy="335" r="24" fill="${accent}"/><circle cx="680" cy="405" r="24" fill="${accent}"/><path d="M600 210c80-120 160-135 240-55s125 140 190 180M600 210c-30 90 0 155 80 195s220 15 350-70"/></g>`;
	case 'freight': return `<g ${common}><rect x="530" y="170" width="470" height="250" rx="18"/><path d="M530 255h470M650 170v250m120-250v250m120-250v250" stroke="${accent}" opacity=".6"/><path d="M540 465l115-75 105 25 105-130 135-55"/></g>`;
	case 'embedding': return `<g ${common}><circle cx="600" cy="210" r="18" fill="${primary}"/><circle cx="665" cy="260" r="18" fill="${primary}"/><circle cx="620" cy="315" r="18" fill="${primary}"/><circle cx="940" cy="190" r="18" fill="${accent}"/><circle cx="1005" cy="235" r="18" fill="${accent}"/><circle cx="955" cy="300" r="18" fill="${accent}"/><path d="M520 390h560M805 130v330" opacity=".3"/></g>`;
	case 'options': return `<g ${common}><rect x="520" y="150" width="210" height="90" rx="18"/><rect x="520" y="330" width="210" height="90" rx="18"/><rect x="900" y="235" width="210" height="100" rx="18"/><path d="M730 195c100 0 100 90 170 90M730 375c100 0 100-90 170-90"/><circle cx="830" cy="285" r="18" fill="${accent}" stroke="none"/></g>`;
	case 'rows': return `<g ${common}><path d="M510 175h210l55 55v190H510z"/><path d="M720 175v60h55"/><path d="M850 165h250v270H850zM850 240h250M850 315h250M930 165v270M1010 165v270" stroke="${accent}"/><path d="M785 300h45m-20-25 25 25-25 25"/></g>`;
	case 'robot': return `<g ${common}><rect x="625" y="175" width="350" height="220" rx="45"/><circle cx="725" cy="270" r="38" fill="${accent}" stroke="none"/><circle cx="875" cy="270" r="38" fill="${accent}" stroke="none"/><path d="M800 175v-70m-25 0h50M720 450h160"/><path d="M1030 165v230m-35-35 35 35 35-35" stroke="${accent}"/></g>`;
	case 'retrieval': return `<g ${common}><path d="M600 360c-70-20-100-80-70-135 15-30 45-45 75-45 20-50 95-65 130-20 45-20 100 15 100 65 45 5 70 45 60 85-10 45-50 65-95 60"/><path d="M800 370v75m-45-45 45 45 45-45" stroke="${accent}"/><rect x="900" y="150" width="180" height="255" rx="16"/></g>`;
	case 'interleave': return `<g ${common}><rect x="510" y="150" width="190" height="135" rx="18"/><rect x="700" y="300" width="190" height="135" rx="18"/><rect x="890" y="150" width="190" height="135" rx="18"/><path d="M555 215h100M745 365h100M935 215h100" stroke="${accent}"/><path d="M700 215h190m-95-45 45 45-45 45"/></g>`;
	case 'methods': return `<g ${common}><path d="M540 420V290h90v130m70 0V210h90v210m70 0V145h90v275m70 0V250h90v170"/><path d="M510 420h550" stroke="${accent}"/></g>`;
	case 'spacing': return `<g ${common}><rect x="525" y="155" width="540" height="290" rx="24"/><path d="M525 235h540M655 155v290M785 155v290M915 155v290" opacity=".45"/><circle cx="590" cy="300" r="22" fill="${accent}" stroke="none"/><circle cx="720" cy="355" r="22" fill="${accent}" stroke="none"/><circle cx="980" cy="280" r="22" fill="${accent}" stroke="none"/></g>`;
	case 'greatwave': return `<g ${common}><path d="M500 400c80-210 210-280 350-145 80 80 130 40 205-45-20 170-115 260-285 215-110-30-190-20-270 25"/><path d="M820 430l90-145 100 145z" stroke="${accent}"/><path d="M560 300c60-30 100-15 130 45"/></g>`;
	case 'vermeer': return `<g ${common}><rect x="520" y="120" width="540" height="360" rx="12"/><circle cx="730" cy="230" r="50" fill="${accent}" opacity=".45" stroke="none"/><path d="M730 280l-90 155h180zM850 215v210m-100-110h200m-150 0-45 75h90zm100 0-45 75h90z"/></g>`;
	case 'prints': return `<g ${common}><rect x="510" y="145" width="250" height="310" rx="12"/><rect x="850" y="145" width="250" height="310" rx="12"/><path d="M545 350c45-130 100-165 175-55"/><path d="M885 360c55-120 105-145 180-65" stroke="${accent}"/><path d="M760 300h90m-35-35 35 35-35 35"/></g>`;
	case 'layers': return `<g ${common}><path d="M520 180h560l-70 75H590z" fill="${accent}" opacity=".25"/><path d="M560 275h480l-65 70H625z" fill="${primary}" opacity=".18"/><path d="M600 365h400l-55 65H655z"/><circle cx="930" cy="170" r="60"/><path d="M972 212l90 90"/></g>`;
	default: return '';
	}
}

function escape(text) {
	return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

for (const [id, label, lines, category, art] of readings) {
	const [background, primary, accent, ink] = palettes[category];
	const svg = `
	<svg width="1200" height="675" viewBox="0 0 1200 675" xmlns="http://www.w3.org/2000/svg">
		<rect width="1200" height="675" rx="36" fill="${background}"/>
		<circle cx="1040" cy="90" r="210" fill="${accent}" opacity=".10"/>
		<circle cx="660" cy="625" r="190" fill="${primary}" opacity=".07"/>
		<text x="72" y="90" fill="${primary}" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="700" letter-spacing="3">${escape(label)}</text>
		<text x="72" y="205" fill="${ink}" font-family="Georgia, serif" font-size="58" font-weight="700">${escape(lines[0])}</text>
		<text x="72" y="272" fill="${ink}" font-family="Georgia, serif" font-size="58" font-weight="700">${escape(lines[1])}</text>
		<rect x="72" y="325" width="330" height="8" rx="4" fill="${accent}"/>
		${icon(art, primary, accent, ink)}
		<text x="72" y="600" fill="${ink}" opacity=".62" font-family="Arial, Helvetica, sans-serif" font-size="24">STEADY DAYS · DAILY READING</text>
	</svg>`;
	await sharp(Buffer.from(svg)).png({ compressionLevel: 9, palette: true })
		.toFile(fileURLToPath(new URL(`${id}.png`, output)));
}

console.log(`Generated ${readings.length} Steady Days illustrations.`);
