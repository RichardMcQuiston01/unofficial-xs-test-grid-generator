import type { Shape } from './types.js';

/**
 * Closed SVG path (M, L, C, Z only, the commands the xcs-writer emits for its
 * own glyphs) for `shape` filling a `size` x `size` box at the origin.
 */
export function shapePath(shape: Shape, size: number): string {
  const n = (value: number) => String(Math.round(value * 1000) / 1000);
  const half = size / 2;

  switch (shape) {
    case 'square':
      return `M0 0L${n(size)} 0L${n(size)} ${n(size)}L0 ${n(size)}Z`;
    case 'circle': {
      // Four cubic Beziers; 0.5523 is the standard quarter-circle constant.
      const k = half * 0.5523;
      return (
        `M${n(size)} ${n(half)}` +
        `C${n(size)} ${n(half + k)} ${n(half + k)} ${n(size)} ${n(half)} ${n(size)}` +
        `C${n(half - k)} ${n(size)} 0 ${n(half + k)} 0 ${n(half)}` +
        `C0 ${n(half - k)} ${n(half - k)} 0 ${n(half)} 0` +
        `C${n(half + k)} 0 ${n(size)} ${n(half - k)} ${n(size)} ${n(half)}Z`
      );
    }
    case 'star': {
      const points: string[] = [];
      for (let index = 0; index < 10; index++) {
        const radius = index % 2 === 0 ? half : half * 0.4;
        const angle = -Math.PI / 2 + (index * Math.PI) / 5;
        const x = half + radius * Math.cos(angle);
        const y = half + radius * Math.sin(angle);
        points.push(`${index === 0 ? 'M' : 'L'}${n(x)} ${n(y)}`);
      }
      return `${points.join('')}Z`;
    }
    case 'x': {
      // A plus rotated 45 degrees: a 12-point cross outline.
      const arm = size * 0.18;
      const a = arm;
      const b = half;
      const points: Array<[number, number]> = [
        [0, a],
        [a, 0],
        [b, b - a],
        [size - a, 0],
        [size, a],
        [b + a, b],
        [size, size - a],
        [size - a, size],
        [b, b + a],
        [a, size],
        [0, size - a],
        [b - a, b],
      ];
      return `${points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${n(x)} ${n(y)}`).join('')}Z`;
    }
  }
}
