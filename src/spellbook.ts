import cryptoModule from 'node:crypto';
import type {
  CopySyncOptions,
  Dirent,
  GlobOptionsWithFileTypes,
  RmOptions,
  Stats,
} from 'node:fs';
import fsModule from 'node:fs';
import osModule from 'node:os';
import pathModule from 'node:path';
import readlineModule from 'node:readline';
import { createInterface } from 'node:readline/promises';
import type { Readable } from 'node:stream';
import type { URL } from 'node:url';
import urlModule from 'node:url';
import type { InspectOptions } from 'node:util';
import utilModule from 'node:util';
import { Bytes } from './bytes.js';
import { Color } from './color.js';
import { Line } from './line.js';
import { Path } from './path.js';

export type DirBlock = () => Promise<void>;

export type MemberNames = {
  properties: string[];
  accessors: string[];
  methods: string[];
};

export type FetchOptions = RequestInit & {
  timeout?: number;
};

export class DownloadError extends Error {
  readonly url: string;

  readonly status: number;

  constructor(url: string | URL, status: number) {
    const urlString = String(url);
    super(JSON.stringify({ status, url: urlString }));
    this.name = 'DownloadError';
    this.url = urlString;
    this.status = status;
  }
}

export class Spellbook {
  static #ignoreStaticNames: string[] = ['length', 'name', 'prototype'];

  static #ignoreInstanceNames: string[] = ['constructor'];

  static #isWsl =
    process.platform === 'linux' &&
    (process.env.WSL_INTEROP != null ||
      osModule.release().toLowerCase().includes('microsoft'));

  static #semverPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

  static #modeAllPermissions: number = 0o777;

  static #emptyBytes = new Uint8Array();

  static #root: string = process.env.INIT_CWD ?? process.cwd();

  static root(value?: string): string {
    if (value != null) {
      Spellbook.#root = value;
    }
    return Spellbook.#root;
  }

  static homedir(): string {
    return osModule.homedir();
  }

  static async chdirAsync(dir: string, block?: DirBlock): Promise<string> {
    const oldDir = process.cwd();
    let newDir = dir;
    try {
      process.chdir(dir);
      newDir = process.cwd();
      await block?.();
    } finally {
      if (process.cwd() !== oldDir) {
        process.chdir(oldDir);
      }
    }
    return newDir;
  }

