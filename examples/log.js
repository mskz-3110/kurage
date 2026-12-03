#!/usr/bin/env node
import { kurage } from 'kurage';

const names = ['debug', 'info', 'warn', 'error'];

await (async () => {
  for (const name of names) {
    kurage.log(name, [name]);
  }
})();
