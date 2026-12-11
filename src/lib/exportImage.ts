/**
 * Draws a tier list onto a canvas and returns it as a PNG, entirely in the browser.
 * Everything is drawn by hand (no DOM screenshot), so the result looks the same everywhere.
 */
import {
	champion,
	matches,
	roundCount,
	roundName,
	type Picks,
	type Slot
} from "./bracket";
import { imageUrl } from "./images";
import {
	champion as kothChampion,
	reigns,
	type KothState,
	type KothTake
} from "./koth";
import { textOn } from "./tiers";
import type { Placements, TemplateItem, Tier } from "./types";

/** What a page header needs to show "Share" for a ranking that isn't saved yet. */
export interface ShareTarget {
	options: ExportOptions;
	noLinkHint: string;
	/** Sections the picture can leave out (checkboxes in the Share dialog). */
	extras?: ShareExtra[];
	/** False while a tier list still has items left; copying then doesn't save it. */
	done?: boolean;
	save?: ShareSave | null;
}

/** Saves an unsaved ranking before it's shared. `run` resolves to its page, or null if saving failed. */
export interface ShareSave {
	run: () => Promise<string | null>;
	/** Private rankings have no link to copy. */
	link: boolean;
}

export interface ShareExtra {
	label: string;
	on: boolean;
	apply: (options: ExportOptions, on: boolean) => ExportOptions;
}

/** King of the hill's checkboxes: the reign timeline (on) and, if there are any, the hottest takes (off). */
export function kothExtras(hasTakes: boolean): ShareExtra[] {
	const reignsBox: ShareExtra = {
		label: "Reign timeline",
		on: true,
		apply: (o, on) => (o.koth ? { ...o, koth: { ...o.koth, reigns: on } } : o)
	};
	const takesBox: ShareExtra = {
		label: "Hottest takes",
		on: false,
		apply: (o, on) =>
			o.koth && !on ? { ...o, koth: { ...o.koth, takes: null } } : o
	};
	return hasTakes ? [reignsBox, takesBox] : [reignsBox];
}

export interface ExportOptions {
	title: string;
	/** Username shown as "Jacob’s ranking of …"; empty for people who aren't logged in. */
	author: string;
	/** The template it ranks; empty for quick tier lists. */
	templateTitle: string;
	tiers: Tier[];
	placements: Placements;
	items: TemplateItem[];
	/** Shown in the footer, e.g. "hearmeout.page/lists/…" */
	link: string;
	/** Replaces the "Jacob’s ranking of …" line under the title, e.g. "Based on 5 rankings". */
	byline?: string;
	/** Extra section under the board: the items people disagree about most (the verdict). */
	divisive?: DivisiveRow[];
	/** Extra section under the board: where this ranking disagrees most with everyone else. */
	hotTakes?: {
		heading: string;
		/** Shown next to this ranking's tier, e.g. the username */
		who: string;
		rows: HotTakeRow[];
	};
	/** A filled-out tournament bracket: drawn as a bracket instead of tiers. */
	bracket?: { seed: Slot[]; picks: Picks };
	/** A blind ranking: drawn like the blind verdict (podium, then the rest), without averages. */
	blind?: { slots: (string | null)[] };
	/** A blind ranking verdict: a podium for the top three, then the rest, best first. */
	/** Spots are the averages ("#2.4"); empty for a personal ranking. */
	blindVerdict?: {
		/** `caption` replaces "Avg. #2.3" (e.g. "9 crowned" for king of the hill). */
		rows: { item: TemplateItem; spot: string; caption?: string }[];
		/** A table under the podium instead of the rest (king of the hill's leaderboard). */
		table?: {
			title: string;
			columns: string[];
			rows: { item: TemplateItem; values: string[]; top: boolean[] }[];
		};
		/** Title and line for the card under it; "Most divisive" by default. */
		extraTitle?: string;
		extraIntro?: string;
	};
	/** King of the hill: the king, with the reign timeline and the hottest takes if wanted. */
	koth?: { run: KothState; reigns: boolean; takes: KothTake[] | null };
}

export interface HotTakeRow {
	item: TemplateItem;
	/** The tier this ranking put it in. */
	mine: Tier;
	/** Where everyone else's average lands. */
	others: Tier;
	/** True when this ranking rates it higher than everyone else. */
	higher: boolean;
}

export interface DivisiveRow {
	item: TemplateItem;
	/** Votes per tier, top tier first (same order as `tiers`); empty for blind rankings. */
	distribution: number[];
	/** e.g. "3 said S · 2 said D" */
	summary: string;
}

// Layout (in CSS pixels; the canvas is drawn at 2× for sharpness)
const SCALE = 2;
const WIDTH = 1200;
const PAD = 40;
const LABEL_W = 150;
const TILE = 104;
const GAP = 6;
const ROW_PAD = 6;
const ROW_GAP = 4;
const HEADER_H = 112;
const FOOTER_H = 56;
// "Most divisive" section
const DIV_HEAD_H = 76;
const DIV_TILE = 72;
const DIV_ROW_GAP = 12;
const DIV_BAR_H = 22;
// Hot takes section: up to three columns of "top tier · picture · bottom tier", like the page
const HOT_BADGE_MAX_W = 230;
const HOT_BADGE_FONT = 16;
const HOT_BADGE_LINE = 20;
const HOT_BADGE_PAD_X = 10;
const HOT_BADGE_PAD_Y = 6;
const HOT_GAP = 12;
const HOT_ARROW_W = 32;
const HOT_ARROW_H = 40;

// The site's own colours (app.css), so a shared picture looks like the page
const COLORS = {
	bg: "#17181c",
	surface: "#222328",
	tileBg: "#2a2b31",
	line: "#2f3036",
	ink: "#e5e5e5",
	inkSoft: "#9b9ba3"
};

const DISPLAY = '"Bricolage Grotesque Variable", system-ui, sans-serif';
const BODY = '"Inter Variable", system-ui, sans-serif';

/** Loads an item picture through fetch, so a failing image becomes a text tile instead of breaking the export. */
async function loadPicture(path: string | null): Promise<ImageBitmap | null> {
	const url = imageUrl(path);
	if (!url) return null;
	try {
		const res = await fetch(url, { mode: "cors" });
		if (!res.ok) return null;
		return await createImageBitmap(await res.blob());
	} catch {
		return null;
	}
}

/** Splits text into lines that fit `maxWidth` at the current font (breaking only between words). */
function wrap(
	ctx: CanvasRenderingContext2D,
	text: string,
	maxWidth: number
): string[] {
	const lines: string[] = [];
	let line = "";
	for (const word of text.split(/\s+/).filter(Boolean)) {
		const candidate = line ? `${line} ${word}` : word;
		if (line && ctx.measureText(candidate).width > maxWidth) {
			lines.push(line);
			line = word;
		} else {
			line = candidate;
		}
	}
	if (line) lines.push(line);
	return lines;
}

/** Shortens the last allowed line with "…" if there are too many lines. */
function clampLines(
	ctx: CanvasRenderingContext2D,
	lines: string[],
	max: number,
	maxWidth: number
): string[] {
	if (lines.length <= max) return lines;
	const kept = lines.slice(0, max);
	let last = kept[max - 1];
	while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth)
		last = last.slice(0, -1);
	kept[max - 1] = `${last.trimEnd()}…`;
	return kept;
}

