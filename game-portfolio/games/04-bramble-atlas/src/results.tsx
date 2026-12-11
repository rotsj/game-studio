import { Icon } from './art';
import { CardPages } from './cards';
import { Landscape, subject } from './field-art';
import { boss, type Run } from './rules';
export function Results({
  run,
  reward,
  route,
  retry,
  back,
}: {
  run: Run;
  reward: (id: string) => void;
  route: (choice: 'ridge' | 'shelter') => void;
  retry: () => void;
  back: () => void;
}) {
  return run.phase === 'reward' ? (
    <section className="interlude">
      <span className="eyebrow">TRAIL {run.encounter + 1} PRESSED</span>
      <div className="large-seal">
        <Icon name="bloom" />
      </div>
      <h2>A new leaf.</h2>
      <p className="reward-score">
        +{run.lastBonus} light & daylight bonus <span>· {run.score} points</span>
      </p>
      <p className="muted">One page for your growing atlas.</p>
      <CardPages run={run} reward choose={reward} />
      <button className="text-button" data-reward="skip" onClick={() => reward('skip')}>
        Keep a smaller atlas
      </button>
    </section>
  ) : run.phase === 'route' ? (
    <section className="interlude route-panel">
      <span className="eyebrow">NEXT · TRAIL {run.encounter + 2}</span>
      <h2>The forest forks.</h2>
      <Landscape biome={Math.floor((run.encounter + 1) / 3)} still />
      <button className="route-choice" data-route="shelter" onClick={() => route('shelter')}>
        <Icon name="seed" />
        <span>
          <b>Under the canopy</b>
          <small>+5 spirit · sheltered passage</small>
        </span>
      </button>
      <button className="route-choice ridge" data-route="ridge" onClick={() => route('ridge')}>
        <Icon name="thorn" />
        <span>
          <b>Over the ridge</b>
          <small>Foe −4 health · incoming +1</small>
        </span>
      </button>
    </section>
  ) : (
    <section className={`ending ${run.phase}`} data-testid="ending">
      <span className="eyebrow">
        {run.phase === 'won'
          ? 'All twelve trails pressed'
          : run.spirit === 0
            ? 'Spirit exhausted'
            : 'Dusk closed the trail'}
      </span>
      <Landscape creature={subject(run)} biome={run.biome} still />
      <h2>
        {run.phase === 'won' ? (
          <>
            An atlas,
            <br />
            <em>alive.</em>
          </>
        ) : (
          <>
            So close
            <br />
            <em>to daylight.</em>
          </>
        )}
      </h2>
      <p className="near-miss">
        {run.phase === 'won'
          ? `${run.score} points · ${run.blooms} wild blooms`
          : run.foe <= 6
            ? `Just ${run.foe} health stood in your way.`
            : !boss(run) && run.league >= 5
              ? `Just ${8 - run.league} travel from the clearing.`
              : run.spirit === 0
                ? `The next strike took your last spirit.`
                : `Dusk fell with ${run.foe} health remaining.`}
      </p>
      <p className="muted">
        {run.phase === 'won'
          ? 'A different folio. A different forest.'
          : `Trail ${run.encounter + 1} / 12 · your collected pages are safe.`}
      </p>
      <button className="primary" data-testid="restart" onClick={retry}>
        {' '}
        {run.phase === 'won' ? 'Begin another volume' : 'Try this trail again'}
      </button>
      {run.phase === 'lost' && <small className="retry-note">Same trail. Fresh spirit.</small>}
      <button className="text-button" data-testid="back" onClick={back}>
        Close atlas
      </button>
    </section>
  );
}
