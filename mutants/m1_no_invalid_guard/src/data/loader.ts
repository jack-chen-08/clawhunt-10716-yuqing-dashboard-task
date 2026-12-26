import { buildDataset } from './clean';
import type { Dataset } from './types';

async function fetchText(name: string): Promise<string> {
  const res = await fetch('/' + name, { cache: 'no-store' });
  if (!res.ok) throw new Error('fetch ' + name + ' failed: ' + res.status);
  return await res.text();
}

export async function loadDataset(): Promise<Dataset> {
  const [clues, analysts, events, rules, sites] = await Promise.all([
    fetchText('clues.csv'),
    fetchText('analysts.csv'),
    fetchText('clue_events.csv'),
    fetchText('alert_rules.csv'),
    fetchText('sites.csv'),
  ]);
  return buildDataset({ clues, analysts, events, rules, sites });
}
