import { useEffect, useState } from 'react';
import { boss, bossIndex, encounterType, type Run } from './rules';

const wildlife = [
  'howler',
  'heron',
  'choir',
  'tyrant',
  'choir',
  'howler',
  'stag',
  'howler',
  'tyrant',
  'heron',
  'stag',
  'tyrant',
];
export function subject(run: Run) {
  return boss(run)
    ? ['tyrant', 'stag', 'choir', 'heron'][bossIndex(run)]
    : wildlife[encounterType(run)];
}
export type Pose = 'idle' | 'attack' | 'hurt';
export function Landscape({
  biome = 0,
  creature,
  pose = 'idle',
  still = false,
}: {
  biome?: number;
  creature?: string;
  pose?: Pose;
  still?: boolean;
}) {
  const [systemStill, setSystemStill] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setSystemStill(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  // Let the readable journal and the existing print paint before decoding a motion clip.
  const [movingSubject, setMovingSubject] = useState('');
  useEffect(() => {
    if (!creature || still || systemStill) {
      setMovingSubject('');
      return;
    }
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setMovingSubject(creature));
    });
    return () => cancelAnimationFrame(frame);
  }, [creature, still, systemStill]);
  const showPrint = still || systemStill || creature !== movingSubject;
  const prefix = './plates/wood-' + biome + '-';
  return (
    <div className="woodland" aria-hidden="true">
      <img
        className="backdrop"
        src={prefix + 'backdrop.avif'}
        srcSet={prefix + 'backdrop-screen.webp 920w, ' + prefix + 'backdrop.avif 2048w'}
        sizes="(min-width: 700px) 540px, 100vw"
        decoding="async"
        alt=""
      />
      <img
        className="middle-plane"
        src={prefix + 'midground.webp'}
        srcSet={prefix + 'midground-screen.webp 920w, ' + prefix + 'midground.webp 1200w'}
        sizes="(min-width: 700px) 540px, 100vw"
        decoding="async"
        alt=""
      />
      {creature && (
        <img
          className="creature"
          srcSet={
            showPrint
              ? `./plates/${creature}-screen.webp 620w, ./plates/${creature}.webp 1600w`
              : undefined
          }
          sizes="(min-width: 700px) 300px, 66vw"
          src={`./plates/${creature}${showPrint ? '' : '-' + pose}.webp`}
          decoding="async"
          alt=""
        />
      )}
      <img
        className="front-plane"
        src={prefix + 'foreground.webp'}
        srcSet={prefix + 'foreground-screen.webp 920w, ' + prefix + 'foreground.webp 1200w'}
        sizes="(min-width: 700px) 540px, 100vw"
        decoding="async"
        alt=""
      />
    </div>
  );
}
