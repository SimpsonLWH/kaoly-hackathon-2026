// The shapes an optimistic update is written against. A screen moves a record before the write lands;
// with no server behind this app, that move is the only one there is.

import type { FunctionReference, FunctionReturnType } from "./server";

export type OptimisticLocalStore = {
  getQuery<Ref extends FunctionReference<"query">>(
    ref: Ref,
    args?: Ref["_args"],
  ): FunctionReturnType<Ref> | undefined;
  getAllQueries<Ref extends FunctionReference<"query">>(
    ref: Ref,
  ): { args: Ref["_args"]; value: FunctionReturnType<Ref> | undefined }[];
  setQuery<Ref extends FunctionReference<"query">>(
    ref: Ref,
    args: Ref["_args"],
    value: FunctionReturnType<Ref> | undefined,
  ): void;
};

export type OptimisticUpdate<Args> = (store: OptimisticLocalStore, args: Args) => void;
