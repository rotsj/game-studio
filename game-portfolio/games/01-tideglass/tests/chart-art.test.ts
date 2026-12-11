import { describe, expect, it } from 'vitest';
import { chartSvg, chartSymbolSprite } from '../src/chart-art';
import { makeChart, trace, turn, suggestedTurn } from '../src/game';

describe('registered chart artwork', () => {
  it('keeps a single shared set of namespaced symbols outside the transient board', () => {
    const sprite = chartSymbolSprite();
    const board = chartSvg(makeChart(0));
    const preview = chartSvg(makeChart(0), { preview: true });
    expect((sprite.match(/<symbol /g) ?? []).length).toBe(32);
    expect(sprite).toContain('id="tideglass-chart-board"');
    expect(board).toContain('href="#tideglass-chart-board"');
    expect(preview).toContain('href="#tideglass-chart-board"');
    expect(board).not.toContain('<symbol ');
    expect(preview).not.toContain('<symbol ');
  });

  it('renders every occupied tile and only exposes rotatable tiles as controls', () => {
    for (const level of [0, 12, 25, 36, 45, 57]) {
      const chart = makeChart(level);
      const svg = chartSvg(chart);
      expect((svg.match(/class="chart-module /g) ?? []).length).toBeGreaterThanOrEqual(
        chart.tiles.filter(Boolean).length * 2,
      );
      expect((svg.match(/data-tile=/g) ?? []).length).toBe(
        chart.tiles.filter((mask, i) => mask && !chart.locked[i]).length,
      );
      expect((svg.match(/wet-fitting/g) ?? []).length).toBe(trace(chart).wet.length);
      expect(svg).not.toContain('undefined');
    }
  });

  it('animates only newly scored water and keeps score effects out of held previews', () => {
    const chart = makeChart(0);
    const index = suggestedTurn(chart);
    const next = turn(chart, index);
    const result = chartSvg(next, { previous: chart, moved: index });
    const preview = chartSvg(next, { previous: chart, preview: true, pressed: index });
    expect(result).toContain('turning-fitting');
    expect(result).toContain('water-arrival');
    expect(result).toContain('tile-score');
    expect(result).toContain('+100</text>');
    expect(preview).toContain('preview-water');
    expect(preview).toContain('preview-rotation');
    expect(preview).not.toContain('water-arrival');
    expect(preview).not.toContain('tile-score');
    expect(chartSvg(next, { previous: next })).not.toContain('tile-score');
  });

  it('marks a directional valve stop even when both pipe ports match', () => {
    const chart = makeChart(0);
    chart.tiles[10] = 2;
    chart.tiles[11] = 10;
    chart.valves[11] = 8;
    expect(trace(chart).wet).not.toContain(11);
    const blocked = chartSvg(chart, { previous: chart, moved: 11 });
    expect(blocked).toContain('valve-blocked');
    expect(blocked).toContain('port-sputter');
    chart.valves[11] = 2;
    expect(trace(chart).wet).toContain(11);
    expect(chartSvg(chart)).not.toContain('valve-blocked');
  });

  it('dims dry targets at the budget edge and increases foam with each surge tier', () => {
    const chart = makeChart(0);
    const exhausted = chartSvg({ ...chart, used: chart.budget, status: 'lost' });
    expect(exhausted).toContain('target-exhausted');
    expect(exhausted).toContain('dry-fitting');
    const index = suggestedTurn(chart);
    const next = turn(chart, index);
    const foamCount = (combo: number) => {
      const svg = chartSvg({ ...next, combo }, { previous: chart, moved: index });
      const foam = svg.match(/<g class="surge-foam">(.*?)<\/g>/)?.[1] ?? '';
      return (foam.match(/<circle /g) ?? []).length;
    };
    expect([foamCount(3), foamCount(4), foamCount(5)]).toEqual([2, 4, 6]);
  });

  it('renders held state without interactive controls and labels flow accessibly', () => {
    const chart = makeChart(0);
    const index = suggestedTurn(chart);
    const preview = turn(chart, index);
    const svg = chartSvg(preview, { preview: true, pressed: index });
    expect(svg).toContain('aria-hidden="true"');
    expect(svg).not.toContain('data-tile=');
    expect(svg).toContain('pressed');
    expect(chartSvg(chart)).toContain(', dry"');
  });
});
