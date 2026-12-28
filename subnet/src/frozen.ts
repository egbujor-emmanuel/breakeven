/** Players answer in plain text, which has no word for the chain's big whole numbers. They cross as "123n". */
export const freeze = (v: unknown): string => JSON.stringify(v, (_, x) => (typeof x === 'bigint' ? `${x}n` : x))
export const thaw = (text: string): unknown =>
  JSON.parse(text, (_, x) => (typeof x === 'string' && /^-?\d+n$/.test(x) ? BigInt(x.slice(0, -1)) : x))
