import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const context = { window: {} };
for (const file of ['tokens.js', 'avatars.js', 'charts.js']) {
  vm.runInNewContext(await readFile(new URL('../design-system/' + file, import.meta.url), 'utf8'), context);
}

test('shared avatars exactly match the preserved prototype outputs', async () => {
  const golden = JSON.parse(await readFile(new URL('./fixtures/avatar-baseline.json', import.meta.url), 'utf8'));
  for (const { seed, size, mood, sha256 } of golden) {
    const svg = context.window.HisaabAvatars.av(seed, size, mood);
    assert.equal(createHash('sha256').update(svg).digest('hex'), sha256);
  }
});

test('token CSS includes complete light/dark roles, spacing, type and motion', () => {
  const { TOK, cssVariables } = context.window.HisaabDesign;
  for (const theme of ['light', 'dark']) {
    const css = cssVariables(theme);
    assert.ok(css.includes(`--canvas:${TOK.color[theme].canvas}`));
    assert.ok(css.includes('--space-1:4px'));
    assert.ok(css.includes('--type-body-size:16px'));
    assert.ok(css.includes('--r-control:12px'));
    assert.ok(css.includes('--d-fast:150ms'));
    assert.ok(css.includes('--ease-out:cubic-bezier'));
  }
});

test('spending figure exposes exact values and encodes zero without a false bar', () => {
  const html = context.window.HisaabCharts.monthly([{ label: 'Nov', value: 0 }, { label: 'Dec', value: 123456, selected: true }]);
  assert.match(html, /height:0%/);
  assert.match(html, /height:100%/);
  assert.match(html, /Rs 1,234\.56, selected month/);
  assert.match(html, /aria-label="Monthly spending in rupees"/);
  assert.throws(() => context.window.HisaabCharts.monthly([{ label: 'Invalid', value: -1 }]));
});

test('normal text roles meet WCAG AA on the app surfaces in both themes', () => {
  const luminance = hex => {
    const rgb = hex.slice(1).match(/../g).map(value => parseInt(value, 16) / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
    return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
  };
  const colors = context.window.HisaabDesign.TOK.color;
  for (const theme of ['light', 'dark']) {
    const palette = { ...colors.light, ...colors[theme] };
    for (const role of ['ink', 'mute', 'getT', 'oweT', 'accentInk']) for (const surface of ['bg', 'card', 'soft']) {
      const a = luminance(palette[role]), b = luminance(palette[surface]);
      const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      assert.ok(ratio >= 4.5, `${theme} ${role} on ${surface}: ${ratio.toFixed(2)}`);
    }
  }
});
