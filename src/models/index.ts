import { mountProjectile } from './projectile-view';
import { mountSpringDrop } from './spring-drop-view';

export interface Experiment {
  id: string;
  name: string;
  category: string;
  description: string;
  preview?: string;
  assumptions?: string;
  instructions?: string[];
  mount: (root: HTMLElement) => () => void;
}

// New experiments provide their own view and physics; the shell/offline system stays shared.
export const experiments: Experiment[] = [{
  id: 'projectile', name: '平抛运动', category: '力学',
  description: '改变初速度与高度，观察运动如何变化。',
  preview: 'projectile-preview.svg',
  mount: mountProjectile
}, {
  id: 'spring-drop', name: '小球落在弹簧上', category: '力学',
  description: '调节质量、高度与劲度系数，观察受力、速度和加速度。',
  preview: 'spring-drop-preview.svg',
  assumptions: '理想弹簧足够长，不发生压并 · 忽略弹簧质量与空气阻力 · g = 9.8 m/s² · 演示至首次最大压缩',
  instructions: [
    '调整小球质量、下落高度或弹簧劲度系数，点击“开始实验”。默认慢放 0.25×，便于观察接触后的短暂过程。',
    '高度 h 是释放时球底到未压缩弹簧顶端的距离。',
    '示意图随当前参数缩放；比较不同参数时，请以压缩量等数值为准。理想弹簧假定足够长，不发生压并。',
    '蓝色箭头表示重力，橙色表示弹力，紫色表示合力。箭头共用同一比例，数值旁标注实际方向。',
    '用“刚接触”“弹力 = 重力”“最大压缩”按钮暂停在关键时刻；也可拖动实验进度。',
    '弹力等于重力时速度最大；最大压缩时速度为零，但加速度仍向上。演示在此暂停，不表示小球之后保持静止。'
  ],
  mount: mountSpringDrop
}];
