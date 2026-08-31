/**
 * "Neon Pads" design tokens.
 *
 * Everything visual in the app reads from this file. If a colour, radius or
 * spring lives anywhere else in the codebase, that's a bug.
 */

/**
 * Turn `#RRGGBB` into `rgba(r, g, b, a)`. Used for the per-category washes.
 *
 * Marked as a worklet so it is safe to call from Reanimated's UI thread. Without
 * this, any `useAnimatedStyle` that reaches for it crashes the app outright —
 * the UI runtime cannot call back into ordinary JS functions. Prefer computing
 * colours in the render body anyway; this is the safety net.
 */
export function withAlpha(hex: string, alpha: number): string {
  'worklet';
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const colors = {
  /** Page background, top to bottom. OLED-black with a barely-there lift. */
  bgTop: '#08090B',
  bgBottom: '#0D0F13',

  surface: '#131519',
  surfaceRaised: '#191C22',
  border: '#1F232A',
  borderStrong: '#2A2F38',

  text: '#F2F4F7',
  textMuted: '#8A9099',
  textFaint: '#585E68',


  danger: '#FF4D4F',
  overlay: 'rgba(4, 5, 7, 0.72)',
} as const;

/** Category accents. A category owns one; every pad inside it glows that colour. */
export const ACCENTS = [
  { id: 'amber', hex: '#FFB020' },
  { id: 'magenta', hex: '#FF3D8B' },
  { id: 'cyan', hex: '#24D3EE' },
  { id: 'lime', hex: '#A3E635' },
  { id: 'violet', hex: '#8B5CF6' },
  { id: 'coral', hex: '#FF5A3C' },
] as const;

export type AccentId = (typeof ACCENTS)[number]['id'];

export function accentHex(id: string): string {
  return ACCENTS.find((a) => a.id === id)?.hex ?? ACCENTS[0].hex;
}

/** Pick the least-used accent so a new category never collides with a neighbour. */
export function nextAccent(taken: string[]): AccentId {
  const counts = ACCENTS.map((a) => ({
    id: a.id,
    n: taken.filter((t) => t === a.id).length,
  }));
  counts.sort((a, b) => a.n - b.n);
  return counts[0].id;
}

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 999,
} as const;

/** Font families, as registered by `useAppFonts`. */
export const fonts = {
  display: 'BricolageGrotesque_700Bold',
  displayExtra: 'BricolageGrotesque_800ExtraBold',
  body: 'Inter_500Medium',
  bodyBold: 'Inter_700Bold',
} as const;

export const type = {
  screenTitle: { fontFamily: fonts.displayExtra, fontSize: 28, letterSpacing: -0.8 },
  sectionTitle: { fontFamily: fonts.display, fontSize: 20, letterSpacing: -0.4 },
  padName: { fontFamily: fonts.display, fontSize: 15, letterSpacing: -0.2 },
  body: { fontFamily: fonts.body, fontSize: 15 },
  label: { fontFamily: fonts.bodyBold, fontSize: 13, letterSpacing: 0.2 },
  caption: { fontFamily: fonts.body, fontSize: 12 },
  button: { fontFamily: fonts.bodyBold, fontSize: 16, letterSpacing: -0.1 },
} as const;

/**
 * Reanimated spring configs.
 *
 * Damping is set at or above critical (`2 * sqrt(stiffness * mass)`) so nothing
 * overshoots and springs back — a pad should feel like a firm button, not a
 * trampoline. `press` is critically damped; `enter` is a hair under so panels
 * still settle rather than stopping dead.
 */
export const springs = {
  // critical ≈ 2 * sqrt(500 * 0.55) ≈ 33.2
  press: { damping: 34, stiffness: 500, mass: 0.55 },
  // critical ≈ 2 * sqrt(240 * 0.9) ≈ 29.4
  enter: { damping: 28, stiffness: 240, mass: 0.9 },
  layout: { damping: 28, stiffness: 260, mass: 0.8 },
} as const;

/** Grid geometry for the board. */
export const grid = {
  columns: 2,
  gap: space.md,
  padAspect: 1.12,
} as const;
