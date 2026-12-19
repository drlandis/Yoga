import { StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/** Masks a stage's top corners into an arch (Nouveau and Roman signature) with a gilt outline. */
export function ArchFrame({ width: w, height: h, fill, stroke }: { width: number; height: number; fill: string; stroke: string }) {
  const r = w / 2;
  const top = Math.min(w * 0.3, h / 2);
  const arch = `M0 ${h} L0 ${top} A${r} ${top} 0 0 1 ${w} ${top} L${w} ${h}`;
  const mask = `M0 0 L${w} 0 L${w} ${top} A${r} ${top} 0 0 0 0 ${top} Z`;
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Path d={mask} fill={fill} />
      <Path d={arch} fill="none" stroke={stroke} strokeWidth={2} />
      <Path d={`M6 ${h} L6 ${top} A${r - 6} ${top - 6} 0 0 1 ${w - 6} ${top}  L${w - 6} ${h}`} fill="none" stroke={stroke} strokeWidth={1} />
    </Svg>
  );
}
