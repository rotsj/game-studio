import { computed, createApp, h, onMounted, ref } from 'vue';
import { cases, componentReady, fresh, migrate, stageRule, valid, type Save } from './sim/cases';
import {
  createSimulation,
  restoreSimulation,
  validSimulationSave,
  type SealAction,
} from './sim';
import { archiveCover, evidenceArt, ghostHand, sealArt } from './art';
import { defaultAudio, readStored, registerPWA, Sound, writeStored, type AudioSettings } from './platform';
import './style.css';

const validAudio = (v: unknown): v is AudioSettings => !!v && typeof v === 'object' &&
  ['music', 'sfx', 'reducedMotion'].every(key => typeof (v as AudioSettings)[key as keyof AudioSettings] === 'boolean');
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
    const pressed = ref('');
    const touched = ref(false);
    const paused = ref(false);
    const message = ref('');
    const transition = ref<{ title: string; bonus: number; score: number } | null>(null);
    const sound = new Sound(settings.value, [130.81, 146.83, 164.81, 196], 'triangle');
    const current = computed(() => cases[save.value.caseIndex]);
    const component = computed(() => current.value.components[selected.value]);
    const rule = computed(() => stageRule(save.value.caseIndex));
    const ready = computed(() => componentReady(save.value, component.value.id));
    const firstPair = computed(() => current.value.components[0].evidence);
    const preview = computed(() => pressed.value
      ? [...compare.value.filter(id => id !== pressed.value), pressed.value].slice(-2)
      : compare.value);
    const relationship = computed(() => preview.value.length === 2
      ? current.value.relationships.find(r => r.records.every(id => preview.value.includes(id))) : undefined);
    const record = (id: string) => current.value.clues.find(c => c.id === id)!;
    const persist = () => {
      writeStored('ninth-seal-save', save.value);
      try {
        localStorage.setItem('ninth-seal-checkpoint', host.save());
      } catch {
        /* Storage availability is reported by writeStored. */
      }
      writeStored('ninth-seal-settings', settings.value);
    };
    const button = (label: unknown, test: string, fn: () => void, cls = '', disabled = false, extra = {}) =>
      h('button', { class: cls, 'data-testid': test, onClick: fn, disabled, ...extra }, label as string);
    const resetDesk = () => {
      compare.value = []; selected.value = 0; pressed.value = ''; tab.value = 'Records';
      message.value = ''; paused.value = false; transition.value = null;
    };
    const resume = () => { view.value = 'game'; paused.value = false; sound.resume(); persist(); };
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
      sound.tone(261.63, 0.09, 0.035); persist();
    };
    const conclude = (answer: string) => {
      const before = save.value;
      const part = component.value;
      dispatch({ type: 'DEDUCE', payload: { componentId: part.id, answer } });
      if (before === save.value) return;
      if (answer !== part.answer) {
        message.value = `Not sustained. ${part.contradictions[answer]}`;
        sound.tone(110, 0.22, 0.05);
      } else {
        sound.tone(329.63 * 2 ** (Math.max(0, before.chain) / 12), 0.24, 0.06);
        message.value = `${part.label} recorded. +${save.value.caseIndex !== before.caseIndex || save.value.ended ? 'sealed' : save.value.stake - before.stake}`;
        if (save.value.caseIndex !== before.caseIndex) {
          transition.value = { title: cases[before.caseIndex].title, bonus: save.value.lastBonus, score: save.value.score };
          requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('[data-testid="next-case"]')?.focus());
        } else if (!save.value.ended) {
          selected.value = current.value.components.findIndex(c => !save.value.conclusions[c.id]);
        }
      }
      if (save.value.ended) sound.stop();
      persist();
    };
    const leave = () => { paused.value = false; view.value = 'menu'; sound.stop(); persist(); };
    const set = (key: keyof AudioSettings, event: Event) => {
      settings.value = { ...settings.value, [key]: (event.target as HTMLInputElement).checked };
      sound.settings = settings.value; persist();
    };
    onMounted(() => {
      registerPWA();
      document.addEventListener('pointerdown', () => sound.unlock(), { passive: true });
      document.addEventListener('pointerup', () => { pressed.value = ''; });
      document.addEventListener('pointercancel', () => { pressed.value = ''; });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          if (view.value === 'game' && !save.value.ended) paused.value = true;
          sound.stop(); persist();
        }
      });
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && view.value === 'game' && !save.value.ended && !transition.value) {
          if (paused.value) resume(); else { paused.value = true; sound.stop(); }
        }
        if (event.key === 'Tab' && (paused.value || transition.value)) {
          const buttons = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button:not(:disabled)')];
          const first = buttons[0], last = buttons[buttons.length - 1];
          if (event.shiftKey && document.activeElement === first) { last?.focus(); event.preventDefault(); }
          else if (!event.shiftKey && document.activeElement === last) { first?.focus(); event.preventDefault(); }
        }
      });
    });
    const openPause = () => {
      paused.value = true; sound.stop(); persist();
      requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('[data-testid="resume"]')?.focus());
    };
    const progress = () => h('div', { class: 'chapter-track', 'aria-label': `Dossier ${save.value.caseIndex + 1} of 12` },
      cases.map((_, i) => h('i', { class: { closed: i < save.value.caseIndex, current: i === save.value.caseIndex } })));
    const integrity = () => h('div', { class: 'integrity', 'data-testid': 'integrity', 'aria-label': `${save.value.integrity} integrity remaining` }, [
      stamp('Integrity'), ...Array.from({ length: rule.value.integrity }, (_, i) => h('i', { class: i < save.value.integrity ? 'intact' : 'broken' })),
    ]);
    const cover = () => h('main', { class: 'cover' }, [
      h('div', { class: 'cover-masthead' }, [stamp('Bureau of postal anomalies'), stamp('Est. 1926')]),
      h('div', { class: 'cover-title' }, [stamp('Twelve cases. One hidden hand.'), h('h1', ['The Ninth', h('br'), h('em', 'Seal')]), h('span', { class: 'title-ornament', 'aria-hidden': 'true' }, 'IX')]),
      art(archiveCover, 'cover-art'),
      h('div', { class: 'cover-caption' }, [stamp('Evidence · Contradiction · Truth'), h('p', 'Every letter conceals a lie.')]),
      h('div', { class: 'cover-actions' }, [
        button('Open the archive', 'new-game', start, 'primary'),
        save.value.started && (!save.value.ended || save.value.failed) ? button(save.value.failed ? 'Return to your dossier' : 'Resume investigation', 'continue', () => { resetDesk(); selected.value = Math.max(0, current.value.components.findIndex(c => !save.value.conclusions[c.id])); touched.value = save.value.found.length > 0; resume(); }, 'secondary') : null,
        h('nav', { class: 'cover-links' }, [
          button('Reading room', 'settings', () => { view.value = 'settings'; sound.stop(); }, 'text-button'),
          stamp('09 / XII'),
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
      view.value === 'settings' ? h('div', { class: 'settings-list' }, (['music', 'sfx', 'reducedMotion'] as const).map(key => h('label', [
        h('span', key === 'music' ? 'Archive ambience' : key === 'sfx' ? 'Paper & seal sounds' : 'Reduced motion'),
        h('input', { type: 'checkbox', 'data-testid': key, checked: settings.value[key], onChange: (event: Event) => set(key, event) }),
      ]))) : h('p', 'Twelve authored mysteries. Seventy-two evidence records. Original correspondence, engraved artwork and synthesized sound by Ten Small Worlds. Built with Vue. Your archive stays on this device, ready offline.'),
      button('Return to the archive', 'back', () => { view.value = 'menu'; }, 'primary'),
    ]);
    const evidence = () => {
      const ids = [...new Set([...firstPair.value, ...current.value.clues.map(c => c.id)])];
      return h('div', { class: 'pinboard', 'data-testid': 'pinboard' }, ids.map((id, i) => {
        const clue = record(id), opened = save.value.found.includes(id);
        const guided = save.value.caseIndex === 0 && !ready.value && firstPair.value.includes(id) && !opened && Object.keys(save.value.conclusions).length === 0;
        return h('button', {
          class: ['clue', { found: opened, pinned: compare.value.includes(id), guided, pressed: pressed.value === id }],
          'data-testid': `record-${id}`, 'data-guided': guided ? 'true' : undefined,
          'aria-label': `${clue.title}${opened ? '. ' + clue.text : ''}`, 'aria-pressed': compare.value.includes(id),
          onPointerdown: () => { pressed.value = id; touched.value = true; },
          onPointerleave: () => { pressed.value = ''; }, onClick: () => find(id),
        }, [
          h('span', { class: 'record-topline' }, [stamp(`EXH. ${id.toUpperCase()}`), h('span', { class: 'pin', 'aria-hidden': 'true' })]),
          !opened ? art(evidenceArt(id), 'evidence-art') : null,
          h('strong', clue.title), opened ? h('p', clue.text) : null,
          opened ? stamp(compare.value.includes(id) ? 'On the desk' : 'Examined', 'record-foot') : null,
          guided && i === 0 && !touched.value ? art(ghostHand, 'ghost-hand') : null,
        ]);
      }));
    };
    const comparison = () => h('div', { class: 'compare-pane' }, [
      h('div', { class: 'pane-heading' }, [stamp('Cross-reference'), stamp(`${preview.value.length} / 02 records`)]),
      ...[0, 1].map((slot) => {
        const id = preview.value[slot];
        return h('article', { class: ['comparison-record', { empty: !id }] }, id ? [stamp(`EXHIBIT ${id.toUpperCase()}`), art(evidenceArt(id), 'compare-art'), h('h3', record(id).title), h('p', record(id).text)] : [art(sealArt, 'empty-seal')]);
      }),
      h('p', { class: 'relationship' }, relationship.value?.reading ?? (preview.value.length === 2 ? 'No direct connection in the archive.' : '')),
      button('Return to records', 'return-records', () => { tab.value = 'Records'; }, 'secondary'),
    ]);
    const sealPane = () => h('div', { class: 'seal-pane' }, [
      art(sealArt, 'small-seal'), stamp(`Act ${Math.floor(save.value.caseIndex / 4) + 1} / 03`),
      h('h3', rule.value.name), h('p', rule.value.description),
      h('div', { class: 'ledger-row' }, [stamp('Banked distinction'), h('strong', save.value.score.toLocaleString())]),
      h('div', { class: 'ledger-row' }, [stamp('Unsealed reward'), h('strong', save.value.stake.toLocaleString())]),
      h('p', { class: 'risk-note' }, 'Bank your reward, or keep the chain alive. A false deduction burns every unsealed point. Reopening restores the previous dossier checkpoint.'),
      h('div', { class: 'seal-progress' }, current.value.components.map(c => h('p', [h('span', save.value.conclusions[c.id] ? '✓' : '—'), stamp(`${c.label}${save.value.conclusions[c.id] ? ' / RECORDED' : ''}`)]))),
    ]);
    const drawer = () => h('section', { class: ['deduction-drawer', { wagering: save.value.risk }], 'aria-label': 'Deduction drawer' }, [
      h('div', { class: 'drawer-handle', 'aria-hidden': 'true' }),
      h('div', { class: 'conclusion-tabs', 'aria-label': 'Conclusions' }, current.value.components.map((c, i) => button(
        [h('span', save.value.conclusions[c.id] ? '✓' : String(i + 1)), c.label], `component-${c.id}`, () => { selected.value = i; message.value = ''; },
        i === selected.value ? 'conclusion-tab selected' : 'conclusion-tab', false, { 'aria-pressed': i === selected.value },
      ))),
      h('div', { class: 'deduction-heading' }, [h('h3', component.value.prompt), stamp(save.value.conclusions[component.value.id] ? 'Recorded' : `${component.value.evidence.filter(id => save.value.found.includes(id)).length} / ${component.value.evidence.length}`, 'evidence-count')]),
      !ready.value ? h('div', { class: ['evidence-slots', { previewing: !!pressed.value }], 'data-testid': 'evidence-preview' }, component.value.evidence.map(id => {
        const shown = save.value.found.includes(id) || pressed.value === id;
        return h('div', { class: ['evidence-slot', { filled: shown, preview: pressed.value === id }] }, [art(evidenceArt(id), 'slot-art'), shown ? h('span', record(id).title) : h('span', { 'aria-hidden': 'true' }, '· · ·')]);
      })) : h('div', { class: 'choices' }, component.value.choices.map(choice => button(choice, `deduct-${component.value.id}`, () => conclude(choice), save.value.conclusions[component.value.id] === choice ? 'answer recorded' : 'answer', !!save.value.conclusions[component.value.id]))),
      message.value ? h('p', { class: 'feedback', role: 'status' }, message.value) : null,
      h('div', { class: 'reward-strip' }, [
        h('div', { class: 'chain-meter', 'data-testid': 'chain' }, [h('b', `×${Math.min(5, save.value.chain + 1)}`), stamp('Next link')]),
        button([stamp('Bank'), h('b', String(save.value.stake))], 'bank', () => { const points = save.value.stake; dispatch({ type: 'BANK', payload: {} }); message.value = `${points} distinction secured.`; sound.tone(261.63, 0.2); persist(); }, 'bank-button', !save.value.stake),
        button([h('b', save.value.risk ? 'Wager armed' : 'Wager ×2'), stamp('Risk 2 integrity')], 'risk', () => { dispatch({ type: 'TOGGLE_RISK', payload: {} }); persist(); }, save.value.risk ? 'risk-button armed' : 'risk-button', !ready.value || !!save.value.conclusions[component.value.id], { 'aria-pressed': save.value.risk }),
      ]),
    ]);
    const result = () => h('main', { class: ['verdict', { failed: save.value.failed }], 'data-testid': 'gameover' }, [
      h('div', { class: 'cover-masthead' }, [stamp('Bureau of postal anomalies'), stamp(`Dossier ${pad(save.value.caseIndex + 1)}`)]),
      h('div', { class: 'result-content' }, [
        art(sealArt, 'result-seal'), stamp(save.value.failed ? 'Integrity exhausted' : 'The final seal'),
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
    const game = () => h('main', { class: 'archive', 'data-testid': 'game-board' }, [
      h('div', { class: 'binder-content', inert: paused.value || !!transition.value }, [
        h('header', { class: 'binder-header' }, [h('div', { class: 'monogram', 'aria-hidden': 'true' }, 'IX'), h('div', [stamp('The Ninth Seal'), h('b', `DOSSIER ${pad(save.value.caseIndex + 1)} / 12`)]), button('Ⅱ', 'pause', openPause, 'pause-button', false, { 'aria-label': 'Pause investigation' })]),
        h('nav', { class: 'binder-tabs', 'aria-label': 'Dossier sections' }, ['Records', 'Compare', 'Seal'].map(label => button(label, `tab-${label.toLowerCase()}`, () => { tab.value = label; }, tab.value === label ? 'binder-tab active' : 'binder-tab', false, { 'aria-pressed': tab.value === label }))),
        h('section', { class: 'case-heading' }, [
          h('div', { class: 'case-dateline' }, [stamp(current.value.date), stamp(rule.value.name)]),
          h('h2', current.value.title),
          h('div', { class: 'case-status' }, [integrity(), stamp(`${save.value.score} banked`, 'score')]), progress(),
        ]),
        h('section', { class: 'evidence-inspector', 'aria-label': `${tab.value} inspector`, key: tab.value }, [tab.value === 'Records' ? evidence() : tab.value === 'Compare' ? comparison() : sealPane()]),
        drawer(),
      ]),
      paused.value ? h('section', { class: 'veil', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Investigation paused' }, [
        art(sealArt, 'small-seal'), stamp('The archive can wait'), h('h2', 'Keep your place.'),
        button('Resume investigation', 'resume', resume, 'primary'),
        button('Reopen this dossier', 'restart', retry, 'secondary'), button('Leave archive', 'back', leave, 'text-button'),
      ]) : null,
      transition.value ? h('section', { class: 'veil stage-complete', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Dossier sealed' }, [
        art(sealArt, 'result-seal'), stamp(`Dossier ${pad(save.value.caseIndex)} / sealed`), h('h2', transition.value.title),
        h('p', 'The evidence holds.'), h('div', { class: 'bonus' }, [stamp('Integrity & unread-record bonus'), h('strong', `+${transition.value.bonus}`)]),
        stamp(`${transition.value.score} distinction secured`),
        save.value.caseIndex % 4 === 0 ? h('div', { class: 'act-modifier' }, [stamp(`Next act / ${rule.value.name}`), h('p', rule.value.description)]) : null,
        button('Open the next dossier', 'next-case', () => { resetDesk(); resume(); }, 'primary'),
      ]) : null,
    ]);
    return () => h('div', { class: settings.value.reducedMotion ? 'reduced app-shell' : 'app-shell' }, [
      view.value === 'menu' ? cover() : view.value === 'settings' || view.value === 'credits' ? settingsPage() : save.value.ended ? result() : game(),
    ]);
  },
}).mount('#app');
