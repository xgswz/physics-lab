import { mountProjectile } from './projectile-view';
import { mountSpringDrop } from './spring-drop-view';
import { mountConstantForce } from './constant-force-view';
import { mountPlankBlock } from './plank-block-view';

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
    '调整参数后，灰色虚线保留上一组轨迹；两条轨迹共用你选择的坐标比例。',
    '用“放大”“缩小”调节坐标大小，或直接输入每格代表的距离（0.1–1000 m，默认 5 m）。横纵轴等比例，运动和调参不自动改变这个设置。',
    '用手指或鼠标拖动画面查看完整轨迹，也可先选中图面再按方向键平移。拖动只改变视野，不改变实验状态。',
    '“定位小球”将当前小球移到画面中央；“回到起点”返回起点区域，保留当前坐标比例，不重置实验。“恢复默认设置”会同时恢复默认坐标比例。',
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
    '用“放大”“缩小”调节坐标大小，或输入每格距离（0.1–1000 m，默认 5 m）。横纵轴等比例，运动与调参不自动改变你选择的比例。拖动画面查看轨迹，也可用方向键平移。',
    '“定位小球”将当前小球移到画面中央；“回到起点”返回起点区域，保留当前坐标比例。两者不重置实验。“恢复默认设置”会恢复默认坐标比例。每次观察 20 秒，可暂停、继续、慢放或重置。',
    '外力与速度不共线时会改变速度方向；保持一个与初速度不共线的恒力，得到抛物线轨迹。'
  ],
  mount: mountConstantForce
}, {
  id: 'plank-block', name: '板块运动', category: '力学',
  description: '设置两者初速度与拉力，观察摩擦、共同运动和相对滑动。',
  preview: 'plank-block-preview.svg',
  assumptions: '地面光滑 · 物块视为质点，初始位于木板中点 · 最大静摩擦力等于滑动摩擦力 · g = 9.8 m/s² · 到达板端或观察 20 秒时暂停',
  instructions: [
    '分别设置物块和木板的初速度。取水平向右为正，负值表示向左；初始时物块位于木板中点。',
    '拉力为水平向右的恒力，可切换作用于木板或物块。质量、摩擦系数、拉力、木板长度及两者初速度均可调；改变物理参数会从初始时刻重新实验。',
    '地面光滑，物块与木板之间有摩擦。第一版用同一个摩擦系数 μ，约定最大静摩擦力与滑动摩擦力大小相同，均为 μmg；共同运动时实际静摩擦力由运动需要决定。',
    '图中只画水平受力和速度方向，竖直方向受力平衡。摩擦力阻碍的是两者的相对滑动，不一定与物体相对地面的速度反向。',
    '可以跳到“速度相等”时刻；瞬时等速不一定意味着共同运动，还要看两者的加速度是否相同。拉力过大时，等速后仍会继续相对滑动。',
    '“到达板端”将进度移到物块质点首次到达板端的时刻；不包含离板后的运动。没有在 20 秒内到达板端时，只观察前 20 秒。暂停不表示两者之后保持静止。',
    '坐标可手动放大、缩小和输入每格距离，默认每格 0.5 m。左右拖动查看位置，“定位木板”将木板中心移入视野。这些操作不改变实验状态。'
  ],
  mount: mountPlankBlock
}];
