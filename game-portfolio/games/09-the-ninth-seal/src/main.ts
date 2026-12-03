import { computed, createApp, h, onMounted, ref } from 'vue';
import {
  cases,
  componentReady,
  deduce,
  fresh,
  inspect,
  migrate,
  reopen,
  valid,
  type Save,
} from './cases';
import {
  defaultAudio,
  readStored,
  registerPWA,
  Sound,
  writeStored,
  type AudioSettings,
} from './platform';
import './style.css';

const validAudio = (v: unknown): v is AudioSettings =>
  !!v &&
  typeof v === 'object' &&
  ['music', 'sfx', 'reducedMotion'].every(
    (key) => typeof (v as AudioSettings)[key as keyof AudioSettings] === 'boolean',
  );
createApp({
  setup() {
    const view = ref('menu');
    const save = ref<Save>(readStored('ninth-seal-save', fresh, valid, migrate));
    const settings = ref(readStored('ninth-seal-settings', defaultAudio, validAudio));
    const message = ref('');
    const compare = ref<string[]>([]);
    const paused = ref(false);
    const sound = new Sound(settings.value, [196, 220, 246.94, 293.66], 'triangle');
    const current = computed(() => cases[save.value.caseIndex]);
    const persist = () => {
      writeStored('ninth-seal-save', save.value);
      writeStored('ninth-seal-settings', settings.value);
    };
    const button = (label: string, test: string, fn: () => void, cls = '', disabled = false) =>
      h('button', { class: cls, 'data-testid': test, onClick: fn, disabled }, label);
    const start = () => {
      save.value = { ...fresh(save.value.best, save.value.unlocked), started: true };
      view.value = 'how';
      compare.value = [];
      message.value = '';
      sound.resume();
      persist();
    };
    const resume = () => {
      paused.value = false;
      view.value = 'game';
      sound.resume();
      persist();
      window.scrollTo(0, 0);
    };
    const find = (id: string) => {
      const before = save.value;
      save.value = inspect(before, id);
      compare.value = [...compare.value.filter((x) => x !== id), id].slice(-2);
      message.value =
        save.value === before
          ? 'That record is already on the desk.'
          : 'Record entered. Compare it with another record or test a conclusion it supports.';
      sound.tone(392, 0.1);
      persist();
    };
    const conclude = (componentId: string, answer: string) => {
      const component = current.value.components.find((c) => c.id === componentId)!;
      if (!componentReady(save.value, componentId)) {
        message.value = `Read ${component.evidence.length === 1 ? 'the supporting record' : 'both supporting records'} before you commit this conclusion.`;
        return;
      }
      const before = save.value;
      save.value = deduce(before, componentId, answer);
      if (answer !== component.answer) {
        message.value = `Not sustained: ${component.contradictions[answer]}`;
        sound.tone(120, 0.2);
      } else if (save.value.ended) {
        message.value = 'The ninth seal breaks. The archive is safe.';
        sound.tone(523, 0.4);
      } else if (save.value.caseIndex !== before.caseIndex) {
        message.value = 'Dossier resolved. A fresh docket waits.';
        compare.value = [];
        sound.tone(523, 0.35);
      } else {
        message.value = `${component.label} recorded. The other conclusions can remain open until their evidence speaks.`;
        sound.tone(440, 0.12);
      }
      persist();
    };
    const relationship = computed(() =>
      compare.value.length === 2
        ? current.value.relationships.find((r) =>
            r.records.every((id) => compare.value.includes(id)),
          )
        : undefined,
    );
    const hint = () => {
      const open = current.value.components.find((c) => !save.value.conclusions[c.id]);
      if (!open) return;
      save.value = { ...save.value, hints: save.value.hints + 1 };
      message.value = `Archivist’s nudge: place ${open.evidence.map((id) => current.value.clues.find((c) => c.id === id)?.title).join(' beside ')} before deciding ${open.label.toLowerCase()}. (−3 distinction.)`;
      persist();
    };
    const set = (key: keyof AudioSettings, event: Event) => {
      settings.value = { ...settings.value, [key]: (event.target as HTMLInputElement).checked };
      sound.settings = settings.value;
      persist();
    };
    onMounted(() => {
      registerPWA();
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          if (view.value === 'game') paused.value = true;
          sound.stop();
          persist();
        }
      });
    });
    const record = (id: string) => current.value.clues.find((c) => c.id === id)!;
    return () =>
      view.value === 'menu'
        ? h('main', { class: 'cover' }, [
            h('p', { class: 'archive-label' }, 'DEPARTMENT OF UNDELIVERABLE MAIL'),
            h('h1', ['The Ninth', h('br'), h('em', 'Seal.')]),
            h('div', {
              class: 'archive-art',
              'aria-hidden': 'true',
              innerHTML: `<svg viewBox="0 0 480 245" xmlns="http://www.w3.org/2000/svg"><path fill="#103a4d" d="M0 0h480v245H0z"/><path fill="#092333" d="M0 204 95 170h305l80 34v41H0z"/><path fill="#19515d" stroke="#b99852" stroke-width="3" d="M40 24h190v169H40zM250 24h190v169H250z"/><g fill="#0a2a39" stroke="#40857d" stroke-width="2"><path d="M50 34h170v43H50zM50 87h170v43H50zM50 140h170v43H50zM260 34h170v43H260zM260 87h170v43H260zM260 140h170v43H260z"/></g><g fill="#c49e50"><path d="M112 48h46v16h-46zM112 101h46v16h-46zM112 154h46v16h-46zM322 48h46v16h-46zM322 101h46v16h-46zM322 154h46v16h-46z"/></g><path fill="#082336" d="m21 218 123-54h223l92 54v27H21z"/><path fill="#be9c4e" d="m87 215 53-39h132l-13 39z"/><path fill="#e4c36d" d="m101 211 45-29h117l-10 29z"/><path d="m134 197 99 0m-82-8 69 0" stroke="#755b31" stroke-width="2"/><path fill="#b34431" d="m252 201 61-32 60 23-61 35z"/><circle cx="310" cy="199" r="13" fill="#e2b75c"/><path d="m304 192 0 14m8-14-6 14m0-14 6 14" stroke="#913a2e" stroke-width="2"/><path d="M386 193V97l-36-26" fill="none" stroke="#dcba65" stroke-width="5"/><path fill="#e0ba5d" d="m325 55 45 26-47 20-16-28z"/><path fill="#f9db88" d="m311 80 10 18 46-18z"/><path fill="#e6c76e" opacity=".1" d="m320 99-51 92 122-3-32-105z"/></svg>`,
            }),
            h(
              'p',
              { class: 'intro' },
              'Read records, compare clues and choose three correct conclusions to solve each case.',
            ),
            button('Start a new case', 'new-game', start),
            save.value.started && !save.value.ended
              ? button('Resume investigation', 'continue', resume, 'plain')
              : null,
            h('nav', [
              button(
                'Settings',
                'settings',
                () => {
                  view.value = 'settings';
                  sound.stop();
                },
                'plain',
              ),
              button(
                'Colophon',
                'credits',
                () => {
                  view.value = 'credits';
                  sound.stop();
                },
                'plain',
              ),
            ]),
            h(
              'p',
              { class: 'archive-label' },
              `${save.value.unlocked + 1} of ${cases.length} authored dossiers available · best distinction ${save.value.best}/100`,
            ),
            save.value.unlocked > 0
              ? h(
                  'div',
                  { class: 'case-select', 'aria-label': 'Revisit a solved dossier' },
                  cases.slice(0, save.value.unlocked + 1).map((_, i) =>
                    button(
                      String(i + 1),
                      'case-select',
                      () => {
                        save.value = {
                          ...fresh(save.value.best, save.value.unlocked),
                          started: true,
                          caseIndex: i,
                          solved: i,
                        };
                        resume();
                      },
                      'plain',
                    ),
                  ),
                )
              : null,
          ])
        : view.value === 'how'
          ? h('main', { class: 'folio' }, [
              h('p', { class: 'stamp' }, 'ARCHIVIST’S NOTE'),
              h('h2', 'Nothing is impossible. It is merely misfiled.'),
              h(
                'p',
                'Solve each dossier by recording three correct conclusions. First, open two records and put them on the desk to read their relationship. Then choose a conclusion once its supporting records agree.',
              ),
              h(
                'p',
                'A false conclusion is crossed out with a reason. It costs distinction, but it does not erase the conclusions you have already earned.',
              ),
              button('Open the first dossier', 'tutorial-start', resume),
            ])
          : view.value === 'settings' || view.value === 'credits'
            ? h('main', { class: 'folio' }, [
                h('p', { class: 'stamp' }, 'THE POSTAL ARCHIVE'),
                h('h2', view.value === 'settings' ? 'The reading room.' : 'Colophon.'),
                view.value === 'settings'
                  ? h(
                      'div',
                      (['music', 'sfx', 'reducedMotion'] as const).map((key) =>
                        h('label', [
                          h(
                            'span',
                            key === 'music'
                              ? 'Brass room tone'
                              : key === 'sfx'
                                ? 'Paper and seal sounds'
                                : 'Reduced motion',
                          ),
                          h('input', {
                            type: 'checkbox',
                            'data-testid': key,
                            checked: settings.value[key],
                            onChange: (e: Event) => set(key, e),
                          }),
                        ]),
                      ),
                    )
                  : h(
                      'p',
                      'Twelve finite, authored mysteries and seventy-two evidence records. Each conclusion has explicit supporting records and authored contradictions; replay revisits only unlocked dossiers rather than pretending to generate infinite cases. Original illustration, story and synthesized sound by Ten Small Worlds. Built with Vue. No external artwork, accounts or analytics.',
                    ),
                button('Return', 'back', () => {
                  view.value = 'menu';
                }),
              ])
            : h(
                'main',
                {
                  class: ['archive', settings.value.reducedMotion ? 'reduced' : ''],
                  'data-testid': 'game-board',
                },
                [
                  h('header', [
                    button('Ⅱ', 'pause', () => {
                      paused.value = true;
                      sound.stop();
                      persist();
                    }),
                    h('span', [
                      current.value.date,
                      h('b', `CASE ${save.value.caseIndex + 1}/${cases.length}`),
                    ]),
                    h('span', `${save.value.solved} CLOSED`),
                  ]),
                  h('section', { class: 'dossier' }, [
                    h('p', { class: 'stamp' }, 'RESTRICTED CORRESPONDENCE'),
                    h('h2', current.value.title),
                    h('p', { class: 'question' }, current.value.question),
                    h(
                      'div',
                      { class: 'clues' },
                      current.value.clues.map((clue) =>
                        h(
                          'button',
                          {
                            class: save.value.found.includes(clue.id) ? 'clue found' : 'clue',
                            onClick: () => find(clue.id),
                            disabled: save.value.ended,
                          },
                          [
                            h('b', clue.title),
                            h(
                              'small',
                              save.value.found.includes(clue.id)
                                ? clue.text
                                : 'Break seal to inspect',
                            ),
                          ],
                        ),
                      ),
                    ),
                  ]),
                  compare.value.length === 2
                    ? h('section', { class: 'comparison' }, [
                        h('p', { class: 'stamp' }, 'ON THE DESK / TWO RECORDS'),
                        h('p', record(compare.value[0]).text),
                        h('p', record(compare.value[1]).text),
                        h(
                          'p',
                          { class: relationship.value ? 'relationship' : 'relationship muted' },
                          relationship.value
                            ? relationship.value.reading
                            : 'These records sit beside one another, but they do not yet make a single claim. Try another pairing.',
                        ),
                      ])
                    : h(
                        'p',
                        { class: 'desk-prompt' },
                        'Choose two opened records to read their relationship.',
                      ),
                  h('section', { class: 'notebook' }, [
                    h(
                      'span',
                      `NOTEBOOK · ${save.value.found.length}/${current.value.clues.length} records · ${Object.keys(save.value.conclusions).length}/3 conclusions`,
                    ),
                    button('Request a nudge', 'hint', hint, 'plain', save.value.ended),
                    h('p', { role: 'status' }, message.value),
                  ]),
                  save.value.ended
                    ? h('section', { class: 'verdict' }, [
                        h('p', { class: 'stamp' }, 'THE FINAL SEAL'),
                        h('h2', 'The archive breathes again.'),
                        h(
                          'p',
                          `${cases.length} dossiers closed. Distinction ${Math.max(1, 100 - save.value.totalMistakes * 5 - save.value.hints * 3)}/100.`,
                        ),
                        button('Begin a new investigation', 'restart', start),
                        button('Return to the lobby', 'back', () => {
                          view.value = 'menu';
                          sound.stop();
                        }),
                      ])
                    : h(
                        'section',
                        { class: 'deductions' },
                        current.value.components.map((component) =>
                          h(
                            'article',
                            {
                              class: save.value.conclusions[component.id]
                                ? 'conclusion complete'
                                : 'conclusion',
                            },
                            [
                              h(
                                'p',
                                { class: 'stamp' },
                                `${component.label}${save.value.conclusions[component.id] ? ' / RECORDED' : ''}`,
                              ),
                              h('h3', component.prompt),
                              h(
                                'small',
                                componentReady(save.value, component.id)
                                  ? 'Supporting records read. Make your conclusion.'
                                  : `Needs: ${component.evidence.map((id) => record(id).title).join(' + ')}`,
                              ),
                              ...component.choices.map((choice) =>
                                button(
                                  choice,
                                  `deduct-${component.id}`,
                                  () => conclude(component.id, choice),
                                  save.value.conclusions[component.id] === choice ? 'selected' : '',
                                  !!save.value.conclusions[component.id],
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                  paused.value
                    ? h('section', { class: 'veil', role: 'dialog', 'aria-modal': 'true' }, [
                        h('h2', 'Dossier closed.'),
                        button('Resume', 'resume', resume),
                        button('Reopen this dossier', 'restart', () => {
                          save.value = reopen(save.value);
                          compare.value = [];
                          message.value =
                            'The dossier is reopened; prior conclusions are released.';
                          resume();
                        }),
                        button('Leave archive', 'back', () => {
                          paused.value = false;
                          view.value = 'menu';
                          sound.stop();
                        }),
                      ])
                    : null,
                ],
              );
  },
}).mount('#app');
