import { getImage } from 'astro:assets';
import { findImage } from './images';

export const HERO_MOBILE_MEDIA = '(max-width: 767px)';
export const HERO_DESKTOP_MEDIA = '(min-width: 768px)';

export interface HeroSource {
  srcset: string;
  src: string;
  width: number;
  height: number;
  sizes: string;
  type: 'image/avif' | 'image/webp';
}

/** One crop in both formats: AVIF first (about half the bytes), WebP as the fallback. */
export interface HeroCrop {
  avif: HeroSource;
  webp: HeroSource;
}

async function encode(file: string, crop: [number, number], widths: number[], format: 'avif' | 'webp'): Promise<HeroSource | null> {
  const img = findImage('photos', file);
  if (!img) return null;
  const usable = widths.filter((w) => w <= img.width);
  if (!usable.length) usable.push(img.width);
  const height = Math.round((Math.max(...usable) * crop[1]) / crop[0]);
  const result = await getImage({
    src: img,
    widths: usable,
    width: Math.max(...usable),
    height,
    fit: 'cover',
    format,
    // Phones have dense screens that hide compression, and the hero decides how fast the page
    // feels there; wide screens show the riders large, without a dark wash, so they get more.
    quality: crop[0] < crop[1] ? (format === 'avif' ? 42 : 64) : format === 'avif' ? 55 : 74,
  });
  return {
    srcset: result.srcSet.attribute,
    src: result.src,
    width: Number(result.attributes.width ?? Math.max(...usable)),
    height: Number(result.attributes.height ?? height),
    sizes: '100vw',
    type: `image/${format}`,
  };
}

async function build(file: string, crop: [number, number], widths: number[]): Promise<HeroCrop | null> {
  const [avif, webp] = await Promise.all([encode(file, crop, widths, 'avif'), encode(file, crop, widths, 'webp')]);
  return avif && webp ? { avif, webp } : null;
}

/**
 * Hero art direction: hero.jpg is cropped 16:9 for desktop, hero-mobile.jpg 4:5 for phones.
 * If only hero.jpg exists it is centre-cropped to 4:5 for phones as well.
 */
export async function heroSources() {
  const desktop = await build('hero.jpg', [16, 9], [960, 1440, 1920, 2560]);
  const mobile =
    (await build('hero-mobile.jpg', [4, 5], [360, 540, 750, 900, 1080])) ??
    (await build('hero.jpg', [4, 5], [360, 540, 750, 900, 1080]));
  return { desktop, mobile };
}
