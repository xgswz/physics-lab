import { mountProjectile } from './projectile-view';

export interface Experiment {
  id: string;
  name: string;
  category: string;
  description: string;
  preview?: string;
  mount: (root: HTMLElement) => () => void;
}

// New experiments provide their own view and physics; the shell/offline system stays shared.
export const experiments: Experiment[] = [{
  id: 'projectile', name: '平抛运动', category: '力学',
  description: '改变初速度与高度，观察运动如何变化。',
  preview: 'projectile-preview.svg',
  mount: mountProjectile
}];