  static async sleepAsync(ms: number): Promise<void> {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, ms);
    });
  }

  static async mkdirAsync(dir: string, block?: DirBlock): Promise<string> {
    fsModule.mkdirSync(dir, {
      recursive: true,
    });
    return await Spellbook.chdirAsync(dir, block);
  }

  static async tmpdirAsync(block?: DirBlock): Promise<string> {
    const dir = osModule.tmpdir();
    return block == null ? dir : await Spellbook.chdirAsync(dir, block);
  }

  static uuid(): string {
    return cryptoModule.randomUUID();
  }

  static format(template: string, values: Record<string, unknown>): string {
    return template.replace(/\{\{|\}\}|\{([^{}]+)\}/g, (match, expression?: string) => {
      if (expression == null) {
        return match === '{{' ? '{' : '}';
      }

      const [name, format, ...rest] = expression.split(':');
      if (name === '' || rest.length > 0) {
        return match;
      }
      if (!Object.hasOwn(values, name!)) {
        return match;
      }

      const value = values[name!];
      if (format == null) {
        return String(value);
      }
      if (format.length === 0) {
        return match;
      }
      if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
        return match;
      }

      if (value < 0) {
        return `-${String(-value).padStart(format.length, format)}`;
      }
      return String(value).padStart(format.length, format);
    });
  }

  static parseSemver(
    version: string
  ): { major: number; minor: number; patch: number } | undefined {
    const match = Spellbook.#semverPattern.exec(version);
    if (match == null) {
      return undefined;
    }

    const [major, minor, patch] = match.slice(1, 4).map(Number);
    if (![major, minor, patch].every(Number.isSafeInteger)) {
      return undefined;
    }
    return { major: major!, minor: minor!, patch: patch! };
  }

  static compareSemver(left: string, right: string): -1 | 0 | 1 | undefined {
    if (left === right) {
      return 0;
    }

    const a = Spellbook.parseSemver(left);
    const b = Spellbook.parseSemver(right);
    if (a == null || b == null) {
      return undefined;
    }

    for (const part of ['major', 'minor', 'patch'] as const) {
      if (a[part] !== b[part]) {
        return a[part] < b[part] ? -1 : 1;
      }
    }
    return 0;
  }

  static findIndex<T>(
    values: readonly T[],
    predicate: (value: T, index: number, values: readonly T[]) => boolean,
    fromIndex: number = 0
  ): number {
    for (let index = Math.max(0, fromIndex); index < values.length; index += 1) {
      if (predicate(values[index]!, index, values)) {
        return index;
      }
    }
    return -1;
  }

  static squeezeBlankLines(lines: string[]): string[] {
    const squeezedLines = lines.filter(
      (line, index) =>
        line.trim() !== '' || (index > 0 && lines[index - 1]!.trim() !== '')
    );
    if (squeezedLines.at(-1)?.trim() === '') {
      squeezedLines.pop();
    }
    return squeezedLines;
  }

  static sliceRange<T>(
    values: readonly T[],
    startIndex: number,
    endIndex: number,
    invert: boolean = false
  ): T[] {
    return invert
      ? [...values.slice(0, startIndex), ...values.slice(endIndex + 1)]
      : values.slice(startIndex + 1, endIndex);
  }

  static async extrangeAsync(
    lines: string[],
    start: string,
    end: string,
    invert: boolean = false
  ): Promise<string[]> {
    const startIndex = Spellbook.findIndex(lines, (line) => line === start);
    if (startIndex < 0) {
      return invert ? lines : [];
    }

    const endIndex = Spellbook.findIndex(lines, (line) => line === end, startIndex + 1);
    if (endIndex < 0) {
      return invert ? lines : [];
    }

    return Spellbook.sliceRange(lines, startIndex, endIndex, invert);
  }

  static exists(path: string): boolean {
    return path === '' ? false : fsModule.existsSync(path);
  }

  static absolute(path: string): string {
    return pathModule.resolve(path);
  }

  static relative(toPath: string, fromPath: string = process.cwd()): string {
    return pathModule.relative(fromPath, toPath);
  }

  static stat(path: string): Stats | undefined {
    return Spellbook.exists(path) ? fsModule.statSync(path) : undefined;
  }

  static needsUpdate(srcStats: Stats, dstStats: Stats | undefined): boolean {
    if (dstStats == null) {
      return true;
    }

    return dstStats.mtime < srcStats.mtime;
  }

  static copy(srcPath: string | URL, dstPath: string | URL, options?: CopySyncOptions) {
    fsModule.cpSync(srcPath, dstPath, options);
  }

  static rename(oldPath: string, newPath: string) {
    if (Spellbook.exists(newPath)) {
      const stats = Spellbook.stat(newPath)!;
      fsModule.chmodSync(oldPath, stats.mode & Spellbook.#modeAllPermissions);
      fsModule.chownSync(oldPath, stats.uid, stats.gid);
    }
    fsModule.renameSync(oldPath, newPath);
  }

  static remove(path: string, options: RmOptions = {}) {
    if (Spellbook.exists(path)) {
      fsModule.rmSync(path, {
        recursive: true,
        force: true,
        ...options,
      });
    }
  }

  static glob(
    pattern: string | readonly string[],
    options: GlobOptionsWithFileTypes
  ): Dirent<string>[] {
    return fsModule.globSync(pattern, options);
  }

  static urlToPath(url: string | URL): string {
    return urlModule.fileURLToPath(url);
  }

  static normalizePath(path: string): string {
    return Spellbook.#isWsl && path.startsWith('file://')
      ? urlModule.fileURLToPath(path)
      : path;
  }

  static selfDir(url: string | URL, relativePath: string = '.'): string {
    return pathModule.resolve(
      pathModule.dirname(urlModule.fileURLToPath(url)),
      relativePath
    );
  }

  static selfBasename(url: string | URL): string {
    return pathModule.basename(urlModule.fileURLToPath(url));
  }

  static dirname(path: string): string {
    return pathModule.parse(path).dir;
  }

  static filename(path: string): string {
    return pathModule.parse(path).name;
  }

  static extname(path: string): string {
    return pathModule.parse(path).ext;
  }

  static basename(path: string): string {
    return pathModule.parse(path).base;
  }

  static write(path: string, data: string | Uint8Array, isAppend: boolean = false) {
    let fd: number | undefined;
    try {
      const dir = Spellbook.dirname(path);
      if (dir !== '' && !Spellbook.exists(dir)) {
        fsModule.mkdirSync(dir, {
          recursive: true,
        });
      }
      fd = fsModule.openSync(path, isAppend ? 'a' : 'w');
      fsModule.writeSync(fd, typeof data === 'string' ? Bytes.fromLines([data]) : data);
      fsModule.fsyncSync(fd);
      fsModule.closeSync(fd);
      fd = undefined;
    } finally {
      if (fd != null) {
        fsModule.closeSync(fd);
      }
    }
  }

  static append(path: string, data: string | Uint8Array) {
    Spellbook.write(path, data, true);
  }

  static replace(path: string, data: string | Uint8Array) {
    const tmpPath = Path.with(path, {
      name: `.${Spellbook.filename(path)}.${Spellbook.uuid()}`,
    });
    try {
      Spellbook.write(tmpPath, data);
      Spellbook.rename(tmpPath, path);
    } finally {
      Spellbook.remove(tmpPath);
    }
  }

  static read(path: string, encoding: BufferEncoding = 'utf8'): string {
    return fsModule.readFileSync(path, { encoding });
  }

  static readStream(path: string, options?: { encoding?: BufferEncoding }): Readable {
    return fsModule.createReadStream(pathModule.resolve(path), options);
  }

  static async readStreamLinesAsync(stream: Readable): Promise<string[]> {
    const lines = [];
    for await (const line of readlineModule.createInterface({
      input: stream,
      crlfDelay: Infinity,
    })) {
      lines.push(line);
    }
    return lines;
  }

  static async promptAsync<T>(
    block: (
      prompt: (message: string) => Promise<string>,
      hidden: (message: string) => Promise<string>
    ) => Promise<T>
  ): Promise<T> {
    const input = process.stdin;
    const output = process.stdout;
    const prompt = createInterface({ input, output, terminal: false });
    const ask = async (message: string, hidden: boolean) => {
      if (hidden && (!input.isTTY || input.setRawMode == null)) {
        throw new Error('Hidden input requires an interactive terminal.');
      }
      output.write(message);
      const wasRaw = input.isRaw;
      if (hidden) input.setRawMode(true);
      try {
        const value = await prompt.question('');
        if (hidden) output.write(Line.eol);
        return value;
      } finally {
        if (hidden) input.setRawMode(wasRaw);
      }
    };
    try {
      return await block(
        (message) => ask(message, false),
        (message) => ask(message, true)
      );
    } finally {
      prompt.close();
    }
  }

  static async readLinesAsync(
    path: string,
    encoding: BufferEncoding = 'utf8'
  ): Promise<string[]> {
    return Spellbook.readStreamLinesAsync(
      fsModule.createReadStream(pathModule.resolve(path), { encoding })
    );
  }

  static async fetchAsync(
    url: string | URL,
    options: FetchOptions = {}
  ): Promise<Response> {
    const { timeout, ...requestInit } = options;
    if (timeout != null) {
      const timeoutSignal = AbortSignal.timeout(timeout);
      requestInit.signal =
        requestInit.signal == null
          ? timeoutSignal
          : AbortSignal.any([requestInit.signal, timeoutSignal]);
    }
    return await (Object.keys(requestInit).length === 0
      ? fetch(url)
      : fetch(url, requestInit));
  }

  static async downloadAsync(
    url: string | URL,
    path: string,
    options: FetchOptions = {}
  ): Promise<string> {
    const response = await Spellbook.fetchAsync(url, options);
    if (!response.ok) {
      throw new DownloadError(url, response.status);
    }

    Spellbook.write(path, Spellbook.#emptyBytes);
    if (response.body != null) {
      for await (const chunk of response.body) {
        Spellbook.append(path, chunk);
      }
    }
    return path;
  }

  static assertEqual(value1: unknown, value2: unknown, message: string = '') {
    if (value1 !== value2) {
      throw new Error(
        `${message !== '' ? `${message} ` : ''}${JSON.stringify([value1, value2], null, 2)}`
      );
    }
  }

  static parseMemberNames(value: unknown, ignoreNames: readonly string[]): MemberNames {
    const properties: string[] = [];
    const accessors: string[] = [];
    const methods: string[] = [];
    let descriptors = Object.entries(Object.getOwnPropertyDescriptors(value));
    const prototype = Object.getPrototypeOf(value);
    if (descriptors.length === 0 && prototype != null) {
      descriptors = Object.entries(Object.getOwnPropertyDescriptors(prototype));
    }
    for (const [name, descriptor] of descriptors) {
      if (ignoreNames.includes(name)) {
        continue;
      }

      if (typeof descriptor.get === 'function' || typeof descriptor.set === 'function') {
        accessors.push(name);
        continue;
      }

      if (typeof descriptor.value === 'function') {
        if ((descriptor.value.toString() as string).startsWith('class ')) {
          properties.push(name);
        } else {
          methods.push(name);
        }
        continue;
      }

      properties.push(name);
    }
    return {
      properties,
      accessors,
      methods,
    };
  }

  static inspect(
    value: unknown,
    options: InspectOptions = { depth: null, colors: true, compact: false }
  ): string {
    if (value == null) {
      return String(value);
    }

    if (typeof value === 'function') {
      return `${Color.paint('inspect-class', `[class ${value.name}]`, options.colors)} ${utilModule.inspect(
        Spellbook.parseMemberNames(value, Spellbook.#ignoreStaticNames),
        options
      )}`;
    }

    if (typeof value === 'object') {
      if ('toJSON' in value && typeof value.toJSON === 'function') {
        return utilModule.inspect(value.toJSON(), options);
      }

      return utilModule.inspect(
        Spellbook.parseMemberNames(value, Spellbook.#ignoreInstanceNames),
        options
      );
    }

    return utilModule.inspect(value, options);
  }

  static {
    Color.set('inspect-class', Color.get('cyan'));
  }
}