/**
 * Picks the largest font size (from `max` down to `min`) at which the text fits the box,
 * wrapping between words. Returns the size and the lines.
 */
function fitText(
	ctx: CanvasRenderingContext2D,
	text: string,
	family: string,
	weight: number,
	box: { w: number; h: number },
	max: number,
	min: number,
	lineHeight = 1.1
) {
	for (let size = max; size >= min; size -= 1) {
		ctx.font = `${weight} ${size}px ${family}`;
		const lines = wrap(ctx, text, box.w);
		const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
		if (widest <= box.w && lines.length * size * lineHeight <= box.h)
			return { size, lines };
	}
	ctx.font = `${weight} ${min}px ${family}`;
	return {
		size: min,
		lines: clampLines(
			ctx,
			wrap(ctx, text, box.w),
			Math.max(1, Math.floor(box.h / (min * lineHeight))),
			box.w
		)
	};
}

function drawLines(
	ctx: CanvasRenderingContext2D,
	lines: string[],
	cx: number,
	cy: number,
	size: number,
	lineHeight = 1.1
) {
	const total = lines.length * size * lineHeight;
	let y = cy - total / 2 + (size * lineHeight) / 2;
	for (const line of lines) {
		ctx.fillText(line, cx, y);
		y += size * lineHeight;
	}
}

/** Draws an item: its picture (cropped to a square) with the full name on a dark strip, or a text tile. */
function drawItem(
	ctx: CanvasRenderingContext2D,
	item: TemplateItem,
	picture: ImageBitmap | null,
	x: number,
	y: number,
	tile = TILE,
	/** Off when the name is written next to the picture anyway */
	nameStrip = true
) {
	ctx.save();
	ctx.beginPath();
	ctx.roundRect(x, y, tile, tile, 10);
	ctx.clip();

	if (picture) {
		// Cover-crop the picture into the square
		const s = Math.min(picture.width, picture.height);
		ctx.drawImage(
			picture,
			(picture.width - s) / 2,
			(picture.height - s) / 2,
			s,
			s,
			x,
			y,
			tile,
			tile
		);

		// Name strip at the bottom: up to 2 lines, full name where it fits
		if (nameStrip) {
			ctx.font = `600 12px ${BODY}`;
			const lines = clampLines(
				ctx,
				wrap(ctx, item.label, tile - 10),
				2,
				tile - 10
			);
			const stripH = lines.length * 14 + 8;
			ctx.fillStyle = "rgba(0, 0, 0, 0.68)";
			ctx.fillRect(x, y + tile - stripH, tile, stripH);
			ctx.fillStyle = "#ffffff";
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";
			lines.forEach((line, i) =>
				ctx.fillText(line, x + tile / 2, y + tile - stripH + 4 + 7 + i * 14)
			);
		}
	} else {
		ctx.fillStyle = COLORS.tileBg;
		ctx.fillRect(x, y, tile, tile);
		ctx.fillStyle = COLORS.ink;
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		const { size, lines } = fitText(
			ctx,
			item.label,
			BODY,
			700,
			{ w: tile - 12, h: tile - 12 },
			16,
			10,
			1.15
		);
		drawLines(ctx, lines, x + tile / 2, y + tile / 2, size, 1.15);
	}
	ctx.restore();
}

/** A tier badge that wraps onto up to 3 lines (like the hot takes on the page). */
function measureBlockBadge(ctx: CanvasRenderingContext2D, tier: Tier) {
	ctx.font = `800 ${HOT_BADGE_FONT}px ${DISPLAY}`;
	const inner = HOT_BADGE_MAX_W - HOT_BADGE_PAD_X * 2;
	const lines = clampLines(ctx, wrap(ctx, tier.label, inner), 3, inner);
	const w =
		Math.max(32, ...lines.map((l) => ctx.measureText(l).width)) +
		HOT_BADGE_PAD_X * 2;
	const h = lines.length * HOT_BADGE_LINE + HOT_BADGE_PAD_Y * 2;
	return { lines, w: Math.min(w, HOT_BADGE_MAX_W), h };
}

/** Draws a block badge centred on `cx`, with its top at `y`. */
function drawBlockBadge(
	ctx: CanvasRenderingContext2D,
	tier: Tier,
	cx: number,
	y: number
) {
	const { lines, w, h } = measureBlockBadge(ctx, tier);
	const x = cx - w / 2;
	ctx.fillStyle = tier.color;
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, 7);
	ctx.fill();
	ctx.fillStyle = textOn(tier.color);
	ctx.font = `800 ${HOT_BADGE_FONT}px ${DISPLAY}`;
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	lines.forEach((line, i) =>
		ctx.fillText(
			line,
			cx,
			y + HOT_BADGE_PAD_Y + HOT_BADGE_LINE / 2 + i * HOT_BADGE_LINE + 1
		)
	);
	return { x, w, h };
}

/** The wide block arrow from the page, pointing up or down. */
function drawArrow(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	up: boolean
) {
	ctx.save();
	ctx.translate(x, y);
	if (!up) {
		ctx.translate(HOT_ARROW_W, HOT_ARROW_H);
		ctx.rotate(Math.PI);
	}
	ctx.scale(HOT_ARROW_W / 32, HOT_ARROW_H / 40);
	ctx.beginPath();
	ctx.moveTo(16, 2);
	ctx.lineTo(30, 18);
	ctx.lineTo(22, 18);
	ctx.lineTo(22, 38);
	ctx.lineTo(10, 38);
	ctx.lineTo(10, 18);
	ctx.lineTo(2, 18);
	ctx.closePath();
	ctx.fillStyle = COLORS.inkSoft;
	ctx.strokeStyle = COLORS.inkSoft;
	ctx.lineWidth = 2;
	ctx.lineJoin = "round";
	ctx.fill();
	ctx.stroke();
	ctx.restore();
}

/** One bar split into tier-coloured parts by how many people picked each tier. */
function drawVoteBar(
	ctx: CanvasRenderingContext2D,
	tiers: Tier[],
	distribution: number[],
	x: number,
	y: number,
	w: number,
	h: number
) {
	const total = distribution.reduce((a, b) => a + b, 0);
	if (!total) return;
	ctx.save();
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, h / 2);
	ctx.clip();
	ctx.fillStyle = COLORS.tileBg;
	ctx.fillRect(x, y, w, h);
	let cx = x;
	distribution.forEach((count, i) => {
		if (!count) return;
		const part = (count / total) * w;
		const tier = tiers[i];
		ctx.fillStyle = tier.color;
		ctx.fillRect(cx, y, part, h);
		// Write the tier name in the part when there's room for it
		ctx.font = `700 12px ${BODY}`;
		const text = count > 1 ? `${tier.label} ×${count}` : tier.label;
		if (ctx.measureText(text).width + 10 <= part) {
			ctx.fillStyle = textOn(tier.color);
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";
			ctx.fillText(text, cx + part / 2, y + h / 2 + 1);
		}
		cx += part;
	});
	ctx.restore();
}

