#!/usr/bin/env node
import { inspect } from 'node:util';
import { kurage } from 'kurage';

const offset = parseInt(kurage.process.args[0] ?? '0', 10) || 0;

await (async () => {
  kurage.logger.out(inspect({ offset }));

  kurage.logger.out(kurage.backtrace.new(offset).toString());
  kurage.logger.out('');

  const checkAsync = async () => {
    kurage.logger.out(new kurage.backtrace(offset).toString());
  };
  await checkAsync();
})();
