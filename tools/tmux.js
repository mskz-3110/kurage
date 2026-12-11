#!/usr/bin/env kurage
import { kurage } from 'kurage';

const $ = kurage.spellbook;

const argument = kurage.argument
  .new($.basename($.urlToPath(import.meta.url)))
  .option('-s, --session <NAME>', 'Attach to the named session or create it')
  .option('-l, --list', 'List tmux sessions')
  .parse(kurage.process.args);

function createSessionName() {
  const fields = kurage.time.new().fields();
  return $.format('{year:00}{month:00}{day:00}_{hour:00}{minute:00}{second:00}', {
    ...fields,
    year: fields.year % 100,
  });
}

await (async () => {
  const sessions = await kurage.$out([
    'tmux',
    'ls',
    '-F',
    '#{session_name}\t#{t:session_created}',
  ]);

  if (argument.options.list) {
    if (sessions !== '') {
      kurage.logger.out(`SESSION\tCREATED\n${sessions}`);
    }
    return;
  }

  const sessionName = argument.options.session;
  if (sessionName !== '') {
    await kurage.$exit(
      sessions.split('\n').some((session) => session.startsWith(`${sessionName}\t`))
        ? ['tmux', 'a', '-t', sessionName]
        : ['tmux', 'new', '-s', sessionName]
    );
    return;
  }

  await kurage.$exit(
    sessions === '' ? ['tmux', 'new', '-s', createSessionName()] : ['tmux', 'a']
  );
})();
