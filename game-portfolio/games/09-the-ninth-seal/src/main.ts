import { computed, createApp, h, nextTick, onMounted, ref, watch } from 'vue';
import { cases, componentReady, fresh, migrate, stageRule, valid, type Save } from './sim/cases';
import {
  createSimulation,
  restoreSimulation,
  validSimulationSave,
  type SealAction,
} from './sim';
import { ghostHand, sealArt } from './art';
import { coverPath, platePath, thumbnail, conclusionSeal, icon } from './archiveArt';
import { ArchiveSound } from './audio';
import { defaultAudio, readStored, registerPWA, writeStored, type AudioSettings } from './platform';
import './style.css';
import './bureau.css';

const validAudio = (v: unknown): v is AudioSettings => !!v && typeof v === 'object' &&
  ['music', 'sfx', 'reducedMotion'].every(key => typeof (v as AudioSettings)[key as keyof AudioSettings] === 'boolean') &&
  (!('largePrint' in v) || typeof v.largePrint === 'boolean');
const stamp = (text: string, cls = '') => h('span', { class: ['stamp', cls] }, text);
const art = (svg: string, cls = '') => h('div', { class: ['art', cls], 'aria-hidden': 'true', innerHTML: svg });
const pad = (n: number) => String(n).padStart(2, '0');

