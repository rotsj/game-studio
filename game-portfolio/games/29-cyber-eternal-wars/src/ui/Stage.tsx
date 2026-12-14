import { useEffect, useRef, useState } from 'react';
import { BattleScene } from '../engine/BattleScene';
import type { Battle, HeroId } from '../game/types';

type Props = {
  battle?: Battle;
  hero?: HeroId;
  alt?: boolean;
  paused?: boolean;
  project?: (i: number, x: number, headY: number, footY: number) => void;
};
export function Stage({ battle, hero, alt, paused, project }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<BattleScene | null>(null);
  const previous = useRef<Battle | undefined>(undefined);
  const [available, setAvailable] = useState(true);
  useEffect(() => {
    const stage = new BattleScene(canvas.current!, project ?? (() => {}));
    scene.current = stage;
    setAvailable(stage.supported);
    return () => {
      stage.dispose();
      scene.current = null;
    };
  }, [project]);
  useEffect(() => {
    if (battle) {
      scene.current?.battle(battle, !!previous.current);
      previous.current = battle;
    } else if (hero) scene.current?.hangar(hero, !!alt);
  }, [battle, hero, alt]);
  useEffect(() => {
    scene.current?.pause(!!paused);
  }, [paused]);
  return (
    <>
      <canvas ref={canvas} aria-label={battle ? '3D battle arena' : '3D mecha turntable'} />
      {!available && <div className="webgl">Enable WebGL 2 for the 3D view.</div>}
    </>
  );
}
