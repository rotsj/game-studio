import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Settings,
  Swords,
  Infinity as Infinite,
  Warehouse,
  ChevronsRight,
  Play,
} from 'lucide-react';
import { audio } from './engine/AudioEngine';
import { useGameStore as useGame } from './store/useGameStore';
import { collected } from './game/salvage';
import { Guide, SettingsPanel, Wallet } from './ui/Shared';
import { CampaignMap } from './ui/CampaignMap';
import { HangarView } from './ui/HangarView';
import { BattleHUD } from './ui/BattleHUD';

function Home() {
  const { save, navigate, resume } = useGame();
  const [dialog, open] = useState<'settings' | 'guide' | null>(null);
  const sparks = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Ambient embers are compositor animations, independent of the battle clock.
    const animations = [...sparks.current!.children].map((spark, i) =>
      spark.animate(
        [
          { transform: 'translate(0,0)', opacity: 0 },
          { opacity: 1, offset: 0.35 },
          { transform: 'translate(50px,-135px)', opacity: 0 },
        ],
        { duration: 2800 + ((i * 673) % 3200), delay: -i * 725, iterations: Infinity },
      ),
    );
    return () => animations.forEach((a) => a.cancel());
  }, []);
  return (
    <section className="home">
      <div ref={sparks} className="embers" aria-hidden>
        {Array.from({ length: 18 }, (_, i) => (
          <i key={i} style={{ left: ((i * 37) % 95) + '%', top: 38 + ((i * 13) % 38) + '%' }} />
        ))}
      </div>
      <div className="home-tools">
        <Wallet />
        <button className="icon-btn" aria-label="Settings" onClick={() => open('settings')}>
          <Settings />
        </button>
      </div>
      <div className="cover-art">
        <h1 aria-label="Cyber Eternal Wars">
          <span>Cyber</span> <b>Eternal Wars</b>
        </h1>
        {save.battle && (
          <button className="resume" onClick={resume}>
            <Play size={16} fill="currentColor" /> Resume {save.battle.setup.mode}
          </button>
        )}
        <button
          className="primary campaign"
          aria-label="Campaign"
          onClick={() => navigate('campaign')}
        >
          <i className="wing" />
          <span>Campaign</span>
          <ChevronsRight strokeWidth={3} size={29} />
        </button>
        <nav className="modes">
          <button onClick={() => navigate('skirmish')}>
            <Swords />
            Skirmish
          </button>
          <button onClick={() => navigate('gauntlet')}>
            <Infinite />
            Gauntlet
          </button>
          <button aria-label="Hangar" onClick={() => navigate('hangar')}>
            {collected(save.progress) > save.progress.seen && (
              <span className="new-badge">New</span>
            )}
            <Warehouse />
            Hangar
          </button>
        </nav>
        <button className="guide-link" onClick={() => open('guide')}>
          <BookOpen size={17} />
          How to play
        </button>
      </div>
      {dialog === 'settings' && <SettingsPanel close={() => open(null)} />}
      {dialog === 'guide' && <Guide close={() => open(null)} />}
    </section>
  );
}

export default function App() {
  const { screen, battle, ready, notice, paused } = useGame();
  useEffect(() => {
    audio.setPlaying(
      screen === 'battle' && !paused && (battle?.phase === 'enemy' || battle?.phase === 'player'),
    );
  }, [screen, paused, battle?.phase]);
  if (!ready) return <div className="loading">Cyber Eternal Wars</div>;
  return (
    <main
      onClickCapture={(e) => {
        if ((e.target as HTMLElement).closest('button')) audio.play('click');
      }}
    >
      {screen === 'home' ? (
        <Home />
      ) : screen === 'hangar' ? (
        <HangarView />
      ) : screen === 'battle' ? (
        battle && <BattleHUD battle={battle} />
      ) : (
        <CampaignMap mode={screen} />
      )}
      {notice && (
        <button className="notice" onClick={() => useGame.setState({ notice: '' })}>
          {notice} ×
        </button>
      )}
    </main>
  );
}