createApp({
  setup() {
    const view = ref('menu');
    const initialSave = readStored('ninth-seal-save', fresh, valid, migrate);
    const initialCheckpoint = (() => {
      try {
        return localStorage.getItem('ninth-seal-checkpoint') ?? undefined;
      } catch {
        return undefined;
      }
    })();
    let host: ReturnType<typeof createSimulation>;
    try {
      host = restoreSimulation(
        initialSave,
        validSimulationSave(initialCheckpoint, initialSave) ? initialCheckpoint : undefined,
      );
    } catch {
      host = createSimulation();
    }
    const save = ref<Save>(host.getState().entities);
    const dispatch = (action: SealAction) => {
      const result = host.dispatch(action);
      save.value = result.snapshot.entities;
      return result;
    };
    const settings = ref(readStored('ninth-seal-settings', defaultAudio, validAudio));
    const tab = ref('Records');
    const compare = ref<string[]>([]);
    const selected = ref(0);
    const activeRecord = ref('');
    const enlarged = ref('');
    const outcome = ref('');
    const revision = ref(0);
    const pressed = ref('');
    const touched = ref(false);
    const paused = ref(false);
    const message = ref('');
    const transition = ref<{ title: string; bonus: number; score: number } | null>(null);
    const sound = new ArchiveSound(settings.value);
    const current = computed(() => cases[save.value.caseIndex]);
    const component = computed(() => current.value.components[selected.value]);
    const rule = computed(() => stageRule(save.value.caseIndex));
    const ready = computed(() => componentReady(save.value, component.value.id));
    const firstPair = computed(() => current.value.components[0].evidence);
    const relationship = computed(() => compare.value.length === 2
      ? current.value.relationships.find(r => r.records.every(id => compare.value.includes(id))) : undefined);
    const record = (id: string) => current.value.clues.find(c => c.id === id)!;
    const persist = () => {
      writeStored('ninth-seal-save', save.value);
      try {
        localStorage.setItem('ninth-seal-checkpoint', host.save());
      } catch {
        /* Storage availability is reported by writeStored. */
      }
      writeStored('ninth-seal-settings', settings.value);
      writeStored('ninth-seal-desk', { caseIndex: save.value.caseIndex, ids: compare.value, selected: selected.value,
        tab: tab.value, active: activeRecord.value, failure: save.value.failed ? message.value : '' });
    };
    const button = (label: unknown, test: string, fn: () => void, cls = '', disabled = false, extra = {}) =>
      h('button', { class: cls, 'data-testid': test, onClick: fn, disabled, ...extra }, label as string);
    const resetDesk = () => {
      compare.value = []; selected.value = 0; pressed.value = ''; tab.value = 'Records';
      message.value = ''; paused.value = false; transition.value = null;
      activeRecord.value = ''; enlarged.value = ''; outcome.value = '';
    };
    const resume = () => { const wasPaused = paused.value; view.value = 'game'; paused.value = false; sound.resume(); sound.scene(save.value.ended ? -1 : save.value.caseIndex, tab.value !== 'Records'); persist(); if (wasPaused) void nextTick(() => document.querySelector<HTMLButtonElement>('[data-testid=pause]')?.focus()); };
    const restoreDesk = () => {
      resetDesk();
      selected.value = Math.max(0, current.value.components.findIndex(c => !save.value.conclusions[c.id]));
      compare.value = save.value.found.slice(-2);
      try {
        const desk = JSON.parse(localStorage.getItem('ninth-seal-desk') || 'null');
        if (desk?.caseIndex === save.value.caseIndex) {
          if (Array.isArray(desk.ids)) compare.value = [...new Set<string>(desk.ids.filter((id: string) => save.value.found.includes(id)))].slice(-2);
          if (Number.isInteger(desk.selected) && current.value.components[desk.selected]) selected.value = desk.selected;
          if (['Records', 'Compare', 'Seal'].includes(desk.tab)) tab.value = desk.tab;
          if (compare.value.includes(desk.active)) activeRecord.value = desk.active;
          if (save.value.failed && typeof desk.failure === 'string') message.value = desk.failure;
        }
      } catch { /* Older archives only stored the investigation. */ }
      activeRecord.value ||= compare.value.at(-1) || '';
      touched.value = save.value.found.length > 0;
      resume();
    };
    const react = (kind: string, copy: string, cue = kind) => {
      outcome.value = kind; revision.value++; message.value = copy; sound.cue(cue);
    };
    const selectTab = (name: string) => {
      tab.value = name; pressed.value = ''; sound.cue('open-drawer'); persist();
    };
    const closeInspection = () => {
      const id = enlarged.value; enlarged.value = '';
      void nextTick(() => document.getElementById('enlarge-' + id)?.focus());
    };
    const openInspection = (id: string) => {
      enlarged.value = id; sound.cue('paper');
      void nextTick(() => document.querySelector<HTMLButtonElement>('.inspection button')?.focus());
    };
    const start = () => {
      dispatch({ type: 'START', payload: { best: save.value.best, unlocked: save.value.unlocked } });
      resetDesk(); touched.value = false; resume();
    };
    const retry = () => { dispatch({ type: 'REOPEN', payload: {} }); resetDesk(); resume(); };
    const find = (id: string) => {
      if (paused.value || save.value.ended || transition.value) return;
      touched.value = true; pressed.value = '';
      dispatch({ type: 'INSPECT', payload: { id } });
      compare.value = [...compare.value.filter(x => x !== id), id].slice(-2);
      message.value = '';
      activeRecord.value = id; outcome.value = '';
      sound.cue('paper');
      sound.cue(compare.value.length < 2 ? 'record-pin' : relationship.value ? 'relation-found' : 'relation-absent');
      void nextTick(() => document.getElementById('transcript-' + id)?.focus({ preventScroll: true }));
      persist();
    };
    const conclude = (answer: string) => {
      const before = save.value;
      const part = component.value;
      dispatch({ type: 'DEDUCE', payload: { componentId: part.id, answer } });
      if (before === save.value) return;
      if (answer !== part.answer) {
        message.value = `Not sustained. ${part.contradictions[answer]}`;
        react(save.value.failed ? 'integrity-zero' : 'false-theory', message.value + ' Integrity −' + (before.integrity - save.value.integrity) + '.');
      } else {
        const ending = save.value.ended ? 'archive-closed' : before.caseIndex !== save.value.caseIndex ? 'case-clear' : 'correct-seal';
        react(ending, '');
        message.value = `${part.label} recorded. +${save.value.caseIndex !== before.caseIndex || save.value.ended ? 'sealed' : save.value.stake - before.stake}`;
        if (before.risk) message.value = 'Wager sustained. ' + message.value;
        if (save.value.caseIndex !== before.caseIndex) {
          compare.value = []; activeRecord.value = ''; pressed.value = '';
          transition.value = { title: cases[before.caseIndex].title, bonus: save.value.lastBonus, score: save.value.score };
          requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('[data-testid="next-case"]')?.focus());
        } else if (!save.value.ended) {
          selected.value = current.value.components.findIndex(c => !save.value.conclusions[c.id]);
        }
      }
      if (save.value.ended) sound.scene(-1, false);
      persist();
    };
    const leave = () => { paused.value = false; view.value = 'menu'; sound.stop(); sound.cue('close-drawer'); persist(); };
    const set = (key: keyof AudioSettings, event: Event) => {
      settings.value = { ...settings.value, [key]: (event.target as HTMLInputElement).checked };
      sound.settings = settings.value; writeStored('ninth-seal-settings', settings.value);
    };
    watch(() => [tab.value, save.value.caseIndex, settings.value.music], () => {
      if (view.value === 'game' && !paused.value && !save.value.ended) sound.scene(save.value.caseIndex, tab.value !== 'Records');
    });
    onMounted(() => {
      registerPWA();
      document.addEventListener('pointerdown', () => sound.unlock(), { passive: true });
      document.addEventListener('pointerup', () => { pressed.value = ''; });
      document.addEventListener('pointercancel', () => { pressed.value = ''; });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          if (view.value === 'game' && !save.value.ended) paused.value = true;
          pressed.value = ''; sound.stop(); if (view.value === 'game') persist();
        }
      });
      document.addEventListener('keydown', event => {
        const focused = document.activeElement;
        if (focused instanceof HTMLButtonElement && focused.matches('.binder-tab,.conclusion-tab') &&
          ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
          const buttons = [...focused.parentElement!.querySelectorAll('button')];
          const target = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
            : (buttons.indexOf(focused) + (event.key === 'ArrowLeft' ? -1 : 1) + buttons.length) % buttons.length;
          event.preventDefault(); buttons[target].focus(); buttons[target].click();
        }
        if (event.key === 'Escape' && enlarged.value) { closeInspection(); return; }
        if (event.key === 'Escape' && view.value === 'game' && !save.value.ended && !transition.value) {
          if (paused.value) resume(); else openPause();
        }
        if (event.key === 'Tab' && (paused.value || transition.value || enlarged.value)) {
          const buttons = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button:not(:disabled)')];
          const first = buttons[0], last = buttons[buttons.length - 1];
          if (event.shiftKey && document.activeElement === first) { last?.focus(); event.preventDefault(); }
          else if (!event.shiftKey && document.activeElement === last) { first?.focus(); event.preventDefault(); }
        }
      });
    });
    const openPause = () => {
      paused.value = true; pressed.value = ''; sound.stop(); persist();
      requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('[data-testid="resume"]')?.focus());
    };
    const progress = () => h('div', { class: 'chapter-track', 'aria-label': `Dossier ${save.value.caseIndex + 1} of 12` },
      cases.map((_, i) => h('i', { class: { closed: i < save.value.caseIndex, current: i === save.value.caseIndex } })));
    const integrity = () => h('div', { class: 'integrity', 'data-testid': 'integrity', 'aria-label': `${save.value.integrity} integrity remaining` }, [
      stamp('Integrity ' + save.value.integrity), ...Array.from({ length: rule.value.integrity }, (_, i) => h('i', { class: i < save.value.integrity ? 'intact' : 'broken' })),
    ]);
    const cover = () => h('main', { class: 'cover' }, [
      h('div', { class: 'cover-masthead' }, [stamp('Postal Anomalies Bureau'), stamp('London  /  1926')]),
      h('div', { class: 'cover-title' }, [stamp('The correspondence files'), h('h1', ['The Ninth', h('br'), h('em', 'Seal')]),
        h('p', 'Twelve strange dossiers from the files of the Postal Anomalies Bureau.')]),
      h('figure', { class: 'cover-print' }, [h('img', { src: coverPath(0), alt: 'An engraved hand reaches for a wax-sealed letter beneath a ring of brass stars.' })]),
      h('div', { class: 'cover-actions' }, [
        button('Open the archive', 'new-game', start, 'primary'),
        save.value.started && (!save.value.ended || save.value.failed) ? button(save.value.failed ? 'Return to your dossier' : 'Resume investigation', 'continue', restoreDesk, 'secondary') : null,
        h('nav', { class: 'cover-links' }, [
          button('Reading room', 'settings', () => { view.value = 'settings'; sound.stop(); }, 'text-button'),

          button('Colophon', 'credits', () => { view.value = 'credits'; sound.stop(); }, 'text-button'),
        ]),
      ]),
      h('footer', { class: 'cover-footer' }, [stamp(`${pad(save.value.unlocked + 1)} / 12 dossiers unsealed`), stamp(`Best ${save.value.best} / 100`)]),
      save.value.unlocked > 0 ? h('div', { class: 'case-select', 'aria-label': 'Revisit a dossier' }, cases.slice(0, save.value.unlocked + 1).map((_, i) => button(pad(i + 1), 'case-select', () => {
        dispatch({ type: 'SELECT_CASE', payload: { caseIndex: i, best: save.value.best, unlocked: save.value.unlocked } });
        resetDesk(); touched.value = true; resume();
      }, 'secondary', false, { 'aria-label': `Revisit dossier ${i + 1}` }))) : null,
    ]);
    const settingsPage = () => h('main', { class: 'folio' }, [
      stamp('The postal archive'), art(sealArt, 'small-seal'),
      h('h1', view.value === 'settings' ? 'The reading room.' : 'Colophon.'),
      view.value === 'settings' ? h('div', { class: 'settings-list' }, (['music', 'sfx', 'reducedMotion', 'largePrint'] as const).map(key => h('label', [
        h('span', key === 'music' ? 'Archive ambience' : key === 'sfx' ? 'Paper & seal sounds' : key === 'reducedMotion' ? 'Reduced motion' : 'Large print'),
        h('input', { type: 'checkbox', 'data-testid': key, checked: settings.value[key], onChange: (event: Event) => set(key, event) }),
      ]))) : h('p', 'Twelve authored mysteries. Seventy-two evidence records. Original correspondence, engraved artwork and synthesized sound by Ten Small Worlds. Built with Vue. Your archive stays on this device, ready offline.'),
      button('Return to the archive', 'back', () => { view.value = 'menu'; }, 'primary'),
    ]);
    const index = () => {
      const ids = [...new Set([...firstPair.value, ...current.value.clues.map(c => c.id)])];
      return h('section', { class: 'index-column', 'aria-label': 'Evidence index' }, [
        h('div', { class: 'section-line' }, [stamp('Exhibit index'), stamp(save.value.found.length + ' / 6 read')]),
        h('div', { class: 'pinboard', 'data-testid': 'pinboard' }, ids.map((id, i) => {
          const clue = record(id), opened = save.value.found.includes(id);
          const guided = save.value.caseIndex === 0 && !ready.value && firstPair.value.includes(id) && !opened && Object.keys(save.value.conclusions).length === 0;
          return h('button', { key: id, class: ['clue', { found: opened, pinned: compare.value.includes(id), guided, pressed: pressed.value === id }],
            'data-testid': 'record-' + id, 'data-guided': guided ? 'true' : undefined,
            'aria-label': clue.title + (opened ? '. ' + clue.text : ''), 'aria-pressed': compare.value.includes(id),
            onPointerdown: () => { pressed.value = id; touched.value = true; },
            onPointerleave: () => { pressed.value = ''; }, onClick: () => find(id),
          }, [thumbnail(save.value.caseIndex, id), h('span', { class: 'catalog-name' }, [
            stamp('Exhibit ' + id.toUpperCase()), h('strong', clue.title)]),
            h('span', { class: 'record-mark', 'aria-hidden': 'true' }, compare.value.includes(id) ? icon('pin') : opened ? '✓' : '›'),
            guided && i === 0 && !touched.value ? art(ghostHand, 'ghost-hand') : null]);
        })),
      ]);
    };
    const selectSlot = (id: string) => {
      activeRecord.value = id; sound.cue('paper'); persist();
      void nextTick(() => document.getElementById('transcript-' + id)?.focus({ preventScroll: true }));
    };
    const switcher = () => h('div', { class: 'slot-switcher', 'aria-label': 'Pinned records' }, [0, 1].map(n => {
      const id = compare.value[n];
      return button(id ? 'Exh. ' + id.toUpperCase() : '— Empty', 'slot-' + n, () => { if (id) selectSlot(id); },
        activeRecord.value === id ? 'chosen' : '', !id, { 'aria-pressed': !!id && activeRecord.value === id });
    }));
    const annotation = (id: string) => {
      const phrase = record(id).text;
      if (!relationship.value) return phrase;
      const other = compare.value.find(otherId => id !== otherId);
      if (!other) return phrase;
      const normalize = (word: string) => word.toLowerCase().replace(/’s$/, '');
      const common = new Set((record(other).text.match(/[A-Za-z’]+/g) || []).map(normalize));
      const skip = new Set(['the', 'with', 'were', 'that', 'from', 'into', 'both', 'each', 'were', 'only', 'while', 'after', 'before', 'under', 'inside', 'same', 'their', 'found', 'was', 'its', 'not', 'and', 'had', 'two', 'one', 'has', 'but', 'for', 'are']);
      return phrase.split(/([A-Za-z’]+)/).map(word => {
        const key = normalize(word);
        return key.length >= 3 && !skip.has(key) && common.has(key) ? h('mark', word) : word;
      });
    };
    const openSheet = (id: string) => h('article', { key: id, class: ['open-sheet', { front: activeRecord.value === id }] }, [
      h('button', { id: 'enlarge-' + id, class: 'specimen', onClick: () => openInspection(id), 'aria-label': 'Enlarge ' + record(id).title },
        [h('img', { src: platePath(save.value.caseIndex, id), alt: '' }), icon('view')]),
      h('div', { class: 'transcript', id: 'transcript-' + id, tabindex: -1 }, [
        stamp('Exhibit ' + id.toUpperCase() + '  /  Transcript'), h('h3', record(id).title), h('p', annotation(id)),
      ]),
    ]);
    const desk = () => h('section', { class: ['desk-area', { comparing: tab.value === 'Compare' }], 'aria-label': 'Open-record desk' }, [
      h('div', { class: 'desk-label' }, [stamp(tab.value === 'Compare' ? 'Cross-reference' : 'Reading desk'), switcher()]),
      h('div', { class: 'sheets' }, compare.value.length ? compare.value.map(openSheet) : [
        h('div', { class: 'case-brief' }, [h('img', { src: coverPath(save.value.caseIndex), alt: '' }),
          h('div', [stamp('Case brief'), h('h3', current.value.question), h('p', 'Open an exhibit to read its transcript.')])]),
      ]),
      h('p', { class: ['relationship', { linked: !!relationship.value }], key: compare.value.join(''), role: 'status' },
        relationship.value?.reading ?? (compare.value.length === 2 ? 'No direct connection in the archive.' : compare.value.length ? 'Pin another exhibit to compare the records.' : '')),
    ]);
    const inspection = () => h('section', { class: 'veil inspection', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Inspect ' + record(enlarged.value).title }, [
      h('header', [stamp('Exhibit ' + enlarged.value.toUpperCase()), button('Close exhibit', 'close-inspection', closeInspection, 'secondary')]),
      h('div', { class: 'inspection-body' }, [h('img', { src: platePath(save.value.caseIndex, enlarged.value), alt: 'Archival illustration of ' + record(enlarged.value).title }),
        h('div', [stamp('Transcript'), h('h2', record(enlarged.value).title), h('p', record(enlarged.value).text)])]),
    ]);
    const sealPane = () => h('div', { class: 'seal-pane' }, [
      conclusionSeal(save.value.caseIndex, selected.value, 'ledger-seal'), stamp(`Act ${Math.floor(save.value.caseIndex / 4) + 1} / 03`),
      h('h3', rule.value.name), h('p', rule.value.description),
      h('div', { class: 'ledger-row' }, [stamp('Banked distinction'), h('strong', save.value.score.toLocaleString())]),
      h('div', { class: 'ledger-row' }, [stamp('Unsealed reward'), h('strong', save.value.stake.toLocaleString())]),
      h('p', { class: 'risk-note' }, 'Bank your reward, or keep the chain alive. A false deduction burns every unsealed point. Reopening restores the previous dossier checkpoint.'),
      h('div', { class: 'seal-progress' }, current.value.components.map(c => h('p', [h('span', save.value.conclusions[c.id] ? '✓' : '—'), stamp(`${c.label}${save.value.conclusions[c.id] ? ' / RECORDED' : ''}`)]))),
    ]);
    const drawer = () => h('section', { class: ['deduction-drawer', { wagering: save.value.risk }], 'aria-label': 'Deduction drawer' }, [
      h('div', { class: 'section-line drawer-title' }, [stamp('Deduction ledger'), conclusionSeal(save.value.caseIndex, selected.value)]),
      h('div', { class: 'conclusion-tabs', 'aria-label': 'Conclusions' }, current.value.components.map((c, i) => button(
        [h('span', save.value.conclusions[c.id] ? '✓' : String(i + 1)), c.label], `component-${c.id}`, () => {
          selected.value = i; message.value = ''; outcome.value = ''; persist();
          if (!componentReady(save.value, c.id)) void nextTick(() => sound.cue('unavailable'));
        },
        i === selected.value ? 'conclusion-tab selected' : 'conclusion-tab', false, { 'aria-pressed': i === selected.value },
      ))),
      h('div', { class: 'deduction-heading' }, [h('h3', component.value.prompt), stamp(save.value.conclusions[component.value.id] ? 'Recorded' : ready.value ? 'Ready' : 'Locked', ready.value ? 'evidence-count' : 'evidence-count withheld')]),
      !ready.value ? h('div', { class: ['evidence-slots', { previewing: !!pressed.value }], 'data-testid': 'evidence-preview' }, component.value.evidence.map(id => {
        const shown = save.value.found.includes(id) || pressed.value === id;
        return h('div', { class: ['evidence-slot', { filled: shown, preview: pressed.value === id }] }, [
          icon(shown ? 'pin' : 'lock'), h('span', shown ? record(id).title : 'Read exhibit ' + id.toUpperCase())]);
      })) : h('div', { class: 'choices' }, component.value.choices.map(choice => button(choice, `deduct-${component.value.id}`, () => conclude(choice), save.value.conclusions[component.value.id] === choice ? 'answer recorded' : 'answer', !!save.value.conclusions[component.value.id]))),
      message.value ? h('p', { class: ['feedback', outcome.value], key: revision.value, role: 'status' }, [
        h('span', { class: 'status-impression', 'aria-hidden': 'true' },
          ({ bank: 'BANKED', wager: '×2', withdraw: 'FILED', 'correct-seal': 'SEALED', 'false-theory': 'VOID' } as Record<string,string>)[outcome.value] || 'IX'),
        message.value]) : null,
      h('div', { class: 'reward-strip' }, [
        h('div', { class: 'chain-meter', 'data-testid': 'chain' }, [h('b', `×${Math.min(5, save.value.chain + 1)}`), stamp('Next link')]),
        button([stamp('Bank stake'), h('b', String(save.value.stake))], 'bank', () => { const points = save.value.stake; dispatch({ type: 'BANK', payload: {} }); message.value = `${points} distinction secured.`; react('bank', message.value); persist(); }, 'bank-button', !save.value.stake),
        button([h('b', save.value.risk ? 'Wager armed' : 'Wager ×2'), stamp('Risk 2 integrity')], 'risk', () => { dispatch({ type: 'TOGGLE_RISK', payload: {} }); react(save.value.risk ? 'wager' : 'withdraw', save.value.risk ? 'Wager armed. Next answer carries double stakes.' : 'Wager withdrawn.'); persist(); }, save.value.risk ? 'risk-button armed' : 'risk-button', !ready.value || !!save.value.conclusions[component.value.id], { 'aria-pressed': save.value.risk }),
      ]),
    ]);
    const result = () => h('main', { class: ['verdict', { failed: save.value.failed }], 'data-testid': 'gameover' }, [
      h('div', { class: 'cover-masthead' }, [stamp('Bureau of postal anomalies'), stamp(`Dossier ${pad(save.value.caseIndex + 1)}`)]),
      h('div', { class: 'result-content' }, [
        h('div', { class: ['verdict-impression', { cracked: save.value.failed }] }, [conclusionSeal(save.value.caseIndex, selected.value)]), stamp(save.value.failed ? 'Integrity exhausted' : 'The final seal'),
        h('h1', save.value.failed ? 'A thread\nbroken.' : 'The archive breathes again.'),
        h('p', { class: 'near-miss' }, save.value.failed ? `${3 - Object.keys(save.value.conclusions).length} ${3 - Object.keys(save.value.conclusions).length === 1 ? 'deduction' : 'deductions'} from sealing this dossier.` : 'Twelve dossiers. Every contradiction resolved.'),
        message.value && save.value.failed ? h('p', { class: 'final-contradiction' }, message.value) : null,
        h('div', { class: 'result-score' }, [stamp('Banked distinction'), h('strong', String(save.value.score))]),
        save.value.failed && save.value.score > save.value.stageStartScore ? h('p', { class: 'retry-note' }, `Retry restores the previous dossier checkpoint: ${save.value.stageStartScore} points.`) : null,
        h('p', { class: 'result-case' }, current.value.title),
      ]),
      h('div', { class: 'result-actions' }, [
        button(save.value.failed ? 'Reopen this dossier' : 'Begin a new investigation', 'restart', save.value.failed ? retry : start, 'primary'),
        button('Return to the archive', 'back', leave, 'text-button'),
      ]),
    ]);
    const game = () => h('main', { class: 'archive', hidden: save.value.ended, 'data-testid': 'game-board' }, [
      h('div', { class: 'binder-content', inert: paused.value || !!transition.value || !!enlarged.value }, [
        h('header', { class: 'binder-header' }, [h('div', { class: 'monogram', 'aria-hidden': 'true' }, 'IX'), h('div', [stamp('The Ninth Seal'), h('b', `DOSSIER ${pad(save.value.caseIndex + 1)} / 12`)]), button(icon('pause'), 'pause', openPause, 'pause-button', false, { 'aria-label': 'Pause investigation' })]),
        h('nav', { class: 'binder-tabs', 'aria-label': 'Dossier sections' }, ['Records', 'Compare', 'Seal'].map(label => button([icon(label.toLowerCase() as 'records' | 'compare' | 'seal'), label], `tab-${label.toLowerCase()}`, () => selectTab(label), tab.value === label ? 'binder-tab active' : 'binder-tab', false, { 'aria-pressed': tab.value === label }))),
        h('section', { class: 'case-heading' }, [
          h('img', { class: 'case-imprint', src: coverPath(save.value.caseIndex), alt: '' }),
          h('div', { class: 'case-dateline' }, [stamp(current.value.date), stamp(rule.value.name)]),
          h('h2', current.value.title),
          h('div', { class: 'case-status' }, [integrity(), stamp(`${save.value.score} banked`, 'score')]), progress(),
        ]),
        h('section', { class: 'evidence-inspector', 'aria-label': `${tab.value} inspector`, key: tab.value }, [tab.value === 'Seal' ? sealPane() : h('div', { class: ['workspace', { 'compare-only': tab.value === 'Compare' }] }, [tab.value === 'Records' ? index() : null, desk(), tab.value === 'Compare' ? button('Return to records', 'return-records', () => selectTab('Records'), 'return-index') : null])]),
        drawer(),
      ]),
      enlarged.value && !paused.value ? inspection() : null,
      paused.value ? h('section', { class: 'veil', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Investigation paused' }, [
        art(sealArt, 'small-seal'), stamp('The archive can wait'), h('h2', 'Keep your place.'),
        button('Resume investigation', 'resume', resume, 'primary'),
        button('Reopen this dossier', 'restart', retry, 'secondary'), button('Leave archive', 'back', leave, 'text-button'),
      ]) : null,
      transition.value ? h('section', { class: 'veil stage-complete', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Dossier sealed' }, [
        h('img', { class: 'closed-cover', src: coverPath(save.value.caseIndex - 1), alt: '' }), stamp(`Dossier ${pad(save.value.caseIndex)} / sealed`), h('h2', transition.value.title),
        h('p', 'The evidence holds.'), h('div', { class: 'bonus' }, [stamp('Integrity & unread-record bonus'), h('strong', `+${transition.value.bonus}`)]),
        stamp(`${transition.value.score} distinction secured`),
        save.value.caseIndex % 4 === 0 ? h('div', { class: 'act-modifier' }, [stamp(`Next act / ${rule.value.name}`), h('p', rule.value.description)]) : null,
        button('Open the next dossier', 'next-case', () => { resetDesk(); resume(); sound.cue('dossier-unlock'); }, 'primary'),
      ]) : null,
    ]);
    return () => h('div', { class: ['app-shell', { reduced: settings.value.reducedMotion, 'large-print': settings.value.largePrint }] }, [
      view.value === 'menu' ? cover() : view.value === 'settings' || view.value === 'credits' ? settingsPage() : [game(), save.value.ended ? result() : null],
    ]);
  },
}).mount('#app');
