import { expect, it } from 'vitest';
import fixture from '../../../test/fixtures/representative.json';
import { decode } from '../domain/model';
import { ledgerCsv } from './csv';

it('exports exact amounts and quotes unsafe spreadsheet text without modifying records', () => {
  const data = decode(JSON.stringify(fixture));
  data.people[0].name = '=1+1';
  data.tx[0].n = 'A "quoted", note\nwith a line';
  const csv = ledgerCsv(data);
  expect(csv).toContain('"\'=1+1"');
  expect(csv).toContain('1000.50');
  expect(csv).toContain('A ""quoted"", note\nwith a line');
  expect(data.people[0].name).toBe('=1+1');
});