function drawLogo(ctx: CanvasRenderingContext2D, x: number, y: number) {
	const bars: [number, string][] = [
		[26, "#ff7f7f"],
		[19, "#ffbf7f"],
		[13, "#ffdf7f"]
	];
	bars.forEach(([w, color], i) => {
		ctx.fillStyle = color;
		ctx.beginPath();
		ctx.roundRect(x, y + i * 8, w, 6, 3);
		ctx.fill();
	});
}

/** Title, "Glaxer's ranking of …" and the Hear Me Out logo, across the top. */
function drawHeader(
	ctx: CanvasRenderingContext2D,
	opts: ExportOptions,
	width: number
) {
	const noun = opts.bracket
		? "bracket"
		: opts.blind
			? "blind ranking"
			: opts.koth
				? "king of the hill"
				: "ranking";
	ctx.textAlign = "left";
	ctx.textBaseline = "alphabetic";
	ctx.fillStyle = COLORS.ink;
	const title = fitText(
		ctx,
		opts.title,
		DISPLAY,
		800,
		{ w: width - PAD * 2 - 220, h: 56 },
		48,
		26,
		1.05
	);
	ctx.font = `800 ${title.size}px ${DISPLAY}`;
	ctx.fillText(
		title.lines[0] + (title.lines.length > 1 ? "…" : ""),
		PAD,
		PAD + title.size
	);
	ctx.font = `500 20px ${BODY}`;
	ctx.fillStyle = COLORS.inkSoft;
	const byline =
		opts.byline ??
		(opts.templateTitle
			? opts.author
				? `${opts.author}’s ${noun} of ${opts.templateTitle}`
				: `A ${noun} of ${opts.templateTitle}`
			: opts.author
				? `By ${opts.author}`
				: "");
	if (byline) ctx.fillText(byline, PAD, PAD + title.size + 34);

	drawLogo(ctx, width - PAD - 190, PAD + 6);
	ctx.font = `800 26px ${DISPLAY}`;
	ctx.fillStyle = COLORS.ink;
	ctx.fillText("Hear Me Out", width - PAD - 155, PAD + 29);
}

/** Cuts text to fit `width` with "…", in the current font. */
function ellipsize(
	ctx: CanvasRenderingContext2D,
	text: string,
	width: number
): string {
	if (ctx.measureText(text).width <= width) return text;
	let cut = text;
	while (cut && ctx.measureText(cut + "…").width > width)
		cut = cut.slice(0, -1);
	return cut.trimEnd() + "…";
}

/** "Made with Hear Me Out · link" along the bottom. */
function drawFooter(
	ctx: CanvasRenderingContext2D,
	opts: ExportOptions,
	y: number
) {
	ctx.textAlign = "left";
	ctx.textBaseline = "middle";
	ctx.font = `500 15px ${BODY}`;
	ctx.fillStyle = COLORS.inkSoft;
	ctx.fillText(`Made with Hear Me Out · ${opts.link}`, PAD, y);
}

/** Draws a picture cover-cropped into a rounded box. */
function drawCover(
	ctx: CanvasRenderingContext2D,
	picture: ImageBitmap,
	x: number,
	y: number,
	w: number,
	h: number,
	radius: number
) {
	const scale = Math.max(w / picture.width, h / picture.height);
	const sw = w / scale;
	const sh = h / scale;
	ctx.save();
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, radius);
	ctx.clip();
	ctx.drawImage(
		picture,
		(picture.width - sw) / 2,
		(picture.height - sh) / 2,
		sw,
		sh,
		x,
		y,
		w,
		h
	);
	ctx.restore();
}

function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
	return new Promise((resolve, reject) =>
		canvas.toBlob(
			(b) => (b ? resolve(b) : reject(new Error("Could not create the image"))),
			"image/png"
		)
	);
}

// Bracket picture: one column per round, each match centred between the two it came from
const B_COL_W = 220;
const B_COL_GAP = 32;
const B_ROW_H = 30;
const B_MATCH_PAD = 4;
const B_MATCH_H = B_ROW_H * 2 + B_MATCH_PAD * 2 + 2;
const B_MATCH_GAP = 12;
const B_HEAD_H = 34;
const B_CHAMP_W = 180;
const B_CHAMP_IMG_H = 270;

