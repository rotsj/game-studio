import { DeterministicPRNG } from '@nullbound/core';

export type Clue = { id: string; title: string; text: string };
export type Component = {
  id: string;
  label: string;
  prompt: string;
  answer: string;
  choices: string[];
  evidence: string[];
  contradictions: Record<string, string>;
};
export type Relationship = { records: [string, string]; reading: string };
export type Case = {
  title: string;
  date: string;
  question: string;
  clues: Clue[];
  relationships: Relationship[];
  components: Component[];
};

type Detail = [string, string, string];
type Part = Omit<Component, 'id'>;
const part = (
  label: string,
  prompt: string,
  answer: string,
  choices: string[],
  evidence: string[],
  contradictions: Record<string, string>,
): Part => ({ label, prompt, answer, choices, evidence, contradictions });
const arrangeChoices = (title: string, index: number, choices: string[]) => {
  const seed = [...title].reduce(
    (hash, character) => (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0,
    index + 79,
  );
  const prng = new DeterministicPRNG(seed);
  const result = [...choices];
  for (let i = result.length - 1; i > 0; i--) {
    const j = prng.nextInt(0, i);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};
const caseFile = (
  title: string,
  date: string,
  question: string,
  clues: Detail[],
  components: Part[],
  relationships: [string, string, string][],
): Case => ({
  title,
  date,
  question,
  clues: clues.map(([id, title, text]) => ({ id, title, text })),
  components: components.map((component, index) => ({
    ...component,
    id: `c${index + 1}`,
    choices: arrangeChoices(title, index, component.choices),
  })),
  relationships: relationships.map(([a, b, reading]) => ({ records: [a, b], reading })),
});

const wrong = (first: string, second: string, firstWhy: string, secondWhy: string) => ({
  [first]: firstWhy,
  [second]: secondWhy,
});
export const cases: Case[] = [
  caseFile(
    'The Blue Postmark',
    '3 MARCH 1926',
    'Resolve the impossible letter before the blue train leaves.',
    [
      ['a', 'Envelope', 'Delivered on 3 March; its blue postmark says 5 March.'],
      ['b', 'Die register', 'The blue cancelling die was withdrawn on 1 March.'],
      ['c', 'Shaw diary', 'Evelyn wrote: “Leave before the blue train; use the ledger ink.”'],
      ['d', 'Ink assay', 'The address matches Shaw’s blue railway-ledger ink.'],
      ['e', 'Porter statement', 'Vale stayed on Platform 4 while its clock read 23:40.'],
      ['f', 'Clock repair', 'Platform 4’s clock stopped on 2 March; it is not postal time.'],
    ],
    [
      part(
        'AUTHOR',
        'Who prepared the false-dated letter?',
        'Evelyn Shaw',
        ['Evelyn Shaw', 'Porter Vale', 'M. Ardent'],
        ['c', 'd'],
        wrong(
          'Porter Vale',
          'M. Ardent',
          'Vale’s broken-clock statement never accounts for Shaw’s ledger ink.',
          'No Ardent record accounts for the instruction or the ink.',
        ),
      ),
      part(
        'CLAIM',
        'What was the mark meant to imply?',
        'A later dispatch',
        ['A later dispatch', 'A railway delay', 'A new route'],
        ['a', 'b'],
        wrong(
          'A railway delay',
          'A new route',
          'A train delay cannot use a die retired two days earlier.',
          'The date is supplied by a cancelled die, not a route.',
        ),
      ),
      part(
        'METHOD',
        'How was the date made impossible?',
        'A retired cancelling die was reused',
        [
          'A retired cancelling die was reused',
          'The station clock was trusted',
          'The envelope crossed midnight',
        ],
        ['a', 'b'],
        wrong(
          'The station clock was trusted',
          'The envelope crossed midnight',
          'The repair record says the platform clock is irrelevant to postal time.',
          'Midnight cannot make a 5 March cancellation arrive on 3 March.',
        ),
      ),
    ],
    [
      [
        'a',
        'b',
        'The impossible date is physical: the mark comes from a die already removed from service.',
      ],
      ['c', 'd', 'Shaw’s instruction and the address ink identify one hand.'],
      ['e', 'f', 'These records explain why Vale’s apparent alibi is not a postal timeline.'],
    ],
  ),
  caseFile(
    'Ash at Noon',
    '11 APRIL 1926',
    'Explain why the noon telegram burned without a wind.',
    [
      ['a', 'Telegram stub', 'The message ends: “the seal is beneath the north grate.”'],
      ['b', 'Ash tray', 'Cold ash holds two fresh matches but no charred grate fuel.'],
      ['c', 'Weather card', 'No wind was recorded between 10:00 and 14:00.'],
      ['d', 'Hearth sketch', 'A bellows behind the grate points directly at the desk.'],
      ['e', 'Porter rota', 'The night porter finished at 06:00.'],
      ['f', 'Soot line', 'Soot lies on the desk side of the paper, blown out from the hearth.'],
    ],
    [
      part(
        'MOTIVE',
        'Why was this telegram targeted?',
        'It named the north-grate secret',
        ['It named the north-grate secret', 'It was misdelivered', 'It carried a weather warning'],
        ['a', 'e'],
        wrong(
          'It was misdelivered',
          'It carried a weather warning',
          'The porter’s rota does not make a misdelivery at noon.',
          'The stub is about a seal, not weather.',
        ),
      ),
      part(
        'CAUSE',
        'What moved the flame toward the telegram?',
        'A hand-worked draft',
        ['A hand-worked draft', 'A chimney collapse', 'A noon gale'],
        ['c', 'f'],
        wrong(
          'A chimney collapse',
          'A noon gale',
          'A collapse would drop soot from above, not blow it deskward.',
          'The weather card records no wind.',
        ),
      ),
      part(
        'METHOD',
        'Which tool created that draft?',
        'The hidden bellows',
        ['The hidden bellows', 'A broken window', 'The furnace fan'],
        ['d', 'f'],
        wrong(
          'A broken window',
          'The furnace fan',
          'The soot direction begins at the hearth, not a window.',
          'The sketch documents a manual bellows aimed at the desk.',
        ),
      ),
    ],
    [
      ['c', 'f', 'Still air outside and deskward soot inside rule out a natural draft.'],
      ['d', 'f', 'The drawn bellows supplies the exact direction recorded in soot.'],
      [
        'a',
        'e',
        'The message gives a motive while the rota removes the convenient porter suspect.',
      ],
    ],
  ),
  caseFile(
    'The Borrowed Voice',
    '19 MAY 1926',
    'Identify the source of a caller who recited an obsolete archive code.',
    [
      ['a', 'Call ledger', 'The caller repeats every word, including a pause after “nine”.'],
      ['b', 'Cylinder sleeve', 'Marked “Archive orientation, 1924”.'],
      ['c', 'Change order', 'The old code still opens the service desk.'],
      ['d', 'Wax fleck', 'Black recording wax was found in the speaking tube.'],
      ['e', 'Telephone test', 'The outside line had no parallel connection.'],
      ['f', 'Key cabinet', 'The service key hangs sealed in its numbered hook.'],
    ],
    [
      part(
        'SOURCE',
        'Whose voice did the caller use?',
        'An archive orientation recording',
        ['An archive orientation recording', 'A live tapped telephone', 'A stolen service key'],
        ['a', 'b'],
        wrong(
          'A live tapped telephone',
          'A stolen service key',
          'A live speaker does not repeat an instructional pause word-for-word.',
          'A key has no voice to replay.',
        ),
      ),
      part(
        'ACCESS',
        'What did the old code still open?',
        'The service desk',
        ['The service desk', 'The vault', 'The key cabinet'],
        ['c', 'f'],
        wrong(
          'The vault',
          'The key cabinet',
          'The change order names the service desk, not the vault.',
          'The cabinet seal proves it was not opened.',
        ),
      ),
      part(
        'METHOD',
        'How was the recording fed into the call?',
        'Through the speaking tube',
        ['Through the speaking tube', 'Through a parallel line', 'Through a hidden receiver'],
        ['d', 'e'],
        wrong(
          'Through a parallel line',
          'Through a hidden receiver',
          'The line test found no second connection.',
          'The wax fleck is physical evidence of a cylinder near the tube.',
        ),
      ),
    ],
    [
      ['a', 'b', 'The repeated pause matches a fixed orientation recording.'],
      ['d', 'e', 'Wax in the tube and an intact external line constrain the route inside.'],
      ['c', 'f', 'The obsolete code granted limited access; sealed keys rule out broader theft.'],
    ],
  ),
  caseFile(
    'Rain on the Inside',
    '2 JUNE 1926',
    'Locate the missing file from the direction its rain travelled.',
    [
      ['a', 'Drip map', 'Water marks rise from the folder’s lower edge toward its tab.'],
      ['b', 'Roof plan', 'The cistern hatch sits over the records room.'],
      ['c', 'Copper stain', 'Verdigris coats the file clasp and its folded corner.'],
      ['d', 'Basement ledger', 'No one entered the floor-safe corridor that day.'],
      ['e', 'Clock dust', 'The clock recess was dry behind an undisturbed cobweb.'],
      ['f', 'Hatch chalk', 'Fresh boot chalk marks the ladder to the cistern hatch.'],
    ],
    [
      part(
        'PLACE',
        'Where was the file concealed?',
        'Inside the roof cistern',
        ['Inside the roof cistern', 'Under the floor safe', 'Behind the clock'],
        ['b', 'c'],
        wrong(
          'Under the floor safe',
          'Behind the clock',
          'The basement ledger removes the safe corridor from the route.',
          'The dry recess cannot make rising water marks.',
        ),
      ),
      part(
        'ROUTE',
        'How did someone reach it?',
        'By the cistern ladder',
        ['By the cistern ladder', 'Through the basement', 'Through the clock recess'],
        ['b', 'f'],
        wrong(
          'Through the basement',
          'Through the clock recess',
          'No basement entry was logged.',
          'The clock recess was undisturbed and dry.',
        ),
      ),
      part(
        'TRACE',
        'What ties the file to that place?',
        'Copper-pipe verdigris',
        ['Copper-pipe verdigris', 'Rain from an open window', 'Mould from the safe'],
        ['a', 'c'],
        wrong(
          'Rain from an open window',
          'Mould from the safe',
          'The marks rose against gravity from a soaked edge.',
          'The clasp has fresh copper verdigris, not mould.',
        ),
      ),
    ],
    [
      [
        'a',
        'c',
        'Reversed drips and copper staining show immersion, not rain falling onto a desk.',
      ],
      ['b', 'f', 'The plan’s hatch and fresh ladder chalk establish a practical route.'],
      ['d', 'e', 'Both alternative hiding places are independently contradicted.'],
    ],
  ),
  caseFile(
    'The Unwritten Reply',
    '23 JULY 1926',
    'Separate a copied reply from the question it pretends to answer.',
    [
      ['a', 'Carbon sheet', 'Faint reversed writing lies beneath the reply.'],
      ['b', 'Old docket', 'A 1923 complaint uses “without prejudice”.'],
      ['c', 'Typewriter wear', 'Both pages share a chipped lowercase e.'],
      [
        'd',
        'Travel calendar',
        'The supposed questioner was abroad before the reply; their travel journal says no question was sent.',
      ],
      ['e', 'Postbag log', 'No incoming letter was sorted that morning.'],
      ['f', 'Margin note', 'The reply was filed under the 1923 docket before correction.'],
    ],
    [
      part(
        'SOURCE',
        'Which matter supplied the reply?',
        'The 1923 complaint',
        ['The 1923 complaint', 'A private séance', 'A new question'],
        ['b', 'f'],
        wrong(
          'A private séance',
          'A new question',
          'The docket number and phrase are archival, not supernatural.',
          'The reply was filed before any new incoming letter.',
        ),
      ),
      part(
        'ACT',
        'What happened to the reply?',
        'It was carbon-copied from the old docket',
        [
          'It was carbon-copied from the old docket',
          'Its dates were forged',
          'It was dictated anew',
        ],
        ['a', 'c'],
        wrong(
          'Its dates were forged',
          'It was dictated anew',
          'Reversed carbon text and matching typewear concern copying, not merely dates.',
          'New dictation would not leave reversed under-text.',
        ),
      ),
      part(
        'CONTRADICTION',
        'Why could it not answer a real new question?',
        'The alleged sender denied sending a question',
        [
          'The alleged sender denied sending a question',
          'The postbag was late',
          'The typewriter was broken',
        ],
        ['d', 'e'],
        wrong(
          'The postbag was late',
          'The typewriter was broken',
          'No incoming letter was logged at all.',
          'The chipped e is consistent across copied sheets.',
        ),
      ),
    ],
    [
      ['a', 'c', 'Carbon transfer and repeated typewear identify a copied physical source.'],
      ['b', 'f', 'The phrase and premature docket filing point to 1923.'],
      [
        'd',
        'e',
        'The sender’s explicit denial and empty incoming log remove the supposed new question.',
      ],
    ],
  ),
  caseFile(
    'The Ninth Seal',
    '9 AUGUST 1926',
    'Read five anomalies as preparation rather than coincidence.',
    [
      ['a', 'Wax registry', 'Each earlier letter bears the same flaw in its ninth wax ring.'],
      ['b', 'Margin cipher', 'First letters of the notes spell REHEARSE.'],
      ['c', 'Route chart', 'Five addresses ring the central archive.'],
      ['d', 'Night order', 'A delivery route enters the archive at 02:00 on 10 August.'],
      ['e', 'Seal press', 'The flawed ring was cut from a portable press.'],
      ['f', 'Watch roster', 'Only skeleton night staff are scheduled.'],
    ],
    [
      part(
        'PATTERN',
        'What links the earlier letters?',
        'A deliberate rehearsal',
        ['A deliberate rehearsal', 'Messages from the future', 'Unrelated accidents'],
        ['a', 'b'],
        wrong(
          'Messages from the future',
          'Unrelated accidents',
          'A portable flawed press and acrostic are human preparation.',
          'The shared ninth-ring flaw is repeated manufacture.',
        ),
      ),
      part(
        'TARGET',
        'What place was tested?',
        'The central archive',
        ['The central archive', 'The railway station', 'The post office'],
        ['c', 'd'],
        wrong(
          'The railway station',
          'The post office',
          'The route chart closes around the archive, and the order enters it.',
          'Neither the ring nor night route targets the post office.',
        ),
      ),
      part(
        'WINDOW',
        'When was the attempt planned?',
        'During the 02:00 night delivery',
        ['During the 02:00 night delivery', 'At noon sorting', 'After the morning rota'],
        ['d', 'f'],
        wrong(
          'At noon sorting',
          'After the morning rota',
          'The signed order specifies 02:00.',
          'The weakness is the skeleton night staff.',
        ),
      ),
    ],
    [
      ['a', 'e', 'The shared flaw comes from one portable press.'],
      ['b', 'c', 'REHEARSE is paired with addresses laid around a specific building.'],
      ['d', 'f', 'Route time and weak staffing create a concrete theft window.'],
    ],
  ),
  caseFile(
    'The Glass Witness',
    '17 SEPTEMBER 1926',
    'Explain an entry into a sealed conservatory.',
    [
      ['a', 'Vent sketch', 'The roof vent opens above the west fern bench.'],
      ['b', 'Pollen ledger', 'Fern spores coat the gardener’s cuff.'],
      ['c', 'Key register', 'The duplicate key remains waxed in its drawer.'],
      ['d', 'Glass shard', 'A shard lies outside the window, not inside.'],
      ['e', 'Ladder store', 'The gardener signed out the short roof ladder at dawn.'],
      ['f', 'Curator note', 'The curator’s sleeves carry restoration dust, not pollen.'],
    ],
    [
      part(
        'VISITOR',
        'Who entered the conservatory?',
        'The gardener',
        ['The gardener', 'The curator', 'No one'],
        ['b', 'e'],
        wrong(
          'The curator',
          'No one',
          'The curator has restoration dust; the gardener has spores and the ladder.',
          'Fresh spores and a signed ladder are a route, not an absence.',
        ),
      ),
      part(
        'ENTRY',
        'Where did the visitor enter?',
        'The roof vent',
        ['The roof vent', 'The duplicate-key door', 'The broken window'],
        ['a', 'd'],
        wrong(
          'The duplicate-key door',
          'The broken window',
          'The duplicate key’s wax is intact.',
          'Glass outside means the pane was struck from within or staged.',
        ),
      ),
      part(
        'MEANS',
        'What made entry possible?',
        'The short roof ladder',
        ['The short roof ladder', 'A copied key', 'A tunnel'],
        ['a', 'e'],
        wrong(
          'A copied key',
          'A tunnel',
          'No door key was used.',
          'The vent is a roof route and the ladder is logged.',
        ),
      ),
    ],
    [
      ['a', 'e', 'The vent’s position and signed ladder form a usable route.'],
      ['b', 'f', 'Pollen distinguishes gardener from curator without an arbitrary accusation.'],
      ['c', 'd', 'An intact key seal and outside glass defeat obvious staged entries.'],
    ],
  ),
  caseFile(
    'The Fifth Bell',
    '28 SEPTEMBER 1926',
    'Reconcile five bells with a radio hour.',
    [
      ['a', 'Bell log', 'Five strikes were recorded while the hall clock read 10:00.'],
      ['b', 'Pocket watch', 'The visitor’s watch was set by radio time.'],
      ['c', 'Clock key', 'Brass filings lie inside the clerk’s desk.'],
      ['d', 'Radio bulletin', 'The broadcast announced 09:00 during the fifth strike.'],
      ['e', 'Bellrope inspection', 'The bell mechanism was clean and correctly tensioned.'],
      ['f', 'Clerk memo', 'The clerk alone could wind the public clock.'],
    ],
    [
      part(
        'ALTERER',
        'Who changed the public time?',
        'The clerk',
        ['The clerk', 'The bellringer', 'The visitor'],
        ['c', 'f'],
        wrong(
          'The bellringer',
          'The visitor',
          'The bellrope inspection clears the bell mechanism.',
          'Only the clerk held the clock-winding authority.',
        ),
      ),
      part(
        'OBJECT',
        'What was altered?',
        'The public clock',
        ['The public clock', 'The bell', 'The visitor’s watch'],
        ['a', 'd'],
        wrong(
          'The bell',
          'The visitor’s watch',
          'The bell counted five correctly against radio 09:00.',
          'The watch was set by radio, the independent reference.',
        ),
      ),
      part(
        'PROOF',
        'What proves the discrepancy?',
        'The radio bulletin during the fifth strike',
        ['The radio bulletin during the fifth strike', 'A missed chime', 'A late visitor'],
        ['b', 'd'],
        wrong(
          'A missed chime',
          'A late visitor',
          'Five strikes were recorded and the mechanism was sound.',
          'The radio is independent of the visitor.',
        ),
      ),
    ],
    [
      ['a', 'd', 'The same moment has two times: the public clock, not the bell count, is wrong.'],
      ['c', 'f', 'Brass filings gain meaning because the clerk alone could wind the clock.'],
      ['b', 'e', 'An independent radio-set watch and sound bell remove the other moving parts.'],
    ],
  ),
  caseFile(
    'Ledger of Salt',
    '6 OCTOBER 1926',
    'Identify how a customs total vanished while its signature stayed.',
    [
      ['a', 'Invoice', 'The total is pale; the signature beneath it remains dark.'],
      ['b', 'Carbon sheet', 'Salt crystals sit between its fibres.'],
      ['c', 'Harbour tide', 'High water reached the customs steps at dawn.'],
      ['d', 'Captain’s hand', 'The signature matches the manifest exactly.'],
      ['e', 'Paper test', 'Fresh water blurs total and signature equally.'],
      ['f', 'Quay watch', 'A parcel was carried from the steps before opening.'],
    ],
    [
      part(
        'ACT',
        'What happened to the carbon total?',
        'It was washed away',
        ['It was washed away', 'It was overwritten', 'It was never entered'],
        ['a', 'b'],
        wrong(
          'It was overwritten',
          'It was never entered',
          'Salt sits in the fibres, not a new ink layer.',
          'A pale erased area remains where the total was.',
        ),
      ),
      part(
        'LIQUID',
        'What was used for the wash?',
        'Seawater',
        ['Seawater', 'Fresh water', 'Ink solvent'],
        ['b', 'e'],
        wrong(
          'Fresh water',
          'Ink solvent',
          'Fresh water would blur the signature too.',
          'Solvent cannot leave harbour salt crystals.',
        ),
      ),
      part(
        'OPPORTUNITY',
        'Where could it happen unseen?',
        'At the dawn tide on the customs steps',
        ['At the dawn tide on the customs steps', 'At the captain’s desk', 'In the postbag'],
        ['c', 'f'],
        wrong(
          'At the captain’s desk',
          'In the postbag',
          'Tide and carried parcel place the material at the steps.',
          'No post route reaches harbour water at dawn.',
        ),
      ),
    ],
    [
      [
        'a',
        'e',
        'The surviving signature distinguishes selective washing from fresh-water damage.',
      ],
      ['b', 'c', 'Salt crystals become seawater evidence when tide reached the steps.'],
      ['c', 'f', 'Timing and the pre-opening parcel supply an actual opportunity.'],
    ],
  ),
  caseFile(
    'Portrait Without Eyes',
    '20 OCTOBER 1926',
    'Restore the correct identity after two portraits were rehung.',
    [
      ['a', 'Frame label', 'Fresh glue covers an older torn label.'],
      ['b', 'Restorer receipt', 'Two adjacent frames were opened together.'],
      ['c', 'Family album', 'The elder heir wears a left-hand signet ring.'],
      ['d', 'Portrait ring', 'The sitter in the “younger” frame wears a left-hand signet.'],
      ['e', 'Naming register', 'The heirs’ names and births were never changed.'],
      ['f', 'Pigment report', 'Both portraits are original to the same commission.'],
    ],
    [
      part(
        'ERROR',
        'What made the identification wrong?',
        'The frame labels were swapped',
        [
          'The frame labels were swapped',
          'The painter invented both sitters',
          'The heir changed names',
        ],
        ['a', 'b'],
        wrong(
          'The painter invented both sitters',
          'The heir changed names',
          'The receipt concerns frames, not paint.',
          'The naming register rules out a legal change.',
        ),
      ),
      part(
        'IDENTITY',
        'Which pictured sitter is the elder heir?',
        'The sitter in the “younger” frame',
        ['The sitter in the “younger” frame', 'The sitter in the “elder” frame', 'Neither sitter'],
        ['c', 'd'],
        wrong(
          'The sitter in the “elder” frame',
          'Neither sitter',
          'The album assigns the elder’s left-hand ring to the other image.',
          'The matching original portraits are not inventions.',
        ),
      ),
      part(
        'SCOPE',
        'What changed during restoration?',
        'The frames, not the paintings',
        ['The frames, not the paintings', 'The paintings, not the frames', 'The heirs’ records'],
        ['b', 'f'],
        wrong(
          'The paintings, not the frames',
          'The heirs’ records',
          'Pigment confirms originals; the receipt documents frame opening.',
          'The naming register is unchanged.',
        ),
      ),
    ],
    [
      ['a', 'b', 'Fresh glue and two opened frames establish the swap mechanism.'],
      ['c', 'd', 'The family ring convention identifies the sitter despite the label.'],
      ['e', 'f', 'Records and pigment remove identity-change and forgery stories.'],
    ],
  ),
  caseFile(
    'The Locked Map',
    '4 NOVEMBER 1926',
    'Find a map that never reached any reported destination.',
    [
      ['a', 'Tube weight', 'The “empty” tube weighs twice its listed brass weight.'],
      ['b', 'X-ray note', 'A circular seam sits beneath the tube cap.'],
      ['c', 'Cabinet dust', 'The north cabinet has not moved in months.'],
      ['d', 'Platform report', 'No parcel was logged at the station.'],
      ['e', 'Courier statement', 'The courier never released the tube.'],
      ['f', 'Cap scrape', 'Fresh tool marks circle the cap’s inner rim.'],
    ],
    [
      part(
        'PLACE',
        'Where was the map left?',
        'In the tube’s false bottom',
        ['In the tube’s false bottom', 'Behind the north cabinet', 'Under the station platform'],
        ['a', 'b'],
        wrong(
          'Behind the north cabinet',
          'Under the station platform',
          'The cabinet has not moved and the tube is overweight.',
          'No parcel was logged and the courier kept the tube.',
        ),
      ),
      part(
        'CONTAINER',
        'What concealed the map?',
        'A false bottom beneath the cap',
        ['A false bottom beneath the cap', 'A rolled lining', 'A wax packet'],
        ['b', 'f'],
        wrong(
          'A rolled lining',
          'A wax packet',
          'The X-ray sees a circular seam and scratches follow the cap rim.',
          'No wax is recorded; the mechanism is structural.',
        ),
      ),
      part(
        'EXCLUSION',
        'Why are the reported drop sites false?',
        'The courier retained the tube',
        ['The courier retained the tube', 'The cabinet was relabelled', 'The platform was closed'],
        ['d', 'e'],
        wrong(
          'The cabinet was relabelled',
          'The platform was closed',
          'Relabelling cannot move months of dust.',
          'The report says no parcel was logged, while the courier kept the tube.',
        ),
      ),
    ],
    [
      ['a', 'b', 'Excess weight plus X-ray seam indicate volume hidden in the tube.'],
      ['b', 'f', 'The seam and cap scratches describe one opened false-bottom mechanism.'],
      ['c', 'd', 'Both alleged destinations have independent negative records.'],
    ],
  ),
  caseFile(
    'The Ninth Seal: Afterword',
    '9 NOVEMBER 1926',
    'Determine how the attempted archive theft was stopped.',
    [
      ['a', 'Training circular', 'Each earlier anomaly is copied as a staff exercise.'],
      ['b', 'Night watch log', 'A guard challenged a false delivery at the service door.'],
      ['c', 'Route chart', 'The delivery repeats the earlier ring around the archive.'],
      ['d', 'Returned seal', 'The cancelled pass bears the portable press’s ninth-ring flaw.'],
      ['e', 'Guard notes', 'The guard asked for the carrier’s route sequence.'],
      [
        'f',
        'Arrest ledger',
        'No suspect was arrested; the carrier fled after dropping the cancelled pass.',
      ],
    ],
    [
      part(
        'DEFENCE',
        'What stopped the attempt?',
        'A staff challenge based on the rehearsal pattern',
        [
          'A staff challenge based on the rehearsal pattern',
          'The seal became magical',
          'The thief abandoned the city beforehand',
        ],
        ['a', 'e'],
        wrong(
          'The seal became magical',
          'The thief abandoned the city beforehand',
          'The circular made the pattern a human exercise.',
          'The guard log records a live challenge at the door.',
        ),
      ),
      part(
        'DETECTION',
        'Which sign exposed the delivery?',
        'Its repeated ring route',
        ['Its repeated ring route', 'A forged signature', 'A broken lock'],
        ['c', 'e'],
        wrong(
          'A forged signature',
          'A broken lock',
          'The guard specifically tested route sequence.',
          'The attempt stopped at the service door before entry.',
        ),
      ),
      part(
        'OUTCOME',
        'What happened to the carrier?',
        'He fled, leaving the cancelled pass',
        ['He fled, leaving the cancelled pass', 'He was arrested', 'He delivered the archive seal'],
        ['d', 'f'],
        wrong(
          'He was arrested',
          'He delivered the archive seal',
          'The ledger expressly records no arrest.',
          'The recovered item is a cancelled pass.',
        ),
      ),
    ],
    [
      ['a', 'e', 'Staff trained on anomalies used the route sequence as a live challenge.'],
      ['c', 'd', 'Route and pass both repeat the earlier portable-press rehearsal.'],
      ['b', 'f', 'The watch log confirms the encounter; the arrest ledger clarifies escape.'],
    ],
  ),
];

export type Save = {
  version: 6;
  started: boolean;
  caseIndex: number;
  found: string[];
  conclusions: Record<string, string>;
  mistakes: number;
  totalMistakes: number;
  solved: number;
  hints: number;
  ended: boolean;
  best: number;
  unlocked: number;
  /** Correct deductions in the current unbanked chain. */
  chain: number;
  /** Distinction currently at risk in this dossier. */
  stake: number;
  /** Distinction safely recorded in the archive. */
  score: number;
  /** Remaining objections before the dossier is lost. */
  integrity: number;
  /** Doubles the next deduction, but makes a contradiction cost two objections. */
  risk: boolean;
  /** True when a dossier ended by exhausting its objections. */
  failed: boolean;
  /** The close-out award shown after a dossier advances. */
  lastBonus: number;
  /** Score secured before this dossier began; retries cannot carry its wagers forward. */
  stageStartScore: number;
};
export type StageRule = {
  name: string;
  integrity: number;
  baseScore: number;
  bonusMultiplier: number;
  firstErrorCost: number;
  description: string;
};
const stages: readonly StageRule[] = [
  {
    name: 'Open files',
    integrity: 3,
    baseScore: 100,
    bonusMultiplier: 1,
    firstErrorCost: 1,
    description: 'Three objections; close a file with unused records and objections for a careful-reading award.',
  },
  {
    name: 'Pressure files',
    integrity: 3,
    baseScore: 125,
    bonusMultiplier: 1.25,
    firstErrorCost: 2,
    description: 'Three objections; the first false conclusion costs two objections, while each secured conclusion is worth more.',
  },
  {
    name: 'Sealed files',
    integrity: 2,
    baseScore: 150,
    bonusMultiplier: 1.5,
    firstErrorCost: 1,
    description: 'Two objections; late files pay highest distinction but leave little room for a false seal.',
  },
];
export const stageRule = (caseIndex: number): StageRule =>
  stages[Math.min(stages.length - 1, Math.max(0, Math.floor(caseIndex / 4)))]!;
export const fresh = (best = 0, unlocked = 0): Save => ({
  version: 6,
  started: false,
  caseIndex: 0,
  found: [],
  conclusions: {},
  mistakes: 0,
  totalMistakes: 0,
  solved: 0,
  hints: 0,
  ended: false,
  best,
  unlocked,
  chain: 0,
  stake: 0,
  score: 0,
  integrity: stageRule(0).integrity,
  risk: false,
  failed: false,
  lastBonus: 0,
  stageStartScore: 0,
});
type V4Save = Omit<
  Save,
  'version' | 'chain' | 'stake' | 'score' | 'integrity' | 'risk' | 'failed' | 'lastBonus' | 'stageStartScore'
> & {
  version: 4;
};
type V5Save = Omit<Save, 'version' | 'stageStartScore'> & { version: 5 };
const nonNegativeInteger = (value: unknown) => Number.isInteger(value) && Number(value) >= 0;
const validV4 = (v: unknown): v is V4Save => {
  if (!v || typeof v !== 'object') return false;
  const s = v as V4Save;
  return (
    s.version === 4 &&
    ['started', 'ended'].every((k) => typeof s[k as keyof V4Save] === 'boolean') &&
    ['caseIndex', 'mistakes', 'totalMistakes', 'solved', 'hints', 'best', 'unlocked'].every((k) =>
      nonNegativeInteger(s[k as keyof V4Save]),
    ) &&
    s.caseIndex < cases.length &&
    s.unlocked < cases.length &&
    s.solved <= cases.length &&
    s.best <= 100 &&
    Array.isArray(s.found) &&
    new Set(s.found).size === s.found.length &&
    s.found.every((id) => cases[s.caseIndex].clues.some((c) => c.id === id)) &&
    !!s.conclusions &&
    typeof s.conclusions === 'object' &&
    Object.entries(s.conclusions).every(([id, value]) =>
      cases[s.caseIndex].components.some((c) => c.id === id && c.answer === value),
    )
  );
};
const validV5 = (v: unknown): v is V5Save => {
  if (!v || typeof v !== 'object') return false;
  const s = v as V5Save;
  return (
    s.version === 5 &&
    ['started', 'ended', 'risk', 'failed'].every((k) => typeof s[k as keyof V5Save] === 'boolean') &&
    ['caseIndex', 'mistakes', 'totalMistakes', 'solved', 'hints', 'best', 'unlocked', 'chain', 'stake', 'score', 'integrity', 'lastBonus'].every(
      (k) => nonNegativeInteger(s[k as keyof V5Save]),
    ) &&
    s.caseIndex < cases.length &&
    s.unlocked < cases.length &&
    s.solved <= cases.length &&
    s.best <= 100 &&
    s.integrity <= stageRule(s.caseIndex).integrity &&
    Array.isArray(s.found) &&
    new Set(s.found).size === s.found.length &&
    s.found.every((id) => cases[s.caseIndex].clues.some((c) => c.id === id)) &&
    !!s.conclusions &&
    typeof s.conclusions === 'object' &&
    Object.entries(s.conclusions).every(([id, value]) =>
      cases[s.caseIndex].components.some((c) => c.id === id && c.answer === value),
    )
  );
};
export function migrate(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value;
  const prior = value as Record<string, unknown>;
  if (validV4(value)) {
    return {
      ...value,
      version: 6,
      chain: 0,
      stake: 0,
      score: 0,
      integrity: stageRule(value.caseIndex).integrity,
      risk: false,
      failed: false,
      lastBonus: 0,
      stageStartScore: 0,
    } satisfies Save;
  }
  if (validV5(value)) return { ...value, version: 6, stageStartScore: value.score } satisfies Save;
  if (![1, 2, 3].includes(Number(prior.version))) return value;
  const record = (key: string, limit: number) =>
    Number.isInteger(prior[key]) && Number(prior[key]) >= 0
      ? Math.min(limit, Number(prior[key]))
      : 0;
  return fresh(record('best', 100), record('unlocked', cases.length - 1));
}
export const componentReady = (s: Save, componentId: string) =>
  cases[s.caseIndex].components
    .find((c) => c.id === componentId)
    ?.evidence.every((id) => s.found.includes(id)) ?? false;
export const enough = (s: Save) =>
  cases[s.caseIndex].components.every((c) => s.conclusions[c.id] === c.answer);
export function inspect(s: Save, id: string): Save {
  return s.ended || !cases[s.caseIndex].clues.some((c) => c.id === id) || s.found.includes(id)
    ? s
    : { ...s, found: [...s.found, id] };
}
export function toggleRisk(s: Save): Save {
  return s.ended ? s : { ...s, risk: !s.risk };
}
/** Record the current stake before attempting another conclusion. */
export function bank(s: Save): Save {
  if (s.ended || s.stake === 0) return s;
  return { ...s, score: s.score + s.stake, stake: 0, chain: 0, risk: false, lastBonus: 0 };
}
const closeBonus = (s: Save, caseIndex: number) => {
  const rule = stageRule(caseIndex);
  const unread = Math.max(0, cases[caseIndex].clues.length - s.found.length);
  return Math.round((s.integrity * 35 + unread * 20) * rule.bonusMultiplier);
};
export function deduce(s: Save, componentId: string, answer: string): Save {
  const c = cases[s.caseIndex].components.find((x) => x.id === componentId);
  if (
    s.ended ||
    !c ||
    !!s.conclusions[componentId] ||
    !c.choices.includes(answer) ||
    !componentReady(s, componentId)
  )
    return s;
  if (answer !== c.answer) {
    const loss = s.risk ? 2 : s.mistakes === 0 ? stageRule(s.caseIndex).firstErrorCost : 1;
    const integrity = Math.max(0, s.integrity - loss);
    return {
      ...s,
      mistakes: s.mistakes + 1,
      totalMistakes: s.totalMistakes + 1,
      integrity,
      stake: 0,
      chain: 0,
      risk: false,
      failed: integrity === 0,
      ended: integrity === 0,
    };
  }
  const conclusions = { ...s.conclusions, [componentId]: answer };
  const rule = stageRule(s.caseIndex);
  const multiplier = Math.min(5, s.chain + 1);
  const earned = rule.baseScore * multiplier * (s.risk ? 2 : 1);
  const next = { ...s, conclusions, stake: s.stake + earned, chain: s.chain + 1, risk: false };
  if (!cases[s.caseIndex].components.every((x) => conclusions[x.id] === x.answer))
    return next;
  const ended = s.caseIndex === cases.length - 1;
  const lastBonus = closeBonus(next, s.caseIndex);
  const score = next.score + next.stake + lastBonus;
  const nextIndex = ended ? s.caseIndex : s.caseIndex + 1;
  return {
    ...next,
    conclusions: ended ? conclusions : {},
    solved: s.solved + 1,
    ended,
    caseIndex: nextIndex,
    found: ended ? s.found : [],
    mistakes: 0,
    unlocked: Math.max(s.unlocked, Math.min(cases.length - 1, s.caseIndex + 1)),
    best: ended ? Math.max(s.best, Math.max(1, 100 - s.totalMistakes * 5 - s.hints * 3)) : s.best,
    score,
    stake: 0,
    // A clean dossier carries momentum into the next file; only banking, a contradiction,
    // or a retry breaks the chain. This makes the x4 and x5 seals reachable.
    chain: next.chain,
    integrity: stageRule(nextIndex).integrity,
    risk: false,
    failed: false,
    lastBonus,
    stageStartScore: score,
  };
}
export function reopen(s: Save): Save {
  if (s.ended && !s.failed) return s;
  return {
    ...s,
    found: [],
    conclusions: {},
    mistakes: 0,
    ended: false,
    failed: false,
    chain: 0,
    stake: 0,
    integrity: stageRule(s.caseIndex).integrity,
    risk: false,
    lastBonus: 0,
    score: s.stageStartScore,
  };
}
export function valid(v: unknown): v is Save {
  if (!v || typeof v !== 'object') return false;
  const s = v as Save;
  return (
    s.version === 6 &&
    ['started', 'ended', 'risk', 'failed'].every((k) => typeof s[k as keyof Save] === 'boolean') &&
    [
      'caseIndex',
      'mistakes',
      'totalMistakes',
      'solved',
      'hints',
      'best',
      'unlocked',
      'chain',
      'stake',
      'score',
      'integrity',
      'lastBonus',
      'stageStartScore',
    ].every(
      (k) => Number.isInteger(s[k as keyof Save]) && Number(s[k as keyof Save]) >= 0,
    ) &&
    s.caseIndex < cases.length &&
    s.unlocked < cases.length &&
    s.solved <= cases.length &&
    s.best <= 100 &&
    s.integrity <= stageRule(s.caseIndex).integrity &&
    s.stageStartScore <= s.score &&
    (!s.failed || (s.ended && s.integrity === 0)) &&
    (s.failed || s.integrity > 0) &&
    Array.isArray(s.found) &&
    new Set(s.found).size === s.found.length &&
    s.found.every((id) => cases[s.caseIndex].clues.some((c) => c.id === id)) &&
    !!s.conclusions &&
    typeof s.conclusions === 'object' &&
    Object.entries(s.conclusions).every(([id, value]) =>
      cases[s.caseIndex].components.some((c) => c.id === id && c.answer === value),
    )
  );
}
