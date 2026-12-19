// The error a backend function throws with a plain value attached. The screens read `err.data` to show
// the server's own sentence, so the shape is kept even though nothing throws one here.

export class ConvexError<Data = string> extends Error {
  readonly data: Data;
  readonly name = "ConvexError";

  constructor(data: Data) {
    super(typeof data === "string" ? data : JSON.stringify(data));
    this.data = data;
  }
}
