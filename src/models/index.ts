import { mountProjectile } from './projectile-view';
import { mountSpringDrop } from './spring-drop-view';
import { mountConstantForce } from './constant-force-view';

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
  instructions: [
    '拖动初速度与高度滑块，或直接输入数值。点击“开始实验”，可暂停、慢放或拖动进度观察。',
    '调整参数后，灰色虚线保留上一组轨迹；两条轨迹共用固定的坐标比例，每格 5 m。',
    '用手指或鼠标拖动画面查看完整轨迹，也可先选中图面再按方向键平移。拖动只改变视野，不改变实验状态。',
    '“定位小球”将当前小球移到画面中央；“回到起点”恢复初始视野，不重置实验。',
    '开启“运动分解”，观察水平匀速运动与竖直自由落体。'
  ],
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
}, {
  id: 'constant-force', name: '外力与曲线运动', category: '力学',
  description: '实时改变外力大小与方向，观察小球速度和运动轨迹。',
  preview: 'constant-force-preview.svg',
  assumptions: '小球质量固定为 1 kg · 初速度水平向右 · 仅受设定外力，不另加重力与阻力 · 每次观察 20 秒',
  instructions: [
    '设置水平向右的初速度，点击“开始实验”。初速度范围 0–20 m/s；修改初速度会从起点重新实验。',
    '外力大小范围 0–20 N，方向范围 0–360°。0° 向右，90° 向上，角度从向右方向逆时针计算。',
    '运动中或暂停时均可修改外力；调整后保留当前位置、速度和已有轨迹，下一时刻按新的外力继续运动。',
    '质量固定为 1 kg，只受设定的外力，不另外叠加重力。外力为零时，小球保持当前速度继续运动。',
    '青绿色表示已经走过的轨迹，蓝色箭头表示当前速度方向，橙色箭头表示外力方向。箭头仅表示方向，不比较长度。',
    '横纵轴采用相同且固定的比例，每格 5 m；运动与调参时不自动缩放或移动视野。拖动画面查看完整轨迹，也可选中图面用方向键平移。',
    '“定位小球”将当前小球移到画面中央；“回到起点”恢复初始视野。这两个操作不重置实验。每次观察 20 秒，可暂停、继续、慢放或重置。',
    '外力与速度不共线时会改变速度方向；保持一个与初速度不共线的恒力，得到抛物线轨迹。'
  ],
  mount: mountConstantForce
}];
