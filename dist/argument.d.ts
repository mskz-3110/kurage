export type OptionConfig = {
  default?: string | boolean;
  choices?: readonly string[];
};
type CamelCase<Name extends string> = Name extends `${infer Head}-${infer Tail}`
  ? `${Head}${Capitalize<CamelCase<Tail>>}`
  : Name;
type OptionName<Flags extends string> = Flags extends `${string}--${infer Long}`
  ? Long extends `${infer Name} ${string}`
    ? CamelCase<Name>
    : CamelCase<Long>
  : Flags extends `-${infer Short} ${string}`
    ? Short
    : never;
type OptionValueType<Flags extends string> = Flags extends `${string}<${string}`
  ? string
  : boolean;
type OptionValues<
  Flags extends string,
  Value,
  Choices extends readonly string[] | undefined,
> =
  | (Choices extends readonly string[] ? Choices[number] : Value)
  | (Flags extends `${string}<${string}`
      ? (Choices extends readonly string[] ? Choices[number] : Value)[]
      : never);
export declare class Argument<
  Options extends {
    help: boolean;
  } = {
    help: boolean;
  },
> {
  #private;
  static new(...args: ConstructorParameters<typeof Argument>): Argument<{
    help: boolean;
  }>;
  get options(): Options;
  get args(): readonly string[];
  constructor(name: string);
  abort(message?: string, code?: number): never;
  option<const Flags extends string, const Config extends OptionConfig = OptionConfig>(
    flags: Flags,
    description: string,
    config?: Config
  ): Argument<
    Options &
      Record<
        OptionName<Flags>,
        OptionValues<
          Flags,
          Config extends {
            default: infer Default extends string | boolean;
          }
            ? Default
            : OptionValueType<Flags>,
          Config['choices']
        >
      >
  >;
  requiredOption<
    const Flags extends string,
    const Config extends OptionConfig = OptionConfig,
  >(
    flags: Flags,
    description: string,
    config?: Config
  ): Argument<
    Options &
      Record<
        OptionName<Flags>,
        OptionValues<
          Flags,
          Config extends {
            default: infer Default extends string | boolean;
          }
            ? Default
            : OptionValueType<Flags>,
          Config['choices']
        >
      >
  >;
  command(usage: string, description: string): this;
  example(example: string): this;
  parse(args: readonly string[]): this;
  help(): string;
}
export {};
