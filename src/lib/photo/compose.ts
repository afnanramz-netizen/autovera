/*
  Photo mode: turns a still of the 3D view into a picture with a caption.

  The caption is part of the picture, not a layer that can be switched off,
  because the licences of the 3D models ask for their credit wherever the
  model is shown, and a picture of the model is one of those places. It names
  the model, its author and licence, where it came from and what was changed.
  For a share-alike licence (CC BY-SA) it also says that pictures of the
  model are to be shared under the same licence.

  Only the drawing parts need a browser. The text parts (the credit lines,
  how they wrap, the file name) are plain functions and are tested in
  scripts/checks/photo.mjs.
*/

export type PhotoCredit = {
  /** Title the author gave the original model. */
  title: string;
  author: string;
  license: string;
  /** Where the original model can be found. */
  sourceUrl: string;
  /** What AUTOVÉRA changed, as the licence asks it to say. */
  changes: string;
  /** True for a share-alike licence (CC BY-SA). */
  shareAlike: boolean;
};

export type PhotoInfo = {
  /** What the 3D model really shows, e.g. "Porsche 911 Carrera 4S". */
  name: string;
  /** A second line: the choices made in the Configurator, or the page's name. */
  subtitle: string;
  credit: PhotoCredit;
};

const NOT_FOR_SALE =
  "Made on AUTOVÉRA, a demonstration site. Nothing shown is for sale.";

