#!/usr/bin/env kurage
import { kurage } from 'kurage';

const $ = kurage.spellbook;

const paths =
  0 < kurage.process.args.length
    ? kurage.process.args
    : $.glob(kurage.path.join([$.selfDir(import.meta.url), 'vhs', '*.tape']));

await (async () => {
  for (const path of paths) {
    await kurage.$(['vhs', path]);
  }
})();
