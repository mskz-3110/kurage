#!/usr/bin/env kurage
import { kurage } from 'kurage';

const $ = kurage.spellbook;
const kurageAgentSocket = kurage.path.join([
  $.homedir(),
  '.ssh',
  'kurage-ssh-agent.sock',
]);
const hasKurageAgentSocket = $.stat(kurageAgentSocket)?.isSocket() ?? false;

const argument = kurage.argument
  .new($.selfBasename(import.meta.url))
  .requiredOption('-c, --config <PATH>', 'Path to SSH connection JSON')
  .option('-s, --script <PATH>', 'Path to a local script file')
  .command('[COMMAND...]', 'Remote command to execute')
  .parse(kurage.process.args);
const hasScript = argument.options.script !== '';

function getConfigErrors(config) {
  if (config == null || typeof config !== 'object' || Array.isArray(config)) {
    return ['configuration must be a JSON object'];
  }

  const { host, port, username, identityFile } = config;
  const errors = [];
  if (typeof host !== 'string' || host.length === 0 || /\s/.test(host)) {
    errors.push(
      `host must be a non-empty string without whitespace: ${JSON.stringify(host)}`
    );
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    errors.push(`port must be an integer between 1 and 65535: ${JSON.stringify(port)}`);
  }
  if (typeof username !== 'string' || !/^[A-Za-z_][A-Za-z0-9_.-]*\$?$/.test(username)) {
    errors.push(`username must be a valid SSH user name: ${JSON.stringify(username)}`);
  }
  if (identityFile !== undefined && typeof identityFile !== 'string') {
    errors.push(`identityFile must be a string: ${JSON.stringify(identityFile)}`);
  }
  return errors;
}

await (async () => {
  const configPath = $.absolute(argument.options.config);
  const isNewConfig = $.stat(configPath) == null;
  let config;

  if (isNewConfig) {
    config = await $.promptAsync(async (prompt) => {
      const host = (await prompt('Host: ')).trim();
      const port = Number((await prompt('Port: ')).trim());
      const username = (await prompt('Username: ')).trim();
      const identityFile = (await prompt('Identity file (optional): ')).trim();
      return { host, port, username, identityFile };
    });
  } else {
    try {
      config = JSON.parse($.read(configPath));
      config = Object.fromEntries(
        ['host', 'port', 'username', 'identityFile']
          .filter((key) => config?.[key] !== undefined)
          .map((key) => [key, config[key]])
      );
    } catch {
      argument.abort('Could not read SSH connection JSON.');
    }
  }

  const configErrors = getConfigErrors(config);
  if (configErrors.length > 0) {
    argument.abort(
      `Invalid SSH connection config:\n${configErrors.map((error) => `  ${error}`).join('\n')}`
    );
  }

  if (isNewConfig) {
    $.write(configPath, `${JSON.stringify(config, null, 2)}\n`);
    kurage.logger.out(`Created SSH connection JSON: ${configPath}`);
  }

  await kurage.$(
    [
      'ssh',
      '-o',
      'StrictHostKeyChecking=accept-new',
      ...(hasKurageAgentSocket ? ['-o', `IdentityAgent=${kurageAgentSocket}`] : []),
      ...(config.identityFile ? ['-i', config.identityFile] : []),
      ...(hasScript ? ['-T'] : []),
      '-p',
      String(config.port),
      `${config.username}@${config.host}`,
      ...argument.args,
    ],
    {
      stdio: hasScript
        ? [$.readStream(argument.options.script), 'inherit', 'inherit']
        : 'inherit',
    }
  );
})();