async function renderBracketImage(
	opts: ExportOptions,
	seed: Slot[],
	picks: Picks
): Promise<Blob> {
	await Promise.all([
		document.fonts.load(`800 40px ${DISPLAY}`),
		document.fonts.load(`700 14px ${BODY}`),
		document.fonts.load(`500 14px ${BODY}`)
	]).catch(() => undefined);

	const byId = new Map(opts.items.map((i) => [i.id, i]));
	const size = seed.length;
	const rounds = roundCount(size);
	const all = matches(seed, picks);
	const winnerId = champion(picks);
	const winner = winnerId ? byId.get(winnerId) : null;

	// Pictures: small thumbnails for the bracket, the large one for the champion
	const ids = [...new Set(seed.filter((s): s is string => !!s))];
	const thumbs = new Map(
		await Promise.all(
			ids.map(
				async (id) =>
					[id, await loadPicture(byId.get(id)?.image_path ?? null)] as const
			)
		)
	);
	const champPicture = winner
		? await loadPicture(winner.full_image_path ?? winner.image_path)
		: null;

	const firstRound = size / 2;
	const boardH = firstRound * (B_MATCH_H + B_MATCH_GAP) - B_MATCH_GAP;
	const champH = B_CHAMP_IMG_H + 60;
	const bodyH = B_HEAD_H + Math.max(boardH, champH);
	const width = Math.max(
		WIDTH,
		PAD * 2 + rounds * (B_COL_W + B_COL_GAP) + B_CHAMP_W
	);
	const height = PAD + HEADER_H + bodyH + FOOTER_H + PAD / 2;

	const canvas = document.createElement("canvas");
	canvas.width = width * SCALE;
	canvas.height = Math.ceil(height * SCALE);
	const ctx = canvas.getContext("2d")!;
	ctx.scale(SCALE, SCALE);
	ctx.fillStyle = COLORS.bg;
	ctx.fillRect(0, 0, width, height);
	drawHeader(ctx, opts, width);

	const top = PAD + HEADER_H;
	const boardTop = top + B_HEAD_H + Math.max(0, (champH - boardH) / 2);
	const colX = (r: number) => PAD + r * (B_COL_W + B_COL_GAP);

	// Where each match's centre is: round 1 stacked, later rounds between their two matches
	const centres: number[][] = [];
	for (let r = 0; r < rounds; r++) {
		const count = size / 2 ** (r + 1);
		centres[r] = Array.from({ length: count }, (_, n) =>
			r === 0
				? boardTop + n * (B_MATCH_H + B_MATCH_GAP) + B_MATCH_H / 2
				: (centres[r - 1][2 * n] + centres[r - 1][2 * n + 1]) / 2
		);
	}

	// Round names
	ctx.textAlign = "left";
	ctx.textBaseline = "alphabetic";
	ctx.font = `700 14px ${BODY}`;
	ctx.fillStyle = COLORS.inkSoft;
	for (let r = 0; r < rounds; r++)
		ctx.fillText(roundName(size, r).toUpperCase(), colX(r), top + 18);
	ctx.fillText("CHAMPION", colX(rounds), top + 18);

	// Lines joining each pair of matches to the match they lead to
	ctx.strokeStyle = "#3a3b42";
	ctx.lineWidth = 2;
	for (let r = 1; r < rounds; r++) {
		centres[r].forEach((cy, n) => {
			const fromX = colX(r - 1) + B_COL_W;
			const midX = fromX + B_COL_GAP / 2;
			const [a, b] = [centres[r - 1][2 * n], centres[r - 1][2 * n + 1]];
			ctx.beginPath();
			ctx.moveTo(fromX, a);
			ctx.lineTo(midX, a);
			ctx.lineTo(midX, b);
			ctx.lineTo(fromX, b);
			ctx.moveTo(midX, cy);
			ctx.lineTo(colX(r), cy);
			ctx.stroke();
		});
	}
	// Final -> champion
	const finalY = centres[rounds - 1][0];
	ctx.beginPath();
	ctx.moveTo(colX(rounds - 1) + B_COL_W, finalY);
	ctx.lineTo(colX(rounds), finalY);
	ctx.stroke();

	// The matches
	const entrant = (
		id: string | null,
		x: number,
		y: number,
		won: boolean,
		lost: boolean,
		bye: boolean
	) => {
		const item = id ? byId.get(id) : null;
		ctx.save();
		if (won) {
			ctx.fillStyle = COLORS.tileBg;
			ctx.beginPath();
			ctx.roundRect(x, y, B_COL_W - B_MATCH_PAD * 2, B_ROW_H, 6);
			ctx.fill();
		}
		if (lost) ctx.globalAlpha = 0.45;
		let textX = x + 6;
		const picture = id ? thumbs.get(id) : null;
		if (picture) {
			drawCover(ctx, picture, x + 3, y + 3, B_ROW_H - 6, B_ROW_H - 6, 4);
			textX = x + B_ROW_H + 4;
		}
		ctx.textAlign = "left";
		ctx.textBaseline = "middle";
		ctx.font = `${won ? 700 : 500} 14px ${BODY}`;
		ctx.fillStyle = item ? COLORS.ink : COLORS.inkSoft;
		const label = item ? item.label : bye ? "Bye" : "—";
		const maxW = x + B_COL_W - B_MATCH_PAD * 2 - 6 - textX;
		ctx.fillText(clampLines(ctx, [label], 1, maxW)[0], textX, y + B_ROW_H / 2);
		ctx.restore();
	};
	for (const m of all) {
		const x = colX(m.round);
		const y = centres[m.round][m.number] - B_MATCH_H / 2;
		ctx.fillStyle = COLORS.surface;
		ctx.strokeStyle = COLORS.line;
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.roundRect(x, y, B_COL_W, B_MATCH_H, 8);
		ctx.fill();
		ctx.stroke();
		const decided = !!m.winner && !m.bye;
		entrant(
			m.a,
			x + B_MATCH_PAD,
			y + B_MATCH_PAD,
			decided && m.winner === m.a,
			decided && m.winner !== m.a,
			m.bye
		);
		entrant(
			m.b,
			x + B_MATCH_PAD,
			y + B_MATCH_PAD + B_ROW_H + 2,
			decided && m.winner === m.b,
			decided && m.winner !== m.b,
			m.bye
		);
	}

	// The champion: big portrait picture with the name and a trophy
	const cx = colX(rounds);
	const cardY = finalY - champH / 2;
	ctx.fillStyle = COLORS.surface;
	ctx.strokeStyle = COLORS.line;
	ctx.beginPath();
	ctx.roundRect(cx, cardY, B_CHAMP_W, champH, 12);
	ctx.fill();
	ctx.stroke();
	const imgX = cx + 12;
	const imgW = B_CHAMP_W - 24;
	if (champPicture) {
		drawCover(ctx, champPicture, imgX, cardY + 12, imgW, B_CHAMP_IMG_H - 12, 8);
	} else {
		ctx.fillStyle = COLORS.tileBg;
		ctx.beginPath();
		ctx.roundRect(imgX, cardY + 12, imgW, B_CHAMP_IMG_H - 12, 8);
		ctx.fill();
		ctx.fillStyle = COLORS.ink;
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		if (winner) {
			const t = fitText(
				ctx,
				winner.label,
				DISPLAY,
				800,
				{ w: imgW - 16, h: B_CHAMP_IMG_H - 40 },
				30,
				14,
				1.1
			);
			drawLines(
				ctx,
				t.lines,
				imgX + imgW / 2,
				cardY + 12 + (B_CHAMP_IMG_H - 12) / 2,
				t.size,
				1.1
			);
		}
	}
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.font = `700 15px ${BODY}`;
	ctx.fillStyle = COLORS.ink;
	// The champion's name under the picture: up to 2 lines
	const nameLines = winner
		? clampLines(
				ctx,
				wrap(ctx, `🏆 ${winner.label}`, B_CHAMP_W - 24),
				2,
				B_CHAMP_W - 24
			)
		: ["Not decided yet"];
	drawLines(
		ctx,
		nameLines,
		cx + B_CHAMP_W / 2,
		cardY + B_CHAMP_IMG_H + 26,
		15,
		1.3
	);

	drawFooter(ctx, opts, top + bodyH + FOOTER_H / 2 + 6);
	thumbs.forEach((p) => p?.close());
	champPicture?.close();
	return toPng(canvas);
}

/** Height of the "Most divisive" card of a blind verdict picture, with the gap above it. */
const DIV_CARD_H = 24 + 30 + 26 + 16 + DIV_TILE + 24;
const blindDivisiveH = (count: number) => (count ? 16 + DIV_CARD_H : 0);

/** "Most divisive" for blind verdicts: a card with up to three items side by side, like the page. */
function drawBlindDivisive(
	ctx: CanvasRenderingContext2D,
	rows: DivisiveRow[],
	pictures: Map<string, ImageBitmap | null>,
	top: number,
	width: number,
	title = "Most divisive",
	intro = "The ones people disagree on most."
) {
	const inner = width - PAD * 2;
	const y0 = top + 16;
	ctx.fillStyle = COLORS.surface;
	ctx.beginPath();
	ctx.roundRect(PAD, y0, inner, DIV_CARD_H, 16);
	ctx.fill();
	const x0 = PAD + 24;
	const rowW = inner - 48;
	ctx.textAlign = "left";
	ctx.textBaseline = "alphabetic";
	ctx.fillStyle = COLORS.ink;
	ctx.font = `700 22px ${BODY}`;
	ctx.fillText(title, x0, y0 + 24 + 22, rowW);
	ctx.font = `500 16px ${BODY}`;
	ctx.fillStyle = COLORS.inkSoft;
	ctx.fillText(intro, x0, y0 + 24 + 30 + 18, rowW);
	const y = y0 + 24 + 30 + 26 + 16;
	const colGap = 24;
	const colW = (rowW - colGap * 2) / 3;
	rows.forEach((row, i) => {
		const x = x0 + i * (colW + colGap);
		drawItem(
			ctx,
			row.item,
			pictures.get(row.item.id) ?? null,
			x,
			y,
			DIV_TILE,
			false
		);
		const textX = x + DIV_TILE + 14;
		const textW = colW - DIV_TILE - 14;
		ctx.textAlign = "left";
		ctx.textBaseline = "alphabetic";
		ctx.fillStyle = COLORS.ink;
		ctx.font = `700 19px ${BODY}`;
		ctx.fillText(
			ellipsize(ctx, row.item.label, textW),
			textX,
			y + DIV_TILE / 2 - 4
		);
		ctx.fillStyle = COLORS.inkSoft;
		ctx.font = `500 15px ${BODY}`;
		ctx.fillText(
			ellipsize(ctx, row.summary, textW),
			textX,
			y + DIV_TILE / 2 + 20
		);
	});
}

