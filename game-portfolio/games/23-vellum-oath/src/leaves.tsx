import type { ButtonHTMLAttributes } from 'react';
import { CARD, SCHOOLS, cardText, type School } from './content';
import type { Law } from './rules';

export const schoolNumber = (school: School) => SCHOOLS.findIndex((s) => s.id === school);

export function Wax({ school, cracked = false }: { school: School; cracked?: boolean }) {
  return (
    <i
      aria-hidden="true"
      className={'wax' + (cracked ? ' fracture' : '')}
      style={{ backgroundPositionX: (cracked ? 4 : schoolNumber(school)) * 12.5 + '%' }}
    />
  );
}

export function Portrait({ house }: { house: number }) {
  return (
    <div className="portrait" aria-hidden="true">
      <img className="pigment" src={'./folio/house-' + house + '.webp'} alt="" />
      <img className="engraving" src={'./folio/crest-' + house + '.svg'} alt="" />
    </div>
  );
}

export function Leaf({
  id,
  price,
  up,
  resonant,
  teach,
  children,
  readOnly,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  id: string;
  price: number;
  up?: boolean;
  resonant?: boolean;
  teach?: boolean;
  readOnly?: boolean;
}) {
  const x = CARD[id],
    index = Number(id.split('-')[1]);
  const art = (
    <>
      <span className="card-cost">{price}</span>
      {resonant && <span className="card-res">Res.</span>}
      <span
        className="print"
        aria-hidden="true"
        style={{
          backgroundImage: 'url(./folio/clauses-' + x.school + '.webp)',
          backgroundPosition: (index % 3) * 50 + '% ' + Math.floor(index / 3) * 20 + '%',
        }}
      />
      <b>
        {x.name}
        {up && ' +'}
      </b>
      <small>{cardText(x, up)}</small>
      <span className="card-school">
        <i aria-hidden="true" />
        {SCHOOLS[schoolNumber(x.school)].name}
        <i aria-hidden="true" />
      </span>
      {up && (
        <span className="raised">
          <Wax school={x.school} />
        </span>
      )}
      {teach && (
        <span className="ghost-hand" aria-hidden="true">
          ↑
        </span>
      )}
      {children}
    </>
  );
  return readOnly ? (
    <article className={props.className} data-card={id} aria-label={x.name}>
      {art}
    </article>
  ) : (
    <button
      {...props}
      data-card={id}
      aria-label={x.name + '. ' + cardText(x, up) + '. Cost ' + price}
    >
      {art}
    </button>
  );
}

export function LawSlot({
  law,
  slot,
  onBreak,
  forecast,
}: {
  law?: Law;
  slot: number;
  onBreak: () => void;
  forecast?: string;
}) {
  if (!law)
    return (
      <div className="empty-law">
        <i aria-hidden="true">{slot ? 'II' : 'I'}</i>
        <span>
          Seal a law<small>{forecast || '2 ink · lasting effect'}</small>
        </span>
      </div>
    );
  const card = CARD[law.id];
  return (
    <button
      data-break={slot}
      onClick={onBreak}
      title={card.law}
      aria-label={
        'Break ' +
        card.name +
        ', ' +
        law.charges +
        ' beats left, ' +
        (7 + law.charges * 2) +
        ' piercing, +2 debt' +
        (law.charges >= 2 ? ', +1 ink' : '')
      }
    >
      <Wax school={card.school} />
      <span>
        <b>{card.name}</b>
        <small>
          {law.charges} beats · {7 + law.charges * 2} pierce
        </small>
      </span>
      <em>Break</em>
    </button>
  );
}
