/**
 * Grove & Tide design tokens (Grove family only), from the owner's design system.
 * Build UI from the semantic colors; `pal` swatches are raw pigments for illustration.
 */

export const pal = {
  forest900: '#13241a',
  forest700: '#1f4029',
  forest500: '#2f5d3a',
  moss400: '#7a9a55',
  moss200: '#c6d3a9',
  bark800: '#3b2616',
  bark600: '#6b4423',
  bark300: '#b48d63',
  gold600: '#b07d1a',
  gold500: '#c9962b',
  gold300: '#e8c568',
  copper500: '#a8502a',
  copper300: '#e2905f',
  parchment50: '#f6f0e1',
  parchment100: '#ebe1c8',
} as const;

export interface ThemeColors {
  surface: string;
  surfaceRaised: string;
  surfaceSunken: string;
  ink: string;
  inkMuted: string;
  hairline: string;
  borderStrong: string;
  primary: string;
  primaryStrong: string;
  onPrimary: string;
  secondary: string;
  onSecondary: string;
  metal: string;
  onMetal: string;
  spark: string;
  onSpark: string;
  focus: string;
  danger: string;
  onDanger: string;
  /** 3D stage: floor and mat. Derived from the palette. */
  stageFloor: string;
  stageMat: string;
}

export const grove: ThemeColors = {
  surface: pal.parchment50,
  surfaceRaised: '#fbf8ef',
  surfaceSunken: pal.parchment100,
  ink: pal.forest900,
  inkMuted: '#54503c',
  hairline: '#cdbf9b',
  borderStrong: pal.bark600,
  primary: pal.forest500,
  primaryStrong: pal.forest700,
  onPrimary: pal.parchment50,
  secondary: pal.bark600,
  onSecondary: pal.parchment50,
  metal: pal.gold500,
  onMetal: pal.forest900,
  spark: pal.copper500,
  onSpark: '#ffffff',
  focus: pal.copper500,
  danger: '#9e2f22',
  onDanger: '#ffffff',
  stageFloor: pal.parchment100,
  stageMat: pal.forest500,
};

export const groveNight: ThemeColors = {
  surface: '#101b14',
  surfaceRaised: '#182619',
  surfaceSunken: '#0a120d',
  ink: '#ede4cc',
  inkMuted: '#b2aa90',
  hairline: '#33452f',
  borderStrong: '#8b7f5c',
  primary: pal.moss400,
  primaryStrong: pal.moss200,
  onPrimary: pal.forest900,
  secondary: pal.bark300,
  onSecondary: pal.forest900,
  metal: pal.gold300,
  onMetal: pal.forest900,
  spark: pal.copper300,
  onSpark: pal.forest900,
  focus: pal.gold300,
  danger: '#ef8a76',
  onDanger: pal.forest900,
  stageFloor: '#182619',
  stageMat: pal.forest700,
};

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32, 12: 48, 16: 64 } as const;

export const radius = { none: 0, sm: 2, md: 6, arch: 999 } as const;

export const border = { hair: 1, plate: 2, double: 4 } as const;

export const fonts = {
  display: 'Cinzel_600SemiBold',
  title: 'Cinzel_500Medium',
  serif: 'EBGaramond_400Regular',
  serifItalic: 'EBGaramond_400Regular_Italic',
  serifBold: 'EBGaramond_600SemiBold',
  deco: 'JosefinSans_400Regular',
  decoBold: 'JosefinSans_600SemiBold',
} as const;

/** Type scale from the design system. Letter spacing converted from em to points. */
export const type = {
  display: { fontFamily: fonts.display, fontSize: 40, lineHeight: 46, letterSpacing: 0.8 },
  title: { fontFamily: fonts.title, fontSize: 30, lineHeight: 38, letterSpacing: 0.6 },
  heading: { fontFamily: fonts.serifBold, fontSize: 24, lineHeight: 32 },
  lead: { fontFamily: fonts.serifItalic, fontSize: 20, lineHeight: 30 },
  body: { fontFamily: fonts.serif, fontSize: 18, lineHeight: 28 },
  bodySm: { fontFamily: fonts.serif, fontSize: 15, lineHeight: 22 },
  eyebrow: { fontFamily: fonts.decoBold, fontSize: 12, lineHeight: 16, letterSpacing: 2.9, textTransform: 'uppercase' as const },
  label: { fontFamily: fonts.decoBold, fontSize: 14, lineHeight: 20, letterSpacing: 1.1, textTransform: 'uppercase' as const },
  caption: { fontFamily: fonts.deco, fontSize: 13, lineHeight: 18, letterSpacing: 0.26 },
  timer: { fontFamily: fonts.display, fontSize: 88, lineHeight: 96, letterSpacing: 2 },
} as const;

export function plateShadow(night: boolean) {
  return night
    ? { shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 6 }
    : { shadowColor: pal.forest900, shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 };
}
