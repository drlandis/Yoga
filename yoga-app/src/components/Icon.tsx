import Svg, { Path, Rect } from 'react-native-svg';

export type IconName =
  | 'play'
  | 'pause'
  | 'prev'
  | 'next'
  | 'close'
  | 'back'
  | 'plus'
  | 'minus'
  | 'up'
  | 'down'
  | 'trash'
  | 'edit'
  | 'check'
  | 'restart';

/** Thin-stroke line icons (1.5px at 24px, square caps, no fills), per the design system. */
export function Icon({ name, size = 24, color }: { name: IconName; size?: number; color: string }) {
  const p = { stroke: color, strokeWidth: 1.5, strokeLinecap: 'square' as const, strokeLinejoin: 'miter' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'play' && <Path d="M8 5 L19 12 L8 19 Z" {...p} />}
      {name === 'pause' && (
        <>
          <Rect x={7} y={5} width={3} height={14} {...p} />
          <Rect x={14} y={5} width={3} height={14} {...p} />
        </>
      )}
      {name === 'prev' && <Path d="M17 5 L8 12 L17 19 M6 5 V19" {...p} />}
      {name === 'next' && <Path d="M7 5 L16 12 L7 19 M18 5 V19" {...p} />}
      {name === 'close' && <Path d="M6 6 L18 18 M18 6 L6 18" {...p} />}
      {name === 'back' && <Path d="M15 5 L8 12 L15 19" {...p} />}
      {name === 'plus' && <Path d="M12 5 V19 M5 12 H19" {...p} />}
      {name === 'minus' && <Path d="M5 12 H19" {...p} />}
      {name === 'up' && <Path d="M6 15 L12 9 L18 15" {...p} />}
      {name === 'down' && <Path d="M6 9 L12 15 L18 9" {...p} />}
      {name === 'trash' && <Path d="M5 7 H19 M9 7 V4 H15 V7 M7 7 L8 20 H16 L17 7 M10 11 V16 M14 11 V16" {...p} />}
      {name === 'edit' && <Path d="M5 19 L5 15 L15 5 L19 9 L9 19 Z M13 7 L17 11" {...p} />}
      {name === 'check' && <Path d="M5 12 L10 17 L19 7" {...p} />}
      {name === 'restart' && (
        <>
          <Path d="M5 12 A7 7 0 1 0 8 6.3" {...p} />
          <Path d="M8 3 V7 H4" {...p} />
        </>
      )}
    </Svg>
  );
}
