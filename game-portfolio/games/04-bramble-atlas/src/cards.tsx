import { useEffect, useRef, type PointerEvent } from 'react';
import { Icon } from './art';
import { cards, type Run } from './rules';

export type Selection = { id: string; index: number } | null;
export function CardPages({
  run,
  selected,
  select,
  choose,
  guide = false,
  reward = false,
  disabled = false,
  deny,
}: {
  run: Run;
  selected?: Selection;
  select?: (s: Selection) => void;
  choose: (id: string) => void;
  guide?: boolean;
  reward?: boolean;
  disabled?: boolean;
  deny?: (cost: number) => void;
}) {
  const gesture = useRef<{ pointer: number; index: number; box: DOMRect } | null>(null);
  useEffect(() => {
    if (disabled) gesture.current = null;
    const clear = () => {
      gesture.current = null;
    };
    document.addEventListener('visibilitychange', clear);
    return () => document.removeEventListener('visibilitychange', clear);
  }, [disabled]);
  const items = reward ? run.offered : run.hand;
  function cancel() {
    gesture.current = null;
    select?.(null);
  }
  function inside(e: PointerEvent, box: DOMRect) {
    return (
      e.clientX >= box.left &&
      e.clientX <= box.right &&
      e.clientY >= box.top &&
      e.clientY <= box.bottom
    );
  }
  return (
    <section
      className={reward ? 'rewards' : 'hand'}
      aria-label={reward ? 'Available specimens' : 'Your cards'}
    >
      {items.map((id, index) => {
        const card = cards.find((c) => c.id === id)!;
        const active = selected?.id === id && selected.index === index;
        const legal = reward || card.cost <= run.energy;
        const links = !reward && legal && run.chain.length > 0 && !run.chain.includes(card.kind);
        return (
          <button
            key={id + '-' + index}
            type="button"
            className={`leaf-card ${card.kind} ${active ? 'held' : ''} ${links ? 'links' : ''} ${guide && index === 0 ? 'beckon' : ''}`}
            data-card={reward ? undefined : id}
            data-reward={reward ? id : undefined}
            data-suit={card.kind}
            data-previewing={active || undefined}
            aria-label={`${card.name}. ${card.kind}. ${card.cost} light. ${card.text}${links ? '. Links your chain.' : ''}`}
            aria-disabled={!legal}
            disabled={disabled}
            onPointerDown={(e) => {
              if (reward || e.button !== 0 || !e.isPrimary || gesture.current) return;
              if (!legal) {
                deny?.(card.cost);
                return;
              }
              gesture.current = {
                pointer: e.pointerId,
                index,
                box: e.currentTarget.getBoundingClientRect(),
              };
              e.currentTarget.setPointerCapture(e.pointerId);
              select?.({ id, index });
            }}
            onPointerMove={(e) => {
              const g = gesture.current;
              if (g && g.pointer === e.pointerId && !inside(e, g.box)) cancel();
            }}
            onPointerUp={(e) => {
              const g = gesture.current;
              if (!g || g.pointer !== e.pointerId || g.index !== index) return;
              cancel();
              if (inside(e, g.box)) choose(id);
            }}
            onPointerCancel={(e) => {
              if (gesture.current?.pointer === e.pointerId) cancel();
            }}
            onLostPointerCapture={(e) => {
              if (gesture.current?.pointer === e.pointerId) cancel();
            }}
            onFocus={(e) => {
              if (!reward && legal && e.currentTarget.matches(':focus-visible'))
                select?.({ id, index });
            }}
            onBlur={() => {
              if (!gesture.current) select?.(null);
            }}
            onClick={(e) => {
              if (reward || e.detail === 0) {
                if (legal) {
                  cancel();
                  const hand = e.currentTarget.parentElement;
                  choose(id);
                  if (!reward && e.detail === 0)
                    requestAnimationFrame(() => {
                      if (!hand?.isConnected) return;
                      const pages = hand.querySelectorAll<HTMLButtonElement>('[data-card]');
                      const next = pages[Math.min(index, pages.length - 1)];
                      (
                        next ??
                        document.querySelector<HTMLButtonElement>('[data-action="end-turn"]')
                      )?.focus();
                    });
                } else deny?.(card.cost);
              }
            }}
          >
            <img className="specimen" decoding="async" src={`./plates/hand-${id}.webp`} alt="" draggable="false" />
            <span className="card-top">
              <span className="cost">
                <Icon name="light" />
                {card.cost}
              </span>
              <Icon name={card.kind} />
            </span>
            <span className="card-copy">
              <small>
                {card.kind}
                {links ? ' · linked' : ''}
              </small>
              <b>{card.name}</b>
              <span className="card-action">
                {card.text
                  .replace(' · rest this encounter', ' · once')
                  .replace('weaken next strike by', 'weaken')}
              </span>
            </span>
            {guide && index === 0 && (
              <span className="ghost-gesture" data-testid="ghost-gesture" aria-hidden="true">
                <Icon name="trail" />
              </span>
            )}
          </button>
        );
      })}
    </section>
  );
}
