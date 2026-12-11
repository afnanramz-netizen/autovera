/*
  Pictures the Virtual Showroom paints for itself.

  The showroom downloads no image files. Its floor joints, the glow around
  its lights, the evening sky behind the glass, the AUTOVÉRA lettering on
  the far wall and the name plaques are all drawn here with the browser's
  ordinary 2D drawing tools, once, when the showroom opens. That keeps the
  page light and means there is no artwork with a licence to track.
*/

import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";

function paint(
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) draw(context);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** A repeatable pseudo-random number from 0 to 1, so the floor never changes. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** How many stone slabs one copy of the floor picture holds, each way. */
export const FLOOR_SLABS = 4;

/**
 * Large polished stone slabs: each a slightly different shade, with a hairline
 * joint between them. It is laid over the floor's own colour, so it only
 * darkens: white here means "leave the floor as it is".
 */
export function floorSlabs() {
  const size = 1024;
  const slab = size / FLOOR_SLABS;
  const random = seeded(7);
  const texture = paint(size, size, (context) => {
    for (let row = 0; row < FLOOR_SLABS; row++) {
      for (let column = 0; column < FLOOR_SLABS; column++) {
        const shade = Math.round(214 + random() * 41);
        context.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
        context.fillRect(column * slab, row * slab, slab, slab);
        // A few faint veins, so a slab is not a flat tint.
        context.strokeStyle = "rgba(255, 255, 255, 0.05)";
        context.lineWidth = 1.5;
        for (let vein = 0; vein < 3; vein++) {
          context.beginPath();
          const startX = column * slab + random() * slab;
          const startY = row * slab + random() * slab;
          context.moveTo(startX, startY);
          context.bezierCurveTo(
            startX + (random() - 0.5) * slab,
            startY + (random() - 0.5) * slab,
            startX + (random() - 0.5) * slab,
            startY + (random() - 0.5) * slab,
            startX + (random() - 0.5) * slab * 1.4,
            startY + (random() - 0.5) * slab * 1.4,
          );
          context.stroke();
        }
      }
    }
    context.strokeStyle = "rgba(0, 0, 0, 0.55)";
    context.lineWidth = 2;
    for (let line = 0; line <= FLOOR_SLABS; line++) {
      context.beginPath();
      context.moveTo(line * slab, 0);
      context.lineTo(line * slab, size);
      context.moveTo(0, line * slab);
      context.lineTo(size, line * slab);
      context.stroke();
    }
  });
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 8;
  return texture;
}

/** A round pool of light, brightest in the middle. */
export function glowPool() {
  const size = 256;
  return paint(size, size, (context) => {
    const half = size / 2;
    const gradient = context.createRadialGradient(
      half,
      half,
      0,
      half,
      half,
      half,
    );
    gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
    gradient.addColorStop(0.35, "rgba(255, 255, 255, 0.5)");
    gradient.addColorStop(0.7, "rgba(255, 255, 255, 0.13)");
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  });
}

/**
 * The light a glowing ring throws on the floor around it. `ring` is where
 * the ring sits, as a share of the picture's half-width.
 */
export function glowRing(ring: number) {
  const size = 512;
  return paint(size, size, (context) => {
    const half = size / 2;
    const gradient = context.createRadialGradient(
      half,
      half,
      0,
      half,
      half,
      half,
    );
    gradient.addColorStop(0, "rgba(255, 255, 255, 0)");
    gradient.addColorStop(Math.max(0, ring - 0.12), "rgba(255, 255, 255, 0)");
    gradient.addColorStop(ring - 0.01, "rgba(255, 255, 255, 0.9)");
    gradient.addColorStop(ring + 0.02, "rgba(255, 255, 255, 0.55)");
    gradient.addColorStop(
      Math.min(0.99, ring + 0.2),
      "rgba(255, 255, 255, 0.1)",
    );
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  });
}