// Blind verdict picture: laid out like the verdict on the page
const ACCENT = "#f05d5e";
const BADGE = "#14213d";
const POD_PIC = 150;
const POD_STEP = 150;
const POD_STEPS = [1, 0.62, 0.42];
const POD_TEXT_H = 72;
const POD_PAD = 24;
const REST_PIC = 64;
const REST_GAP = 20;
const T_HEAD = 96;
const T_ROW = 56;

async function renderBlindVerdictImage(
	opts: ExportOptions,
	verdict: NonNullable<ExportOptions["blindVerdict"]>
): Promise<Blob> {
	const rows = verdict.rows;
	await Promise.all([
		document.fonts.load(`800 40px ${DISPLAY}`),
		document.fonts.load(`700 22px ${BODY}`),
		document.fonts.load(`500 16px ${BODY}`)
	]).catch(() => undefined);

	const divisive = opts.divisive ?? [];
	const pictures = new Map<string, ImageBitmap | null>();
	await Promise.all(
		[
			...rows.map((r) => r.item),
			...(verdict.table?.rows.map((r) => r.item) ?? []),
			...divisive.map((d) => d.item)
		].map(async (item) => {
			if (!pictures.has(item.id))
				pictures.set(item.id, await loadPicture(item.image_path));
		})
	);

	const width = WIDTH;
	const inner = width - PAD * 2;
	const table = verdict.table;
	const podium = rows.slice(0, 3);
	const rest = table ? [] : rows.slice(3);
	const restRows = Math.ceil(rest.length / 3);
	const top = PAD + HEADER_H;
	const podiumH = POD_PAD + POD_PIC + POD_TEXT_H + POD_STEP;
	const restH = table
		? T_HEAD + table.rows.length * T_ROW + 12
		: restRows
			? POD_PAD * 2 + restRows * REST_PIC + (restRows - 1) * REST_GAP
			: 0;
	const height =
		top +
		podiumH +
		(restH ? 16 + restH : 0) +
		blindDivisiveH(divisive.length) +
		FOOTER_H +
		PAD / 2;

	const canvas = document.createElement("canvas");
	canvas.width = width * SCALE;
	canvas.height = height * SCALE;
	const ctx = canvas.getContext("2d")!;
	ctx.scale(SCALE, SCALE);
	ctx.fillStyle = COLORS.bg;
	ctx.fillRect(0, 0, width, height);
	drawHeader(ctx, opts, width);

	// Podium: second, first, third from left to right, standing on steps
	ctx.save();
	ctx.beginPath();
	ctx.roundRect(PAD, top, inner, podiumH, 16);
	ctx.clip();
	ctx.fillStyle = COLORS.surface;
	ctx.fillRect(PAD, top, inner, podiumH);
	const stepGap = 12;
	const colW = (inner - POD_PAD * 2 - stepGap * 2) / 3;
	const bottom = top + podiumH;
	[1, 0, 2].forEach((place, col) => {
		const row = podium[place];
		if (!row) return;
		const x = PAD + POD_PAD + col * (colW + stepGap);
		const stepH = POD_STEP * POD_STEPS[place];
		const first = place === 0;
		ctx.fillStyle = first ? ACCENT : COLORS.line;
		ctx.beginPath();
		ctx.roundRect(x, bottom - stepH, colW, stepH + 12, [12, 12, 0, 0]);
		ctx.fill();
		ctx.fillStyle = first ? "#17181c" : COLORS.ink;
		ctx.font = `800 40px ${DISPLAY}`;
		ctx.textAlign = "center";
		ctx.textBaseline = "top";
		ctx.fillText(String(place + 1), x + colW / 2, bottom - stepH + 10);
		// Picture, name and average spot above the step
		// Without an average under the name, the picture sits a little lower
		const sub = row.caption ?? (row.spot ? `Avg. ${row.spot}` : "");
		const picY =
			bottom - stepH - (sub ? POD_TEXT_H : POD_TEXT_H - 24) - POD_PIC;
		const picX = x + (colW - POD_PIC) / 2;
		if (first) {
			ctx.fillStyle = ACCENT;
			ctx.beginPath();
			ctx.roundRect(picX - 4, picY - 4, POD_PIC + 8, POD_PIC + 8, 14);
			ctx.fill();
		}
		drawItem(
			ctx,
			row.item,
			pictures.get(row.item.id) ?? null,
			picX,
			picY,
			POD_PIC,
			false
		);
		ctx.textAlign = "center";
		ctx.textBaseline = "alphabetic";
		ctx.fillStyle = COLORS.ink;
		ctx.font = `700 21px ${BODY}`;
		ctx.fillText(
			ellipsize(ctx, row.item.label, colW),
			x + colW / 2,
			picY + POD_PIC + 34
		);
		if (sub) {
			ctx.fillStyle = COLORS.inkSoft;
			ctx.font = `500 17px ${BODY}`;
			ctx.fillText(sub, x + colW / 2, picY + POD_PIC + 58);
		}
	});
	ctx.restore();

	// The rest: three columns, each with its number on the picture's corner
	if (restRows) {
		const y0 = top + podiumH + 16;
		ctx.fillStyle = COLORS.surface;
		ctx.beginPath();
		ctx.roundRect(PAD, y0, inner, restH, 16);
		ctx.fill();
		const restColW = (inner - POD_PAD * 2 - 24 * 2) / 3;
		rest.forEach((row, i) => {
			const x = PAD + POD_PAD + (i % 3) * (restColW + 24);
			const y = y0 + POD_PAD + Math.floor(i / 3) * (REST_PIC + REST_GAP);
			drawItem(
				ctx,
				row.item,
				pictures.get(row.item.id) ?? null,
				x,
				y,
				REST_PIC,
				false
			);
			ctx.fillStyle = BADGE;
			ctx.strokeStyle = COLORS.surface;
			ctx.lineWidth = 3;
			ctx.beginPath();
			ctx.arc(x + 6, y + 6, 14, 0, Math.PI * 2);
			ctx.fill();
			ctx.stroke();
			ctx.fillStyle = COLORS.ink;
			ctx.font = `800 13px ${BODY}`;
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";
			ctx.fillText(String(i + 4), x + 6, y + 7);
			const textX = x + REST_PIC + 14;
			const textW = restColW - REST_PIC - 14;
			ctx.textAlign = "left";
			ctx.textBaseline = "alphabetic";
			ctx.font = `700 19px ${BODY}`;
			// A personal ranking has no average: the name sits in the middle
			const sub = row.caption ?? (row.spot ? `Average spot ${row.spot}` : "");
			ctx.fillText(
				ellipsize(ctx, row.item.label, textW),
				textX,
				y + REST_PIC / 2 + (sub ? -4 : 7)
			);
			if (sub) {
				ctx.fillStyle = COLORS.inkSoft;
				ctx.font = `500 15px ${BODY}`;
				ctx.fillText(ellipsize(ctx, sub, textW), textX, y + REST_PIC / 2 + 20);
			}
		});
	}

	// A table in place of the rest (king of the hill's leaderboard)
	if (table) {
		const y0 = top + podiumH + 16;
		ctx.fillStyle = COLORS.surface;
		ctx.beginPath();
		ctx.roundRect(PAD, y0, inner, restH, 16);
		ctx.fill();
		const left = PAD + 24;
		const right = PAD + inner - 24;
		const colW = 130;
		const colX = (c: number) => right - (table.columns.length - 1 - c) * colW;
		ctx.fillStyle = COLORS.ink;
		ctx.font = `700 22px ${BODY}`;
		ctx.textAlign = "left";
		ctx.textBaseline = "alphabetic";
		ctx.fillText(table.title, left, y0 + 40);
		ctx.fillStyle = COLORS.inkSoft;
		ctx.font = `600 15px ${BODY}`;
		ctx.textAlign = "right";
		table.columns.forEach((label, c) =>
			ctx.fillText(label, colX(c), y0 + 40 + 34)
		);
		table.rows.forEach((row, i) => {
			const y = y0 + T_HEAD + i * T_ROW;
			if (i) {
				ctx.fillStyle = COLORS.line;
				ctx.fillRect(left, y - 1, right - left, 1);
			}
			ctx.textBaseline = "middle";
			ctx.textAlign = "left";
			ctx.fillStyle = COLORS.inkSoft;
			ctx.font = `600 15px ${BODY}`;
			ctx.fillText(String(i + 1), left, y + T_ROW / 2);
			drawItem(
				ctx,
				row.item,
				pictures.get(row.item.id) ?? null,
				left + 30,
				y + (T_ROW - 40) / 2,
				40,
				false
			);
			ctx.fillStyle = COLORS.ink;
			ctx.font = `700 19px ${BODY}`;
			ctx.fillText(
				ellipsize(ctx, row.item.label, colX(0) - colW + 20 - (left + 84)),
				left + 84,
				y + T_ROW / 2
			);
			ctx.textAlign = "right";
			row.values.forEach((value, c) => {
				const top = row.top[c];
				ctx.fillStyle = top ? ACCENT : COLORS.ink;
				ctx.font = `${top ? 800 : 600} 19px ${BODY}`;
				ctx.fillText(value, colX(c), y + T_ROW / 2);
			});
		});
	}

	if (divisive.length)
		drawBlindDivisive(
			ctx,
			divisive,
			pictures,
			top + podiumH + (restH ? 16 + restH : 0),
			width,
			verdict.extraTitle,
			verdict.extraIntro
		);

	drawFooter(ctx, opts, height - PAD / 2 - FOOTER_H / 2 + 6);
	pictures.forEach((p) => p?.close());
	return toPng(canvas);
}

