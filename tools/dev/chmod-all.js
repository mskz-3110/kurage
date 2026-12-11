#!/usr/bin/env kurage
import { kurage } from 'kurage';

const $ = kurage.spellbook;

const files = [
  ...$.glob([
    'bin/*.js',
    'dist/cli/*.js',
    'examples/**/*.{js,sh}',
    'tools/**/*.js',
    'setup.js',
    'update.js',
    'dev-tools.js',
    'tool-versions.js',
  ]),
];

await (async () => {
  kurage.logger.out(JSON.stringify(files, null, 2));

  await kurage.$(['chmod', '+x', ...files]);
  await kurage.$(['git', 'update-index', '--chmod=+x', ...files]);
})();