/** The soft glow either side of a long strip of light. */
export function glowLine() {
  const width = 64;
  const height = 256;
  return paint(width, height, (context) => {
    const across = context.createLinearGradient(0, 0, 0, height);
    across.addColorStop(0, "rgba(255, 255, 255, 0)");
    across.addColorStop(0.42, "rgba(255, 255, 255, 0.35)");
    across.addColorStop(0.5, "rgba(255, 255, 255, 1)");
    across.addColorStop(0.58, "rgba(255, 255, 255, 0.35)");
    across.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = across;
    context.fillRect(0, 0, width, height);
    // Fade the two ends, so the glow does not stop on a hard edge.
    context.globalCompositeOperation = "destination-in";
    const along = context.createLinearGradient(0, 0, width, 0);
    along.addColorStop(0, "rgba(0, 0, 0, 0)");
    along.addColorStop(0.08, "rgba(0, 0, 0, 1)");
    along.addColorStop(0.92, "rgba(0, 0, 0, 1)");
    along.addColorStop(1, "rgba(0, 0, 0, 0)");
    context.fillStyle = along;
    context.fillRect(0, 0, width, height);
  });
}

/** Light washing up or down a wall: bright along one edge, fading away. */
export function glowWash() {
  const size = 256;
  return paint(8, size, (context) => {
    const gradient = context.createLinearGradient(0, 0, 0, size);
    gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
    gradient.addColorStop(0.18, "rgba(255, 255, 255, 0.5)");
    gradient.addColorStop(0.5, "rgba(255, 255, 255, 0.14)");
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 8, size);
  });
}

/**
 * The view through the glass wall: a deep evening sky over a dark horizon,
 * with a scatter of distant lights. It is a painted backdrop, not a place.
 */
export function eveningSky() {
  const width = 1024;
  const height = 512;
  const random = seeded(23);
  return paint(width, height, (context) => {
    const sky = context.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#04060c");
    sky.addColorStop(0.45, "#0b1424");
    sky.addColorStop(0.66, "#2a2f45");
    sky.addColorStop(0.74, "#6d4f47");
    sky.addColorStop(0.775, "#b07a52");
    sky.addColorStop(0.79, "#0a0b0f");
    sky.addColorStop(1, "#050608");
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);
    // Low hills against the last light.
    context.fillStyle = "#07080b";
    context.beginPath();
    context.moveTo(0, height);
    let ridge = height * 0.775;
    for (let x = 0; x <= width; x += 16) {
      ridge += (random() - 0.5) * 7;
      ridge = Math.max(height * 0.74, Math.min(height * 0.79, ridge));
      context.lineTo(x, ridge);
    }
    context.lineTo(width, height);
    context.closePath();
    context.fill();
    // Distant lights below the ridge.
    for (let light = 0; light < 220; light++) {
      const x = random() * width;
      const y = height * (0.795 + random() * 0.09);
      const warm = random() > 0.3;
      const alpha = 0.25 + random() * 0.6;
      context.fillStyle = warm
        ? `rgba(255, 206, 150, ${alpha})`
        : `rgba(190, 215, 255, ${alpha})`;
      const dot = 0.6 + random() * 1.3;
      context.fillRect(x, y, dot, dot);
    }
  });
}

/** The font families the page already uses, read from its own settings. */
export function pageFonts() {
  const style = getComputedStyle(document.documentElement);
  const serif = style.getPropertyValue("--font-cormorant").trim();
  const sans = style.getPropertyValue("--font-manrope").trim();
  return {
    serif: serif
      ? `${serif}, "Times New Roman", serif`
      : '"Times New Roman", serif',
    sans: sans ? `${sans}, system-ui, sans-serif` : "system-ui, sans-serif",
  };
}

/** Waits until the page's fonts can be drawn. Never fails: it just stops waiting. */
export async function fontsReady(fonts: { serif: string; sans: string }) {
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load(`300 64px ${fonts.serif}`, "AUTOVÉRA"),
        document.fonts.load(`600 24px ${fonts.sans}`, "AUTOVÉRA"),
      ]),
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ]);
  } catch {
    // A browser without the font-loading tools draws with whatever it has.
  }
}