/** "sketchfab.com/3d-models/...", without "https://". */
const shortUrl = (url: string) =>
  url.replace(/^https?:\/\//, "").replace(/\/$/, "");

/** The lines printed at the foot of every photo, before they are wrapped. */
export function creditLines(credit: PhotoCredit): string[] {
  return [
    `3D model “${credit.title}” by ${credit.author}, ${credit.license}.`,
    `Source: ${shortUrl(credit.sourceUrl)}`,
    `Changes made: ${credit.changes}`,
    ...(credit.shareAlike
      ? [
          `${credit.license} is a share-alike licence: pictures of this model are to be shared under the same licence.`,
        ]
      : []),
    NOT_FOR_SALE,
  ];
}

/**
 * Breaks a text into lines no wider than `maxWidth`, as `measure` sees it.
 * A single word wider than a line is broken inside the word (web addresses
 * have no spaces). Every line has at least one character, so it always ends.
 */
export function wrapText(
  measure: (text: string) => number,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (measure(candidate) <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line) {
      lines.push(line);
      line = "";
    }
    let rest = word;
    while (measure(rest) > maxWidth && rest.length > 1) {
      let cut = rest.length - 1;
      while (cut > 1 && measure(rest.slice(0, cut)) > maxWidth) cut -= 1;
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    line = rest;
  }
  if (line) lines.push(line);
  return lines;
}

/** "autovera-porsche-911-carrera-4s.png" */
export function photoFileName(name: string) {
  const slug = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `autovera-${slug || "car"}.png`;
}

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

const INK = "#f5f5f2";
const MUTED = "#9299a3";
const GOLD = "#c6a66b";
const BAND = "#0b0c0f";

/**
 * Puts a still of the 3D view on the studio's dark backdrop and adds the
 * caption under it. The still comes from `ExplorerApi.capture`.
 */
export async function composePhoto(
  still: HTMLCanvasElement,
  info: PhotoInfo,
): Promise<Blob> {
  // The site's own typefaces. They are already loaded for the page.
  const root = getComputedStyle(document.documentElement);
  const serif =
    root.getPropertyValue("--font-serif").trim() ||
    'Georgia, "Times New Roman", serif';
  const sans =
    root.getPropertyValue("--font-sans").trim() || "system-ui, sans-serif";
  try {
    await Promise.all([
      document.fonts.load(`300 40px ${serif}`),
      document.fonts.load(`400 40px ${serif}`),
      document.fonts.load(`400 20px ${sans}`),
    ]);
  } catch {
    // Fall back to the fonts the browser has: the caption is still complete.
  }

  const width = still.width;
  const pictureHeight = still.height;
  const margin = Math.round(width * 0.04);
  const nameSize = clamp(Math.round(width / 26), 22, 64);
  const subtitleSize = clamp(Math.round(nameSize * 0.46), 12, 28);
  const creditSize = clamp(Math.round(width / 72), 11, 22);
  const wordSize = clamp(Math.round(nameSize * 0.5), 12, 32);
  const textWidth = width - margin * 2;

  const scratch = document.createElement("canvas").getContext("2d");
  if (!scratch) throw new Error("This browser cannot draw the picture.");
  const measure = (font: string) => (text: string) => {
    scratch.font = font;
    return scratch.measureText(text).width;
  };

  const subtitleFont = `500 ${subtitleSize}px ${sans}`;
  const creditFont = `400 ${creditSize}px ${sans}`;
  const subtitleLines = wrapText(
    measure(subtitleFont),
    info.subtitle,
    textWidth,
  ).slice(0, 2);
  const creditWrapped = creditLines(info.credit).flatMap((line) =>
    wrapText(measure(creditFont), line, textWidth),
  );

  const subtitleLeading = Math.round(subtitleSize * 1.45);
  const creditLeading = Math.round(creditSize * 1.5);
  const nameBlock = Math.round(nameSize * 1.1);
  const gap = Math.round(margin * 0.6);
  const bandHeight =
    margin +
    nameBlock +
    subtitleLines.length * subtitleLeading +
    gap +
    creditWrapped.length * creditLeading +
    margin;

  const out = document.createElement("canvas");
  out.width = width;
  out.height = pictureHeight + bandHeight;
  const context = out.getContext("2d");
  if (!context) throw new Error("This browser cannot draw the picture.");

  // The studio's dark room, with its pool of light under the car.
  const room = context.createLinearGradient(0, 0, 0, pictureHeight);
  room.addColorStop(0, "#08090a");
  room.addColorStop(0.6, "#0d0e11");
  room.addColorStop(1, "#08090a");
  context.fillStyle = room;
  context.fillRect(0, 0, width, pictureHeight);
  context.save();
  context.translate(width / 2, pictureHeight * 0.66);
  context.scale(1, 0.55);
  const pool = context.createRadialGradient(0, 0, 0, 0, 0, width * 0.55);
  pool.addColorStop(0, "rgba(86, 92, 104, 0.32)");
  pool.addColorStop(1, "rgba(18, 20, 22, 0)");
  context.fillStyle = pool;
  context.fillRect(-width, -width, width * 2, width * 2);
  context.restore();

  context.drawImage(still, 0, 0);

  // The caption band.
  context.fillStyle = BAND;
  context.fillRect(0, pictureHeight, width, bandHeight);
  context.fillStyle = GOLD;
  context.fillRect(
    0,
    pictureHeight,
    width,
    Math.max(2, Math.round(width / 800)),
  );

  context.textBaseline = "alphabetic";

  // Where the next line of the band starts, from the top of the band.
  let top = pictureHeight + margin;

  // The wordmark, on the right.
  context.textAlign = "right";
  context.font = `400 ${wordSize}px ${serif}`;
  const spaced = context as unknown as { letterSpacing?: string };
  spaced.letterSpacing = `${Math.round(wordSize * 0.28)}px`;
  context.fillStyle = GOLD;
  const wordmark = "AUTOVÉRA";
  const wordWidth = context.measureText(wordmark).width;
  context.fillText(wordmark, width - margin, top + nameSize * 0.8);
  spaced.letterSpacing = "0px";

  // The car's name, shrunk if it would run into the wordmark.
  context.textAlign = "left";
  let size = nameSize;
  const nameRoom = width - margin * 3 - wordWidth;
  context.font = `300 ${size}px ${serif}`;
  while (size > 14 && context.measureText(info.name).width > nameRoom) {
    size -= 1;
    context.font = `300 ${size}px ${serif}`;
  }
  context.fillStyle = INK;
  context.fillText(info.name, margin, top + nameSize * 0.8);
  top += nameBlock;

  context.font = subtitleFont;
  context.fillStyle = GOLD;
  for (const line of subtitleLines) {
    context.fillText(line, margin, top + subtitleSize);
    top += subtitleLeading;
  }
  top += gap;

  context.font = creditFont;
  context.fillStyle = MUTED;
  for (const line of creditWrapped) {
    context.fillText(line, margin, top + creditSize);
    top += creditLeading;
  }

  return new Promise<Blob>((resolve, reject) => {
    out.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error("The picture could not be made.")),
      "image/png",
    );
  });
}

/** Hands a file to the visitor's browser to save. */
export function saveBlob(blob: Blob, fileName: string) {
  const address = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = address;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser time to start the download before the address goes.
  window.setTimeout(() => URL.revokeObjectURL(address), 10_000);
}