// King of the hill picture: the king, then the reigns and the hottest takes as lists
const K_PIC = 200;
const K_ROW_PIC = 52;
const K_ROW_H = 72;
const K_BEAT = 26;
const K_TAKE_H = 68;
const K_CARD_HEAD = 64;

async function renderKothImage(
	opts: ExportOptions,
	koth: NonNullable<ExportOptions["koth"]>
): Promise<Blob> {
	await Promise.all([
		document.fonts.load(`800 40px ${DISPLAY}`),
		document.fonts.load(`700 22px ${BODY}`),
		document.fonts.load(`500 16px ${BODY}`)
	]).catch(() => undefined);

	const byId = new Map(opts.items.map((i) => [i.id, i]));
	const king = byId.get(kothChampion(koth.run) ?? "");
	const allReigns = reigns(koth.run);
	const list = koth.reigns ? allReigns : [];
	const takes = (koth.takes ?? []).filter(
		(t) => byId.has(t.winner) && byId.has(t.loser)
	);
	const pictures = new Map<string, ImageBitmap | null>();
	const wanted = new Set<string>([
		...(king ? [king.id] : []),
		...list.flatMap((r) => [r.king, ...r.beat]),
		...takes.flatMap((t) => [t.winner, t.loser])
	]);
	await Promise.all(
		[...wanted].map(async (id) =>
			pictures.set(id, await loadPicture(byId.get(id)?.image_path ?? null))
		)
	);

	const width = WIDTH;
	const inner = width - PAD * 2;
	const top = PAD + HEADER_H;
	const champH = K_PIC + 48;
	const reignsH = list.length
		? 16 + K_CARD_HEAD + list.length * K_ROW_H + 12
		: 0;
	const takesH = takes.length
		? 16 + K_CARD_HEAD + takes.length * K_TAKE_H + 12
		: 0;
	const height = top + champH + reignsH + takesH + FOOTER_H + PAD / 2;

	const canvas = document.createElement("canvas");
	canvas.width = width * SCALE;
	canvas.height = height * SCALE;
	const ctx = canvas.getContext("2d")!;
	ctx.scale(SCALE, SCALE);
	ctx.fillStyle = COLORS.bg;
	ctx.fillRect(0, 0, width, height);
	drawHeader(ctx, opts, width);

	const card = (y: number, h: number) => {
		ctx.fillStyle = COLORS.surface;
		ctx.beginPath();
		ctx.roundRect(PAD, y, inner, h, 16);
		ctx.fill();
	};
	const cardTitle = (text: string, y0: number) => {
		ctx.fillStyle = COLORS.ink;
		ctx.font = `800 24px ${DISPLAY}`;
		ctx.textAlign = "left";
		ctx.textBaseline = "alphabetic";
		ctx.fillText(text, PAD + 24, y0 + 42);
	};

	// The king: picture with a coral ring, then the name
	card(top, champH);
	const picX = PAD + 24;
	const picY = top + 24;
	ctx.fillStyle = ACCENT;
	ctx.beginPath();
	ctx.roundRect(picX - 4, picY - 4, K_PIC + 8, K_PIC + 8, 16);
	ctx.fill();
	if (king)
		drawItem(
			ctx,
			king,
			pictures.get(king.id) ?? null,
			picX,
			picY,
			K_PIC,
			false
		);
	const textX = picX + K_PIC + 32;
	const textW = inner - (textX - PAD) - 24;
	ctx.textAlign = "left";
	ctx.textBaseline = "alphabetic";
	ctx.fillStyle = ACCENT;
	ctx.font = `700 22px ${BODY}`;
	ctx.fillText("King of the hill", textX, picY + 50);
	ctx.fillStyle = COLORS.ink;
	const big = fitText(
		ctx,
		king?.label ?? "?",
		DISPLAY,
		800,
		{ w: textW, h: 110 },
		56,
		28,
		1.05
	);
	ctx.font = `800 ${big.size}px ${DISPLAY}`;
	big.lines.forEach((line, i) =>
		ctx.fillText(line, textX, picY + 60 + big.size * (i + 1) * 1.05)
	);
	const last = allReigns.at(-1);
	if (last) {
		ctx.fillStyle = COLORS.inkSoft;
		ctx.font = `500 18px ${BODY}`;
		ctx.fillText(
			last.crownedIn === null
				? "Opened the hill and never lost"
				: `Took the crown in match ${last.crownedIn + 1} and kept it`,
			textX,
			picY + K_PIC - 8
		);
	}

	let y = top + champH;

	// Reign timeline: one row per king, with who it beat as small pictures
	if (list.length) {
		y += 16;
		card(y, reignsH - 16);
		cardTitle("Reign timeline", y);
		const max = Math.max(0, ...list.map((r) => r.beat.length));
		const longest =
			list.filter((r) => r.beat.length === max).length === 1 ? max : -1;
		list.forEach((reign, i) => {
			const rowY = y + K_CARD_HEAD + i * K_ROW_H;
			const isLast = i === list.length - 1;
			if (isLast) {
				ctx.fillStyle = ACCENT;
				ctx.beginPath();
				ctx.roundRect(PAD + 21, rowY - 3, K_ROW_PIC + 6, K_ROW_PIC + 6, 11);
				ctx.fill();
			}
			const item = byId.get(reign.king);
			if (item)
				drawItem(
					ctx,
					item,
					pictures.get(item.id) ?? null,
					PAD + 24,
					rowY,
					K_ROW_PIC,
					false
				);
			const tx = PAD + 24 + K_ROW_PIC + 16;
			ctx.textAlign = "left";
			ctx.textBaseline = "alphabetic";
			ctx.fillStyle = COLORS.ink;
			ctx.font = `700 20px ${BODY}`;
			const label = ellipsize(ctx, item?.label ?? "?", 420);
			ctx.fillText(label, tx, rowY + 22);
			const after = tx + ctx.measureText(label).width + 12;
			const n = reign.beat.length;
			const length =
				reign.crownedIn === null && !n
					? "opened"
					: `${n} ${n === 1 ? "match" : "matches"}${n === longest && longest > 0 ? " · longest" : ""}${isLast ? " · king" : ""}`;
			ctx.font = `500 17px ${BODY}`;
			ctx.fillStyle = isLast ? ACCENT : COLORS.inkSoft;
			ctx.fillText(length, after, rowY + 22);
			reign.beat.slice(0, 24).forEach((id, k) => {
				const beaten = byId.get(id);
				if (beaten)
					drawItem(
						ctx,
						beaten,
						pictures.get(id) ?? null,
						tx + k * (K_BEAT + 4),
						rowY + 30,
						K_BEAT,
						false
					);
			});
		});
		y += reignsH - 16;
	}

	// Hottest takes: winner over loser, with how many agree
	if (takes.length) {
		y += 16;
		card(y, takesH - 16);
		cardTitle(
			opts.author ? `${opts.author}’s hottest takes` : "Hottest takes",
			y
		);
		takes.forEach((take, i) => {
			const rowY = y + K_CARD_HEAD + i * K_TAKE_H;
			const left = PAD + 24;
			const right = PAD + inner - 24;
			const winner = byId.get(take.winner)!;
			const loser = byId.get(take.loser)!;
			ctx.fillStyle = ACCENT;
			ctx.beginPath();
			ctx.roundRect(left - 3, rowY - 3, 50, 50, 10);
			ctx.fill();
			drawItem(
				ctx,
				winner,
				pictures.get(winner.id) ?? null,
				left,
				rowY,
				44,
				false
			);
			drawItem(
				ctx,
				loser,
				pictures.get(loser.id) ?? null,
				right - 44,
				rowY,
				44,
				false
			);
			ctx.textBaseline = "middle";
			ctx.font = `700 19px ${BODY}`;
			ctx.fillStyle = COLORS.ink;
			ctx.textAlign = "left";
			ctx.fillText(ellipsize(ctx, winner.label, 380), left + 58, rowY + 14);
			ctx.textAlign = "right";
			ctx.fillText(ellipsize(ctx, loser.label, 380), right - 58, rowY + 14);
			ctx.font = `600 15px ${BODY}`;
			ctx.fillStyle = COLORS.inkSoft;
			ctx.textAlign = "left";
			ctx.fillText(`#${take.winnerRank} overall`, left + 58, rowY + 36);
			ctx.textAlign = "right";
			ctx.fillStyle = ACCENT;
			ctx.fillText(`#${take.loserRank} overall`, right - 58, rowY + 36);
			ctx.textAlign = "center";
			ctx.font = `700 13px ${BODY}`;
			ctx.fillStyle = COLORS.inkSoft;
			ctx.fillText("OVER", width / 2, rowY + 22);
		});
	}

	drawFooter(ctx, opts, height - PAD / 2 - FOOTER_H / 2 + 6);
	pictures.forEach((p) => p?.close());
	return toPng(canvas);
}

