/** Luminosité des teintes : assez sombre pour que le texte blanc reste lisible sur tous les fonds. */
const LUMA = 26;
const MAX_CHANNEL = 110;
const SATURATION = 1.8;
const HUES = 12;

/** Couleur dominante assombrie, au format « r, g, b ». pixels : RGBA à la suite, comme ImageData.data. */
export function dominantTint(pixels: ArrayLike<number>): string {
  // Une moyenne simple donnerait du gris : on moyenne par famille de teintes, et la plus présente gagne.
  const families = Array.from({ length: HUES }, () => ({ weight: 0, rgb: [0, 0, 0] }));
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const max = Math.max(r, g, b);
    const chroma = max - Math.min(r, g, b);
    let hue = 0;
    if (chroma) {
      if (max === r) hue = ((g - b) / chroma + 6) % 6;
      else if (max === g) hue = (b - r) / chroma + 2;
      else hue = (r - g) / chroma + 4;
    }
    const family = families[Math.floor((hue / 6) * HUES) % HUES];
    const weight = chroma + 1; // + 1 : une image grise garde une teinte grise
    family.weight += weight;
    [r, g, b].forEach((channel, c) => { family.rgb[c] += channel * weight; });
  }
  const { weight, rgb } = families.reduce((best, family) => (family.weight > best.weight ? family : best));
  const average = rgb.map(channel => channel / (weight || 1));
  const gray = (average[0] + average[1] + average[2]) / 3;
  // Assombrie, une couleur paraît grise : on la sature d'abord.
  const color = average.map(channel => Math.max(0, gray + (channel - gray) * SATURATION));
  const luma = 0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2];
  const scale = Math.min(LUMA / (luma || 1), MAX_CHANNEL / (Math.max(...color) || 1));
  return color.map(channel => Math.round(channel * scale)).join(', ');
}

/** Accorde la vignette, le verre et les menus à l'image. Renvoie de quoi annuler si le fond change entre-temps. */
export function applyTint(url: string): () => void {
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 18;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    document.documentElement.style.setProperty('--tint', dominantTint(data));
  };
  image.src = url;
  return () => { image.onload = null; };
}
