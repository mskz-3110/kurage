#!/usr/bin/env kurage
import { kurage } from 'kurage';

await (async () => {
  for (const string of kurage.process.args) {
    const duration = kurage.duration.parse(string);
    kurage.logger.out(`${duration}(${duration.ms}ms)`);
  }
})();