export async function renderTierListImage(opts: ExportOptions): Promise<Blob> {
	if (opts.koth) return renderKothImage(opts, opts.koth);
	if (opts.bracket)
		return renderBracketImage(opts, opts.bracket.seed, opts.bracket.picks);
	if (opts.blindVerdict)
		return renderBlindVerdictImage(opts, opts.blindVerdict);
	// A personal blind ranking: the same podium layout as the verdict, without averages
	if (opts.blind) {
		const byId = new Map(opts.items.map((i) => [i.id, i]));
		return renderBlindVerdictImage(opts, {
			rows: opts.blind.slots.flatMap((id) => {
				const item = id ? byId.get(id) : undefined;
				return item ? [{ item, spot: "" }] : [];
			})
		});
	}
	// Make sure the site's fonts are ready before measuring or drawing text
	await Promise.all([
		document.fonts.load(`800 40px ${DISPLAY}`),
		document.fonts.load(`600 12px ${BODY}`),
		document.fonts.load(`700 16px ${BODY}`),
		document.fonts.load(`500 20px ${BODY}`)
	]).catch(() => undefined);

	const byId = new Map(opts.items.map((i) => [i.id, i]));
	const rows = opts.tiers.map((tier) => ({
		tier,
		ids: (opts.placements[tier.id] ?? []).filter((id) => byId.has(id))
	}));

	// Download all pictures that will be shown, in parallel
	const divisive = (opts.divisive ?? []).filter((d) => byId.has(d.item.id));
	const hotTakes = (opts.hotTakes?.rows ?? []).filter((t) =>
		byId.has(t.item.id)
	);
	const shown = [
		...new Set([
			...rows.flatMap((r) => r.ids),
			...divisive.map((d) => d.item.id),
			...hotTakes.map((t) => t.item.id)
		])
	];
	const pictures = new Map(
		await Promise.all(
			shown.map(
				async (id) => [id, await loadPicture(byId.get(id)!.image_path)] as const
			)
		)
	);

	// Measure: each tier is as tall as its wrapped rows of pictures
	const perLine = Math.max(
		1,
		Math.floor((WIDTH - PAD * 2 - LABEL_W - ROW_PAD * 2 + GAP) / (TILE + GAP))
	);
	const rowHeights = rows.map((r) => {
		const lines = Math.max(1, Math.ceil(r.ids.length / perLine));
		return lines * TILE + (lines - 1) * GAP + ROW_PAD * 2;
	});
	const boardH =
		rowHeights.reduce((a, b) => a + b, 0) + ROW_GAP * (rows.length - 1);
	// Hot takes: the tallest top badge and tallest bottom badge decide the row heights,
	// so all pictures line up (measured on a spare canvas before the real one is made)
	const measure = document.createElement("canvas").getContext("2d")!;
	const hotTopH = Math.max(
		0,
		...hotTakes.map((t) => measureBlockBadge(measure, t.mine).h)
	);
	const hotBottomH = Math.max(
		0,
		...hotTakes.map((t) => measureBlockBadge(measure, t.others).h)
	);
	const hotTakesH = hotTakes.length
		? DIV_HEAD_H + hotTopH + HOT_GAP + TILE + HOT_GAP + hotBottomH + 8
		: 0;

	// Extra sections share one layout: heading, then rows of a picture with text beside it
	const sectionH = (rows: number) =>
		rows ? DIV_HEAD_H + rows * (DIV_TILE + DIV_ROW_GAP) - DIV_ROW_GAP + 8 : 0;
	const height =
		PAD +
		HEADER_H +
		boardH +
		sectionH(divisive.length) +
		hotTakesH +
		FOOTER_H +
		PAD / 2;

	const canvas = document.createElement("canvas");
	canvas.width = WIDTH * SCALE;
	canvas.height = Math.ceil(height * SCALE);
	const ctx = canvas.getContext("2d")!;
	ctx.scale(SCALE, SCALE);

	// Background
	ctx.fillStyle = COLORS.bg;
	ctx.fillRect(0, 0, WIDTH, height);

	drawHeader(ctx, opts, WIDTH);

	// Board
	let y = PAD + HEADER_H;
	rows.forEach((row, i) => {
		const h = rowHeights[i];
		const x = PAD;

		// Row background
		ctx.fillStyle = COLORS.surface;
		ctx.beginPath();
		ctx.roundRect(x, y, WIDTH - PAD * 2, h, 10);
		ctx.fill();

		// Tier label (left side, rounded on the left)
		ctx.save();
		ctx.beginPath();
		ctx.roundRect(x, y, WIDTH - PAD * 2, h, 10);
		ctx.clip();
		ctx.fillStyle = row.tier.color;
		ctx.fillRect(x, y, LABEL_W, h);
		ctx.restore();

		ctx.fillStyle = textOn(row.tier.color);
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		const label = fitText(
			ctx,
			row.tier.label,
			DISPLAY,
			800,
			{ w: LABEL_W - 20, h: h - 16 },
			40,
			12,
			1.05
		);
		drawLines(ctx, label.lines, x + LABEL_W / 2, y + h / 2, label.size, 1.05);

		// Items
		row.ids.forEach((id, n) => {
			const col = n % perLine;
			const line = Math.floor(n / perLine);
			drawItem(
				ctx,
				byId.get(id)!,
				pictures.get(id) ?? null,
				x + LABEL_W + ROW_PAD + col * (TILE + GAP),
				y + ROW_PAD + line * (TILE + GAP)
			);
		});

		y += h + ROW_GAP;
	});

	/** Heading + subheading of an extra section; moves y to where its rows start. */
	const sectionHead = (heading: string, sub: string) => {
		y += 24 - ROW_GAP;
		ctx.textAlign = "left";
		ctx.textBaseline = "alphabetic";
		ctx.fillStyle = COLORS.ink;
		ctx.font = `800 26px ${DISPLAY}`;
		ctx.fillText(heading, PAD, y + 24, WIDTH - PAD * 2);
		ctx.font = `500 16px ${BODY}`;
		ctx.fillStyle = COLORS.inkSoft;
		ctx.fillText(sub, PAD, y + 48, WIDTH - PAD * 2);
		y += DIV_HEAD_H - 16;
	};
	const textX = PAD + DIV_TILE + 16;
	const textW = WIDTH - PAD - textX;
	/** Picture + bold name of one row in an extra section. */
	const rowStart = (item: TemplateItem) => {
		drawItem(ctx, item, pictures.get(item.id) ?? null, PAD, y, DIV_TILE, false);
		ctx.textAlign = "left";
		ctx.textBaseline = "alphabetic";
		ctx.fillStyle = COLORS.ink;
		ctx.font = `700 18px ${BODY}`;
		ctx.fillText(item.label, textX, y + 20, textW);
	};

	// Most divisive (verdict images)
	if (divisive.length) {
		sectionHead("Most divisive", "The items people disagree about most");
		for (const row of divisive) {
			rowStart(row.item);
			ctx.fillStyle = COLORS.inkSoft;
			ctx.font = `500 15px ${BODY}`;
			ctx.fillText(row.summary, textX, y + 42, textW);
			drawVoteBar(
				ctx,
				opts.tiers,
				row.distribution,
				textX,
				y + DIV_TILE - DIV_BAR_H,
				textW,
				DIV_BAR_H
			);
			y += DIV_TILE + DIV_ROW_GAP;
		}
		y += 8 - DIV_ROW_GAP + ROW_GAP;
	}

	// Hot takes (ranking images): columns like the page, "who" tier on top,
	// the picture with an arrow beside it, everyone else's tier below
	if (hotTakes.length && opts.hotTakes) {
		sectionHead(
			opts.hotTakes.heading,
			"Where this ranking disagrees most with everyone else"
		);
		const colW = (WIDTH - PAD * 2) / 3;
		const tileY = y + hotTopH + HOT_GAP;
		const bottomY = tileY + TILE + HOT_GAP;
		hotTakes.forEach((take, i) => {
			// Centre the columns as a group when there are fewer than three
			const offset = ((3 - hotTakes.length) * colW) / 2;
			const cx = PAD + offset + colW * i + colW / 2;

			const top = measureBlockBadge(ctx, take.mine);
			const topBox = drawBlockBadge(
				ctx,
				take.mine,
				cx,
				tileY - HOT_GAP - top.h
			);
			const bottomBox = drawBlockBadge(ctx, take.others, cx, bottomY);

			// "Glaxer" / "Others" hang to the left of the badges, not counted when centring
			ctx.fillStyle = COLORS.inkSoft;
			ctx.font = `500 14px ${BODY}`;
			ctx.textAlign = "right";
			ctx.textBaseline = "middle";
			ctx.fillText(
				opts.hotTakes!.who,
				topBox.x - 8,
				tileY - HOT_GAP - top.h / 2
			);
			ctx.fillText("Others", bottomBox.x - 8, bottomY + bottomBox.h / 2);

			drawItem(
				ctx,
				take.item,
				pictures.get(take.item.id) ?? null,
				cx - TILE / 2,
				tileY
			);
			drawArrow(
				ctx,
				cx + TILE / 2 + 14,
				tileY + (TILE - HOT_ARROW_H) / 2,
				take.higher
			);
		});
		y = bottomY + hotBottomH + 8 + ROW_GAP;
	}

	drawFooter(ctx, opts, y - ROW_GAP + FOOTER_H / 2 + 6);
	pictures.forEach((p) => p?.close());
	return toPng(canvas);
}

/** "Glaxer's Tal!" -> "glaxers-tal.png" */
export function imageFileName(title: string): string {
	const slug = title
		.toLowerCase()
		.replace(/['’]/g, "") // "Glaxer's" -> "glaxers", not "glaxer-s"
		.normalize("NFKD")
		.replace(/[æ]/g, "ae")
		.replace(/[ø]/g, "oe")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 60);
	return `${slug || "tier-list"}.png`;
}
