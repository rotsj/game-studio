import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react';
import { ChevronLeft, Diamond, Hexagon, Music, Volume2, X, Download, Upload } from 'lucide-react';
import { useGameStore as useGame } from '../store/useGameStore';
import { exportSave, importSave, type Save } from '../game/storage';
import { roster } from '../game/roster';
import type { HeroId } from '../game/types';

export const pad = (n: number) => String(n).padStart(2, '0');
export const accent = (id: HeroId) => ({ '--accent': roster[id].color }) as CSSProperties;
export function Portrait({ id }: { id: HeroId }) {
  return <img draggable={false} src={'./squad/' + id + '.webp'} alt="" />;
}
export function Wallet({ value }: { value?: { shards: number; cores: number } }) {
  const current = useGame((s) => s.save.progress);
  const { shards, cores } = value || current;
  return (
    <span className="wallet">
      <span aria-label={shards + ' Spark Shards'}>
        <Diamond size={16} fill="currentColor" />
        {shards}
      </span>
      <span aria-label={cores + ' Energon Cores'}>
        <Hexagon size={16} fill="currentColor" />
        {cores}
      </span>
    </span>
  );
}
export function Header({ title }: { title: string }) {
  const home = useGame((s) => s.navigate);
  return (
    <header className="top">
      <button aria-label="Back to menu" className="icon-btn" onClick={() => home('home')}>
        <ChevronLeft />
      </button>
      <h2>{title}</h2>
      <Wallet />
    </header>
  );
}

export function Panel({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close?.();
      }}
    >
      <div className="panel-title">
        <h2>{title}</h2>
        {close && (
          <button aria-label="Close" className="icon-btn" onClick={close}>
            <X />
          </button>
        )}
      </div>
      {children}
    </dialog>
  );
}

export function AudioControls() {
  const {
    save: { progress },
    update,
  } = useGame();
  return (
    <div className="row audio">
      {(['music', 'sfx'] as const).map((key) => (
        <button
          key={key}
          aria-pressed={progress[key]}
          onClick={() => update({ ...progress, [key]: !progress[key] })}
        >
          {key === 'music' ? <Music size={19} /> : <Volume2 size={19} />}
          {key === 'music' ? 'Music' : 'SFX'} {progress[key] ? 'on' : 'off'}
        </button>
      ))}
    </div>
  );
}
export function SettingsPanel({ close }: { close: () => void }) {
  const { save, replace } = useGame();
  const [candidate, confirm] = useState<Save | null>(null);
  const [message, setMessage] = useState('');
  const input = useRef<HTMLInputElement>(null);
  function backup() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([exportSave(save)], { type: 'application/json' }));
    link.download = 'cyber-eternal-wars.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  async function restore(file?: File) {
    if (!file) return;
    setMessage('');
    confirm(null);
    try {
      if (file.size > 2 * 1024 * 1024) throw Error();
      confirm(importSave(await file.text()));
    } catch {
      setMessage('Could not read this backup. Your save is unchanged.');
    }
  }
  return (
    <Panel title="Settings" close={close}>
      <AudioControls />
      <h3>Local data</h3>
      <p>
        {save.progress.cleared}/15 stages cleared · Best wave {save.progress.bestWave} · Best score{' '}
        {save.progress.bestScore}
      </p>
      <p>
        Progress and the current battle are saved on this device. Export a JSON backup before
        changing devices.
      </p>
      <div className="row">
        <button onClick={backup}>
          <Download size={18} />
          Export
        </button>
        <button onClick={() => input.current?.click()}>
          <Upload size={18} />
          Import
        </button>
        <input
          ref={input}
          hidden
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            void restore(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      {candidate && (
        <>
          <p>
            Replace your current save with this backup ({candidate.progress.cleared}/15 stages
            cleared)?
          </p>
          <div className="row">
            <button onClick={() => confirm(null)}>Cancel</button>
            <button
              className="primary"
              onClick={() => {
                replace(candidate);
                confirm(null);
                setMessage('Backup restored.');
              }}
            >
              Replace
            </button>
          </div>
        </>
      )}
      <p role="status">{message}</p>
    </Panel>
  );
}

export function Guide({ close }: { close: () => void }) {
  return (
    <Panel title="How to play" close={close}>
      <h3>Command your squad</h3>
      <p>
        Destroy all three enemy mecha. Tap a card to inspect it, then tap a highlighted unit. You
        can also drag a card straight to a target. Tap a unit without a card to inspect its status
        and next action.
      </p>
      <h3>Manage Energon</h3>
      <p>
        Start with 4. Each card costs the number in its corner. End Turn passes control to the
        enemy. Keep unspent energy and gain 3 each turn, up to 10. Your squad draws back to four
        cards.
      </p>
      <h3>Change forms</h3>
      <p>
        Tap the stance below an ally to transform once per turn for free. Bot mode improves guarding
        and precision. Vehicles change signature cards, heavy armor, jet critical hits and evasion,
        or recon card costs.
      </p>
      <h3>Read the battlefield</h3>
      <p>
        Shield absorbs damage. Armor Break adds 35% incoming damage. Overcharge adds 30% outgoing
        damage. EMP Stun skips an action. Plasma Burn deals damage over time.
      </p>
      <h3>Recruit and salvage</h3>
      <p>
        Clear stages 05, 10 and 15 to recruit Aurora, Quarry and Vesper. Tap a portrait under Your
        squad to swap them in.
      </p>
      <p>
        Other first clears grant a random new card. Weapons and abilities alternate and never
        repeat. Three salvage also earn a card. Replays and Gauntlet waves award one per win.
        Skirmish awards one, two or three with increasing difficulty.
      </p>
      <p>
        In the Hangar, pick a unit and tap Weapon or Ability. You can share cards across units and
        restore defaults for free. Changes apply on the next deployment.
      </p>
      <h3>Upgrade between battles</h3>
      <p>
        Spend Spark Shards and Energon Cores in the Hangar. Level 2 unlocks a tactical card and
        level 4 unlocks a unique ultimate.
      </p>
      <button className="primary wide" onClick={close}>
        Got it
      </button>
    </Panel>
  );
}