/** Draws text with wide letter spacing, centred on x. */
function spaced(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacing: number,
) {
  const letters = [...text];
  const widths = letters.map((letter) => context.measureText(letter).width);
  const total =
    widths.reduce((sum, width) => sum + width, 0) +
    spacing * (letters.length - 1);
  let cursor = x - total / 2;
  context.textAlign = "left";
  letters.forEach((letter, index) => {
    context.fillText(letter, cursor, y);
    cursor += widths[index] + spacing;
  });
}

/** Width and height of the wordmark picture: it is this many times as wide as tall. */
export const WORDMARK_ASPECT = 4;

/** The AUTOVÉRA lettering for the feature wall, as light on darkness. */
export function wordmark(fonts: { serif: string; sans: string }) {
  const width = 2048;
  const height = width / WORDMARK_ASPECT;
  const texture = paint(width, height, (context) => {
    context.clearRect(0, 0, width, height);
    context.textBaseline = "middle";
    // A soft halo first, then the crisp letters over it.
    context.font = `300 250px ${fonts.serif}`;
    context.shadowColor = "rgba(255, 226, 180, 0.9)";
    context.shadowBlur = 46;
    context.fillStyle = "rgba(255, 244, 226, 1)";
    spaced(context, "AUTOVÉRA", width / 2, height * 0.43, 74);
    context.shadowBlur = 0;
    spaced(context, "AUTOVÉRA", width / 2, height * 0.43, 74);

    context.fillStyle = "rgba(198, 166, 107, 0.95)";
    context.fillRect(width / 2 - 150, height * 0.71, 300, 3);
    context.font = `500 38px ${fonts.sans}`;
    context.fillStyle = "rgba(214, 196, 160, 0.95)";
    spaced(context, "BEYOND THE DRIVE", width / 2, height * 0.84, 22);
  });
  texture.anisotropy = 8;
  return texture;
}

/** Width over height of a plaque picture. */
export const PLAQUE_ASPECT = 1.6;

/**
 * A car's name plaque: the make in small gold capitals, the model beneath
 * it. The text is what the 3D model really shows.
 */
export function plaque(
  brand: string,
  label: string,
  fonts: { serif: string; sans: string },
) {
  const width = 1024;
  const height = width / PLAQUE_ASPECT;
  const texture = paint(width, height, (context) => {
    context.fillStyle = "#0c0d10";
    context.fillRect(0, 0, width, height);
    context.strokeStyle = "rgba(198, 166, 107, 0.55)";
    context.lineWidth = 3;
    context.strokeRect(26, 26, width - 52, height - 52);

    context.textBaseline = "middle";
    context.fillStyle = "#c6a66b";
    context.font = `600 44px ${fonts.sans}`;
    spaced(context, brand.toUpperCase(), width / 2, height * 0.27, 15);

    context.fillStyle = "rgba(198, 166, 107, 0.7)";
    context.fillRect(width / 2 - 60, height * 0.4, 120, 2);

    // The model name, on as many lines as it needs, sized to fit.
    context.fillStyle = "#f5f5f2";
    context.textAlign = "center";
    const maxWidth = width - 150;
    let fontSize = 112;
    let lines: string[] = [];
    for (; fontSize >= 58; fontSize -= 6) {
      context.font = `400 ${fontSize}px ${fonts.serif}`;
      lines = [];
      let line = "";
      for (const word of label.split(" ")) {
        const trial = line ? `${line} ${word}` : word;
        if (context.measureText(trial).width > maxWidth && line) {
          lines.push(line);
          line = word;
        } else {
          line = trial;
        }
      }
      lines.push(line);
      if (lines.length <= 2) break;
    }
    const lineHeight = fontSize * 1.05;
    const middle = height * 0.67;
    lines.slice(0, 3).forEach((text, index) => {
      context.fillText(
        text,
        width / 2,
        middle + (index - (Math.min(lines.length, 3) - 1) / 2) * lineHeight,
        maxWidth,
      );
    });
  });
  texture.anisotropy = 8;
  return texture;
}
