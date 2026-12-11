#!/usr/bin/env kurage
import { kurage } from 'kurage';

const names = ['debug', 'info', 'warn', 'error'];

await (async () => {
  for (const name of names) {
    kurage.log(name, [name]);
  }
})();
