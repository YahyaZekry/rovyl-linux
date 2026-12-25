import type { UIConfig } from '../types';

/**
 * How the wheel is coloured. One place, because the wheel and its preview in Settings both draw it
 * and a preview that disagrees is worse than none.
 *
 * A theme is only a set of colours written into the config in one go. Nothing remembers "Nord":
 * the picker recognises it by its colours, so changing one of them afterwards simply works.
 */
export const TILE_SHAPES = ['rounded', 'circle', 'hexagon'] as const;
export type TileShape = (typeof TILE_SHAPES)[number];

export interface WheelTheme {
  id: string;
  name: string;
  /** Empty means Rovyl's own near-black, which follows the background dimming. */
  tile: string;
  icon: string;
  highlight: string;
}

export const WHEEL_THEMES: readonly WheelTheme[] = [
  { id: 'classic', name: 'Classic', tile: '', icon: '#FFFFFF', highlight: '#FFFFFF' },
  { id: 'nord', name: 'Nord', tile: '#2E3440', icon: '#E5E9F0', highlight: '#88C0D0' },
  { id: 'catppuccin', name: 'Catppuccin', tile: '#1E1E2E', icon: '#CDD6F4', highlight: '#CBA6F7' },
  { id: 'dracula', name: 'Dracula', tile: '#282A36', icon: '#F8F8F2', highlight: '#FF79C6' },
  { id: 'gruvbox', name: 'Gruvbox', tile: '#282828', icon: '#EBDBB2', highlight: '#FABD2F' },
  { id: 'light', name: 'Light', tile: '#FAFAFA', icon: '#27272A', highlight: '#2563EB' },
];

export const CLASSIC_TILE = '#151515';

const isHex = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
export const hexOr = (value: unknown, fallback: string) => (isHex(value) ? value.toUpperCase() : fallback);
const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const withAlpha = (hex: string, alpha: number) => `rgba(${channels(hex).join(',')},${alpha})`;

const luminance = (hex: string) => {
  const [r, g, b] = channels(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};

/** Black or white, whichever can be read on `background`. */
export function getReadableForeground(background: string): '#000000' | '#FFFFFF' {
  if (!isHex(background)) return '#000000';
  return luminance(background) > 0.56 ? '#000000' : '#FFFFFF';
}

/**
 * The gradient's other end: the same colour, a sixth of the way round the colour wheel. Under a
 * white icon it turns whichever way comes out darker, so the icon stays readable on both ends.
 */
export function gradientPartner(hex: string): string {
  const [r, g, b] = channels(hex).map((value) => value / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const span = max - min;
  /** Greys have no hue to turn, so they lean towards a cool blue. */
  if (span < 0.04) return max > 0.5 ? '#A5B4FC' : '#475569';
  const hue = max === r ? ((g - b) / span + 6) % 6 : max === g ? (b - r) / span + 2 : (r - g) / span + 4;
  const light = (max + min) / 2;
  const sat = span / (1 - Math.abs(2 * light - 1));
  const turn = (degrees: number) => {
    const turned = (hue * 60 + degrees) % 360;
    const channel = (n: number) => {
      const k = (n + turned / 30) % 12;
      const value = light - sat * Math.min(light, 1 - light) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(Math.min(1, Math.max(0, value)) * 255).toString(16).padStart(2, '0');
    };
    return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
  };
  const [back, forward] = [turn(300), turn(60)];
  return getReadableForeground(hex) === '#FFFFFF' && luminance(forward) < luminance(back) ? forward : back;
}

export interface WheelLook {
  shape: TileShape;
  tile: string;
  border: string;
  icon: string;
  /** Labels, badges and the pill: always solid enough to read text on. */
  plate: string;
  plateBorder: string;
  text: string;
  hub: string;
  hubRing: string;
  highlight: string;
  /** What the lit tile is filled with: the highlight, or a gradient ending in it. */
  highlightFill: string;
  onHighlight: string;
  glass: boolean;
}

export type WheelLookConfig = Pick<
  UIConfig,
  | 'backdropOpacity' | 'radialHoverColor' | 'radialTileColor' | 'radialIconColor' | 'radialTileShape'
  | 'radialGlassTiles' | 'radialGradient' | 'radialWorkspaceColor'
>;

export function resolveWheelLook(config: WheelLookConfig, workspaceColor?: string): WheelLook {
  const opacity = config.backdropOpacity ?? 1;
  const custom = isHex(config.radialTileColor) ? config.radialTileColor.toUpperCase() : null;
  const icon = hexOr(config.radialIconColor, '#FFFFFF');
  const highlight = hexOr(config.radialWorkspaceColor && workspaceColor, hexOr(config.radialHoverColor, '#FFFFFF'));
  const glass = config.radialGlassTiles === true;
  const grey = 12 + Math.round(opacity * 10);
  return {
    shape: TILE_SHAPES.find((shape) => shape === config.radialTileShape) ?? 'rounded',
    /** Classic glass is a white wash: its own black at half strength would only look like a hole. */
    tile: !glass
      ? custom ?? `rgb(${grey}, ${grey}, ${grey})`
      : custom ? withAlpha(custom, 0.5) : 'rgba(255,255,255,0.14)',
    border: withAlpha(icon, custom ? 0.3 : 0.28 + opacity * 0.08),
    icon,
    plate: custom ? withAlpha(custom, 0.96) : 'rgba(6,7,9,0.95)',
    plateBorder: withAlpha(icon, 0.2),
    text: withAlpha(icon, 0.75),
    hub: custom ? withAlpha(custom, 0.94) : 'rgba(6,7,9,0.90)',
    hubRing: withAlpha(icon, 0.3),
    highlight,
    highlightFill: config.radialGradient ? `linear-gradient(135deg, ${gradientPartner(highlight)}, ${highlight})` : highlight,
    onHighlight: getReadableForeground(highlight),
    glass,
  };
}

/** A shortcut's own colour, if it was given one. */
export function tileColours(look: WheelLook, own?: string): { tile: string; border: string; icon: string } {
  if (!isHex(own)) return { tile: look.tile, border: look.border, icon: look.icon };
  const icon = getReadableForeground(own);
  return { tile: look.glass ? withAlpha(own, 0.6) : own, border: withAlpha(icon, 0.3), icon };
}

export const HEXAGON = 'polygon(50% 0, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)';

export const tileRadius = (shape: TileShape) => (shape === 'circle' ? '50%' : shape === 'hexagon' ? '0' : '18px');

/** Pictures are square, so a shape without corners needs them smaller. */
export const pictureScale = (shape: TileShape) => (shape === 'rounded' ? 0.7 : 0.58);
