import type { ChildProcess, SpawnOptions, StdioOptions } from 'node:child_process';
import childProcessModule from 'node:child_process';
import { PassThrough, Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';
import { finished } from 'node:stream/promises';
import type { Frame } from './backtrace.js';
import { Backtrace } from './backtrace.js';
import { Color } from './color.js';
import { Duration } from './duration.js';
import { Exception } from './exception.js';
import { Logger } from './logger.js';
import { Path } from './path.js';
import { Spellbook } from './spellbook.js';
import { Stopwatch } from './stopwatch.js';
import type { Time } from './time.js';

export type ExecHooks = {
  onStart?: (command: Command) => any;
  onEnd?: (command: Command, context: any) => void;
};

export class Stream extends PassThrough {
  static new(...args: ConstructorParameters<typeof Stream>): Stream {
    return new Stream(...args);
  }

  #buffer: Promise<Buffer> | undefined;

  buffer(): Promise<Buffer> {
    this.#buffer ??= buffer(this);
    return this.#buffer;
  }
}

export class Command {
  static #commandLineSafeStringRegex = /^[a-zA-Z0-9/._-]+$/;

  static get stream(): typeof Stream {
    return Stream;
  }

  static readonly #signals: NodeJS.Signals[] = [
    'SIGINT',
    'SIGTERM',
    'SIGHUP',
    'SIGQUIT',
    'SIGBREAK',
  ];

  static mergeStdio(
    options: SpawnOptions,
    overrideStdio: StdioOptions,
    defaultStdio: StdioOptions
  ): SpawnOptions {
    const mergedOptions = { ...options };
    if (!Object.hasOwn(mergedOptions, 'stdio')) {
      mergedOptions.stdio = defaultStdio;
      return mergedOptions;
    }

    if (!Array.isArray(mergedOptions.stdio)) {
      mergedOptions.stdio = [
        mergedOptions.stdio,
        mergedOptions.stdio,
        mergedOptions.stdio,
      ];
    }
    if (Array.isArray(overrideStdio)) {
      const mergedStdio = [...mergedOptions.stdio];
      overrideStdio.forEach((value, index) => {
        if (value != null) {
          mergedStdio[index] = value;
        }
      });
      mergedOptions.stdio = mergedStdio;
    }
    return mergedOptions;
  }

  static {
    Color.set('time', Color.get('cyan'));
    Color.set('path', Color.get('yellow'));
    Color.set('command', Color.get('gray'));
    Color.set('duration', Color.get('gray'));
    Color.set('success', Color.get('green'));
    Color.set('failure', Color.get('red'));

    Logger.addHandler('command-start', {
      write: Logger.err,
      format: (_: Time, command: Command): string => {
        return [
          Color.paint('time', `[${command.stopwatch.startTime}]`),
          Color.paint('path', process.cwd()),
          `@ ${Color.paint('command', command.toString())}`,
        ].join(' ');
      },
    });

    Logger.addHandler('command-end', {
      write: Logger.err,
      format: (_: Time, command: Command): string => {
        const exitCode = command.exitCode;
        return [
          Color.paint('time', `[${command.stopwatch.stopTime}]`),
          Color.paint(
            'duration',
            `${Duration.new(command.stopwatch.duration)}(${command.stopwatch.duration}ms)`
          ),
          `(${Color.paint(exitCode === 0 ? 'success' : 'failure', exitCode.toString())})`,
          `@ ${Color.paint('command', command.toString())}`,
        ].join(' ');
      },
    });
  }

  static new(...args: ConstructorParameters<typeof Command>): Command {
    return new Command(...args);
  }

  static async find(
    commandNames: readonly string[],
    fallback?: string
  ): Promise<string | undefined> {
    for (const commandName of commandNames) {
      const command = await Command.new([commandName, '--version']).execAsync(
        { stdio: 'ignore' },
        {}
      );
      if (command.exitCode === 0) {
        return commandName;
      }
    }
    return fallback;
  }

  static async loggingActionAsync(
    args: readonly string[],
    action: () => unknown | Promise<unknown>
  ) {
    const command = Command.new(args);
    command.#stopwatch.start();
    Logger.write('command-start', command);
    try {
      await action();
    } catch (e: unknown) {
      command.#exitCode = process.exitCode = 1;
      Logger.write('error', `UncaughtException: ${Exception.new(e).toString()}`);
    } finally {
      command.#stopwatch.stop();
      Logger.write('command-end', command);
    }
  }

  readonly #args: string[];

  readonly #string: string;

  get args(): readonly string[] {
    return this.#args;
  }

  readonly #stopwatch: Stopwatch = Stopwatch.new();

  get stopwatch(): Stopwatch {
    return this.#stopwatch;
  }

  #process: ChildProcess | undefined;

  get process(): ChildProcess | undefined {
    return this.#process;
  }

  #exitCode: number = 0;

  get exitCode(): number {
    if (this.#process != null && this.#process.exitCode != null) {
      return this.#process!.exitCode!;
    }

    return this.#exitCode;
  }

  #exception: Exception | undefined;

  get exception(): Exception | undefined {
    return this.#exception;
  }

  #caller: Frame | undefined;

  constructor(args: readonly string[]) {
    this.#args = [...args];
    this.#string = this.#args
      .map((arg) =>
        Command.#commandLineSafeStringRegex.test(arg) ? arg : JSON.stringify(arg)
      )
      .join(' ');
  }

  #appendExceptionMessage() {
    this.#exception!.error.message =
      this.#exception!.error.message === ''
        ? this.toString()
        : `${this.#exception!.error.message} @ ${this}`;
  }

  #setupExec(hooks: ExecHooks, caller?: Frame): any {
    this.#stopwatch.start();
    this.#exitCode = 1;
    this.#caller = caller;
    for (const signal of Command.#signals) {
      process.on(signal, this.kill);
    }
    return hooks.onStart?.(this);
  }

  #cleanupExec(hooks: ExecHooks, context: any, started: boolean) {
    this.#stopwatch.stop();
    for (const signal of Command.#signals) {
      process.off(signal, this.kill);
    }
    if (started) {
      hooks.onEnd?.(this, context);
    }
  }

  async execAsync(
    options: SpawnOptions = {},
    hooks: ExecHooks = {
      onStart: (command) => Logger.write('command-start', command),
      onEnd: (command) => Logger.write('command-end', command),
    },
    caller?: Frame
  ): Promise<Command> {
    let context: any;
    let started = false;
    let stdin: Readable | undefined;
    let stdout: Stream | undefined;
    let stderr: Stream | undefined;
    try {
      context = this.#setupExec(hooks, caller ?? Backtrace.caller(1));
      started = true;
      this.#process = undefined;
      this.#exception = undefined;

      if (this.#args.length === 0) {
        return this;
      }

      const mergedOptions = Command.mergeStdio(options, [], 'inherit');
      if (Array.isArray(mergedOptions.stdio)) {
        if (mergedOptions.stdio[0] instanceof Readable) {
          stdin = mergedOptions.stdio[0];
          mergedOptions.stdio[0] = 'pipe';
        }
        if (mergedOptions.stdio[1] instanceof Stream) {
          stdout = mergedOptions.stdio[1];
          mergedOptions.stdio[1] = 'pipe';
        }
        if (mergedOptions.stdio[2] instanceof Stream) {
          stderr = mergedOptions.stdio[2];
          mergedOptions.stdio[2] = 'pipe';
        }
      }
      this.#process = childProcessModule.spawn(
        this.#args[0]!,
        this.#args.slice(1),
        mergedOptions
      );

      if (this.#process.stdin != null && stdin != null) {
        stdin.pipe(this.#process.stdin);
      }

      if (this.#process.stdout != null && stdout != null) {
        this.#process.stdout.pipe(stdout);
      }
      if (this.#process.stderr != null && stderr != null) {
        this.#process.stderr.pipe(stderr);
      }
      stdout?.resume();
      stderr?.resume();

      await new Promise<void>((resolve) => {
        this.#process!.once('close', (_, signalName) => {
          this.#stopwatch.stop();
          if (this.#exception == null) {
            if (signalName != null) {
              this.#exception = Exception.new(`SignalException: ${signalName} @ ${this}`);
              this.#exception.error.stack = this.#exception.error.message;
            }
          }
          resolve();
        });

        this.#process!.once('error', (e) => {
          this.#stopwatch.stop();
          this.#exception = Exception.new(e);
          this.#appendExceptionMessage();
          this.#exception.error.stack = this.#exception.error.message;
          this.#process!.stdout?.destroy();
          this.#process!.stderr?.destroy();
          stdin?.destroy();
          stdout?.end();
          stderr?.end();
          resolve();
        });
      });

      await Promise.all(
        [stdout, stderr]
          .filter((stream): stream is Stream => stream != null)
          .map((stream) => finished(stream))
      );
    } catch (e: unknown) {
      this.#stopwatch.stop();
      this.#exception = Exception.new(e);
      this.#appendExceptionMessage();
      stdin?.destroy();
      stdout?.end();
      stderr?.end();
    } finally {
      this.#cleanupExec(hooks, context, started);
    }
    return this;
  }

  kill = (signal: NodeJS.Signals) => {
    if (this.#process != null && !this.#process.killed) {
      this.#process.kill(signal);
    }
  };

  throwIfException(): Command {
    if (this.#exception != null) {
      throw this.#exception.error;
    }

    return this;
  }

  exit() {
    if (this.#exception != null) {
      Logger.write('error', this.#exception.toString());
    }
    process.exit(this.exitCode);
  }

  exitIfFailure(): Command {
    if (this.exitCode !== 0) {
      this.exit();
    }
    return this.throwIfException();
  }

  toString(): string {
    if (this.#caller != null) {
      const path = this.#caller.getFileName();
      if (path != null && !Path.isBunfs(path)) {
        return `${this.#string} in ${Spellbook.normalizePath(path)}:${this.#caller.getLineNumber()}`;
      }
    }
    return this.#string;
  }
}
