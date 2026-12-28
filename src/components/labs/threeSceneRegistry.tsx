import { lazy } from 'react';

export const THREE_LAB_IDS: ReadonlySet<string> = new Set([
  'yau-kerr-hawking',
  'yau-bloch',
  'yau-hydrogen',
  'yau-poinsot',
  'yau-radiation',
  'yau-killing',
  'yau-schwarzschild',
  'yau-kepler',
  'yau-multipole',
  'yau-topology-entanglement',
]);

export const LazyThreeScene = lazy(() =>
  import('./ThreeMathPhysScenes').then((mod) => ({
    default: function ThreeSceneDispatcher({ labId }: { labId: string }) {
      const Comp = mod.THREE_SCENES[labId];
      return Comp ? <Comp /> : null;
    },
  })),
);
