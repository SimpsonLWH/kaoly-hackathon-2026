// Function references. A screen names a backend function as `api.threads.list`; that expression builds a
// reference that carries only the name "threads:list". The hooks in ./react look the name up in the
// fixtures (./mock-data). Nothing here reaches a network.

export type FunctionType = "query" | "mutation" | "action";

export type FunctionReference<
  Type extends FunctionType = FunctionType,
  Visibility extends "public" | "internal" = "public",
  // biome-ignore lint/suspicious/noExplicitAny: a reference accepts whatever its screen passes.
  Args = any,
  // biome-ignore lint/suspicious/noExplicitAny: and answers with whatever its fixture holds.
  Return = any,
> = {
  readonly _type: Type;
  readonly _visibility: Visibility;
  readonly _args: Args;
  readonly _returnType: Return;
  /** "threads:list". */
  readonly name: string;
};

// biome-ignore lint/suspicious/noExplicitAny: an unparameterised reference answers with anything.
export type FunctionReturnType<F> = F extends { _returnType: infer R } ? R : any;

export type PaginationOptions = { numItems: number; cursor: string | null };

export type PaginationResult<T> = { page: T[]; isDone: boolean; continueCursor: string };

/** The name a reference carries, as the fixtures key them: "threads:list". */
export function getFunctionName(ref: FunctionReference | string): string {
  return typeof ref === "string" ? ref : ref.name;
}

/** The reference for a name written out, such as "workosLink:link". */
export function makeFunctionReference<
  Type extends FunctionType,
  // biome-ignore lint/suspicious/noExplicitAny: as above.
  Args = any,
  // biome-ignore lint/suspicious/noExplicitAny: as above.
  Return = any,
>(name: string): FunctionReference<Type, "public", Args, Return> {
  return { name } as FunctionReference<Type, "public", Args, Return>;
}

// One reference per name, so `api.threads.list` is the same object every render and a hook's
// dependency list does not change on its own.
const refs = new Map<string, unknown>();

// "threads:list" for ["threads", "list"], "teams/invites:list" for a module in a folder.
// The root "api" is not part of the name.
function nameOf(full: readonly string[]): string {
  const path = full[0] === "api" ? full.slice(1) : full;
  if (path.length < 2) return path[0] ?? "";
  return `${path.slice(0, -1).join("/")}:${path[path.length - 1]}`;
}

function referenceFor(path: readonly string[]): unknown {
  const name = nameOf(path);
  const key = path.join(".");
  const made = refs.get(key);
  if (made) return made;
  const ref = new Proxy(
    { name },
    {
      get(target: { name: string }, prop: string | symbol) {
        // A symbol is a probe (a thenable check, a react element check): never a function name.
        if (typeof prop !== "string" || prop === "then" || prop === "name") {
          return prop === "name" ? target.name : undefined;
        }
        return referenceFor([...path, prop]);
      },
    },
  );
  refs.set(key, ref);
  return ref;
}

/** The whole backend as a name tree: `anyApi.threads.list` is the reference named "threads:list". */
// biome-ignore lint/suspicious/noExplicitAny: every branch of the tree is a reference or another branch.
export const anyApi: any = referenceFor(["api"]);
