export const cases = [
  { range: 'u > 2f', ratio: 3, result: '倒立、缩小的实像', place: '异侧，F 与 2F 之间', hint: '照相机利用这个规律，把远处的景物缩小成像在感光元件上。' },
  { range: 'u = 2f', ratio: 2, result: '倒立、等大的实像', place: '异侧，2F 处', hint: '物体和像分别在透镜两侧的二倍焦距处，高度相同。' },
  { range: 'f < u < 2f', ratio: 1.5, result: '倒立、放大的实像', place: '异侧，2F 以外', hint: '投影仪利用这个规律，把小图像放大投到幕布上。' },
  { range: 'u = f', ratio: 1, result: '不成有限距离的像', place: '出射光平行', hint: '来自物体顶端的光经透镜折射后互相平行，移到任何有限距离都不会相交。' },
  { range: 'u < f', ratio: 0.5, result: '正立、放大的虚像', place: '同侧，比物体远', hint: '像使用放大镜一样，从透镜右侧向左看。虚像在折射光线反向延长线的交点处。' }
];

export function lensImage(u: number, f: number) {
  if (![u, f].every(n => Number.isFinite(n) && n > 0)) throw new RangeError('Distances must be positive');
  const index = u > 2*f ? 0 : u === 2*f ? 1 : u > f ? 2 : u === f ? 3 : 4;
  // Signed distance is negative for a virtual image. The screen reads absolute distances.
  const v = u === f ? null : u*f/(u-f);
  return { ...cases[index], index, real: u > f, v, magnification: v === null ? null : -v/u };
}
