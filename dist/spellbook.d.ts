import type {
  CopySyncOptions,
  Dirent,
  GlobOptionsWithFileTypes,
  RmOptions,
  Stats,
} from 'node:fs';
import type { Readable } from 'node:stream';
import type { URL } from 'node:url';
import type { InspectOptions } from 'node:util';
export type DirBlock = () => Promise<void>;
export type MemberNames = {
  properties: string[];
  accessors: string[];
  methods: string[];
};
export type FetchOptions = RequestInit & {
  timeout?: number;
};
export declare class DownloadError extends Error {
  readonly url: string;
  readonly status: number;
  constructor(url: string | URL, status: number);
}
export declare class Spellbook {
  #private;
  static root(value?: string): string;
  static homedir(): string;
  static chdirAsync(dir: string, block?: DirBlock): Promise<string>;
  static sleepAsync(ms: number): Promise<void>;
  static mkdirAsync(dir: string, block?: DirBlock): Promise<string>;
  static tmpdirAsync(block?: DirBlock): Promise<string>;
  static uuid(): string;
  static format(template: string, values: Record<string, unknown>): string;
  static parseSemver(version: string):
    | {
        major: number;
        minor: number;
        patch: number;
      }
    | undefined;
  static compareSemver(left: string, right: string): -1 | 0 | 1 | undefined;
  static findIndex<T>(
    values: readonly T[],
    predicate: (value: T, index: number, values: readonly T[]) => boolean,
    fromIndex?: number
  ): number;
  static squeezeBlankLines(lines: string[]): string[];
  static sliceRange<T>(
    values: readonly T[],
    startIndex: number,
    endIndex: number,
    invert?: boolean
  ): T[];
  static extrangeAsync(
    lines: string[],
    start: string,
    end: string,
    invert?: boolean
  ): Promise<string[]>;
  static exists(path: string): boolean;
  static absolute(path: string): string;
  static relative(toPath: string, fromPath?: string): string;
  static stat(path: string): Stats | undefined;
  static needsUpdate(srcStats: Stats, dstStats: Stats | undefined): boolean;
  static copy(
    srcPath: string | URL,
    dstPath: string | URL,
    options?: CopySyncOptions
  ): void;
  static rename(oldPath: string, newPath: string): void;
  static remove(path: string, options?: RmOptions): void;
  static glob(
    pattern: string | readonly string[],
    options: GlobOptionsWithFileTypes
  ): Dirent<string>[];
  static urlToPath(url: string | URL): string;
  static normalizePath(path: string): string;
  static selfDir(url: string | URL, relativePath?: string): string;
  static selfBasename(url: string | URL): string;
  static dirname(path: string): string;
  static filename(path: string): string;
  static extname(path: string): string;
  static basename(path: string): string;
  static write(path: string, data: string | Uint8Array, isAppend?: boolean): void;
  static append(path: string, data: string | Uint8Array): void;
  static replace(path: string, data: string | Uint8Array): void;
  static read(path: string, encoding?: BufferEncoding): string;
  static readStream(
    path: string,
    options?: {
      encoding?: BufferEncoding;
    }
  ): Readable;
  static readStreamLinesAsync(stream: Readable): Promise<string[]>;
  static promptAsync<T>(
    block: (
      prompt: (message: string) => Promise<string>,
      hidden: (message: string) => Promise<string>
    ) => Promise<T>
  ): Promise<T>;
  static readLinesAsync(path: string, encoding?: BufferEncoding): Promise<string[]>;
  static fetchAsync(url: string | URL, options?: FetchOptions): Promise<Response>;
  static downloadAsync(
    url: string | URL,
    path: string,
    options?: FetchOptions
  ): Promise<string>;
  static assertEqual(value1: unknown, value2: unknown, message?: string): void;
  static parseMemberNames(value: unknown, ignoreNames: readonly string[]): MemberNames;
  static inspect(value: unknown, options?: InspectOptions): string;
}
