import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  MACHINES,
  SYMBOLS,
  type ProductionRecord,
  type ShiftReceipt,
} from './factory';

export function Plate({
  id,
  className = '',
}: {
  id: string;
  className?: string;
}) {
  return (
    <svg className={'plate ' + className} aria-hidden="true" focusable="false">
      <use href={'./workshop/catalogue.svg#' + id} />
    </svg>
  );
}

const faceIndex = new Map(
  [...SYMBOLS, ...MACHINES].map((face, i) => [face.id, i]),
);

// All 112 live plates share one decoded surface. Large inspection art stays vector.
export function LineFace({
  id,
  className = '',
}: {
  id: string;
  className?: string;
}) {
  const i = faceIndex.get(id)!;
  return (
    <i
      className={'plate line-face ' + className}
      aria-hidden="true"
      style={{
        backgroundPosition:
          ((i % 16) * 100) / 15 + '% ' + (Math.floor(i / 16) * 100) / 6 + '%',
      }}
    />
  );
}

export function Inspector({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const card = ref.current;
    card?.showModal();
    if (card && opener?.closest('.reel,.machine-belt')) {
      const anchor = opener.getBoundingClientRect();
      const bounds = card.getBoundingClientRect();
      card.style.margin = '0';
      card.style.left =
        Math.max(6, Math.min(innerWidth - bounds.width - 6, anchor.left)) +
        'px';
      card.style.top =
        Math.max(
          6,
          Math.min(innerHeight - bounds.height - 6, anchor.bottom + 5),
        ) + 'px';
    }
    return () => {
      card?.close();
      opener?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <article className="inspect-paper">
        <div className="section-title">
          <span>Inspection card</span>
          <button aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        {children}
      </article>
    </dialog>
  );
}

export function Receipt({
  receipt,
  step,
  replay,
  shift,
  total,
}: {
  receipt: ShiftReceipt | undefined;
  step: number;
  replay: (i: number) => void;
  shift: number;
  total: number;
}) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = ref.current,
      row = list?.children[step] as HTMLElement | undefined;
    // Keep a pressed receipt row under the pointer until native click or cancellation.
    if (list && row && !list.querySelector('button:active'))
      list.scrollTop = Math.max(
        0,
        row.offsetTop - list.offsetTop - list.clientHeight * 0.35,
      );
  }, [step, receipt]);
  return (
    <aside className="ledger" aria-label="Production ledger">
      <div className="ledger-head">
        <span className="ledger-logo" aria-hidden="true">
          ▤
        </span>
        <div>
          <span className="overline">Accounts department</span>
          <h2>Shift receipt</h2>
        </div>
        <b className="serial">LF / {String(shift).padStart(3, '0')}</b>
      </div>
      {receipt ? (
        <>
          <div className="ledger-cols">
            <span>Operation</span>
            <span>Coins</span>
          </div>
          <ol ref={ref}>
            {receipt.records.map((record, i) => (
              <li key={i}>
                <button
                  className={step === i ? 'cursor' : ''}
                  aria-current={step === i ? 'step' : undefined}
                  onClick={() => replay(i)}
                >
                  <span className="seq">{String(i + 1).padStart(2, '0')}</span>
                  <span>
                    <b>{record.label}</b>
                    <small>{record.detail}</small>
                  </span>
                  <strong>
                    {record.coins > 0 ? '+' : ''}
                    {record.coins || '·'}
                  </strong>
                </button>
              </li>
            ))}
          </ol>
          <div className="ledger-total">
            <span>Shift output</span>
            <b>¤{total}</b>
          </div>
        </>
      ) : (
        <div className="unused">
          <img src="./workshop/press.svg" alt="" />
          <h3>Awaiting first shift</h3>
          <p>
            Draft a part and run the line. Each payout will print here in
            production order.
          </p>
        </div>
      )}
      <div className="receipt-foot">
        <i />
        <span>LUCKY FACTORY WORKS</span>
        <i />
      </div>
    </aside>
  );
}
export function CueLine({ record }: { record?: ProductionRecord }) {
  if (!record) return null;
  return (
    <div className={'cue-line ' + record.kind}>
      <img src="./workshop/flow.svg" alt="" />
      <b>{record.label}</b>
      <span>
        {record.coins
          ? (record.coins > 0 ? '+' : '') + record.coins + '¤'
          : record.kind === 'draw'
            ? record.slots.length + ' drawn'
            : record.detail.split(' · ')[0]}
      </span>
    </div>
  );
}

// Draw one lead through the gutters; every other participating socket keeps its rim.
export function MachineLead({ record }: { record: ProductionRecord }) {
  const ref = useRef<SVGSVGElement>(null);
  const [route, setRoute] = useState('');
  useLayoutEffect(() => {
    const layer = ref.current,
      bench = layer?.parentElement;
    if (!bench || !layer) return;
    const update = () => {
      const area = layer.getBoundingClientRect();
      const slot = bench
        .querySelectorAll('.reel button')
        [record.slots[0]]?.getBoundingClientRect();
      const machine = bench
        .querySelector('.machine-belt .actuating')
        ?.getBoundingClientRect();
      const stores = bench.querySelector('.stock')?.getBoundingClientRect();
      if (!machine || !stores) {
        setRoute('');
        return;
      }
      const startX = slot
        ? slot.right - area.left - 6
        : stores.right - area.left - 4;
      const startY = slot
        ? slot.bottom - area.top + 1
        : stores.bottom - area.top - 1;
      const endX = machine.left - area.left + machine.width / 2;
      const endY = machine.top - area.top + 3;
      const side = area.width - 3;
      setRoute(
        `M${startX} ${startY}H${side}V${endY - 6}H${endX}v6m-3 -3 3 3 3-3`,
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(bench);
    return () => observer.disconnect();
  }, [record]);
  return (
    <svg ref={ref} className="machine-lead" aria-hidden="true">
      {route && <path d={route} pathLength="1" />}
    </svg>
  );
}
