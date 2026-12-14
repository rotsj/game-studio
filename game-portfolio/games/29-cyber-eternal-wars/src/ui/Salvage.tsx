import {
  Flame,
  Triangle,
  Eclipse,
  Split,
  Snowflake,
  Orbit,
  AudioLines,
  Radio,
  Shield,
  Rewind,
  Zap,
  CloudFog,
  TrendingUp,
  HeartPulse,
  Sunrise,
  Scan,
  Boxes,
  ChevronRight,
  CircuitBoard,
  Crosshair,
  UserPlus,
} from 'lucide-react';
import { gear, gearIds } from '../game/gear';
import { roster } from '../game/roster';
import { salvageCost, type Recruit, type RewardPlan } from '../game/salvage';
import { useGameStore as useGame } from '../store/useGameStore';
import { accent, pad, Portrait } from './Shared';

export const slotIcons = { weapon: Crosshair, ability: CircuitBoard };
export const itemIcons = {
  flare: Flame,
  prism: Triangle,
  comet: Eclipse,
  rift: Split,
  frost: Snowflake,
  nova: Orbit,
  echo: AudioLines,
  pulse: Radio,
  ward: Shield,
  rewind: Rewind,
  uplink: Zap,
  veil: CloudFog,
  surge: TrendingUp,
  purge: HeartPulse,
  aura: Sunrise,
  reflex: Scan,
};
export function Meter({ value }: { value: number }) {
  return (
    <span className="salvage-meter">
      <span>
        Salvage {value}/{salvageCost}
      </span>
      {Array.from({ length: salvageCost }, (_, i) => (
        <i key={i} className={value > i ? 'lit' : ''} />
      ))}
    </span>
  );
}

export function RewardPreview({ plan, recruit }: { plan: RewardPlan; recruit?: Recruit }) {
  const progress = useGame((s) => s.save.progress);
  const next = recruit && progress.cleared < recruit.stage && plan.kind !== 'unit';
  const Icon =
    plan.kind === 'unit' ? UserPlus : plan.kind === 'gear' ? slotIcons[plan.slot] : Boxes;
  return (
    <div className="loot-preview">
      <Icon size={20} />
      <strong>
        {plan.kind === 'unit'
          ? 'Recruit ' + roster[plan.id].name
          : plan.kind === 'gear'
            ? 'New ' + plan.slot
            : plan.kind === 'salvage'
              ? '+' + plan.points + ' salvage'
              : 'All gear owned'}
      </strong>
      {next ? (
        <span>
          {roster[recruit.id].name} at {pad(recruit.stage)}
        </span>
      ) : plan.kind === 'salvage' ? (
        <Meter value={progress.salvage} />
      ) : (
        plan.kind !== 'complete' && <span>On victory</span>
      )}
    </div>
  );
}

export function RewardReceipt({ relic }: { relic: boolean }) {
  const {
    unlock,
    navigate,
    save: { progress },
  } = useGame();
  if (!unlock)
    return progress.gear.length === gearIds.length ? null : (
      <div className="loot-preview">
        <Boxes size={20} />
        <strong>Salvage found</strong>
        <Meter value={progress.salvage} />
      </div>
    );
  const unit = unlock.kind === 'unit' ? roster[unlock.id] : null;
  const item = unlock.kind === 'gear' ? gear[unlock.id] : null;
  const Icon = unlock.kind === 'gear' && itemIcons[unlock.id];
  return (
    <>
      <div
        className={'loot-receipt ' + (item?.slot ?? 'recruit')}
        style={unlock.kind === 'unit' ? accent(unlock.id) : undefined}
      >
        {unlock.kind === 'unit' ? <Portrait id={unlock.id} /> : Icon && <Icon size={42} />}
        <div>
          <small>New {item?.slot ?? 'recruit'}</small>
          <strong>{unit?.name ?? item?.name}</strong>
          <span>{unit ? unit.role + ' · ' + unit.vehicle : item?.description}</span>
        </div>
      </div>
      {relic ? (
        <p>Saved to the Hangar for your next deployment.</p>
      ) : (
        <button className="wide visit-loot" onClick={() => navigate('hangar')}>
          View in Hangar <ChevronRight size={18} />
        </button>
      )}
    </>
  );
}
