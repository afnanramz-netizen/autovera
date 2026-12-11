/*
  What every server action answers with.

  A visitor only ever sees `message`: a plain sentence written for them.
  The database's own error text never leaves the server.
*/

export type FailureReason =
  /** Something in the form needs changing. `fields` says what. */
  | "invalid"
  /** Not signed in, or the session has run out. */
  | "signed-out"
  /** No backend is configured, or it did not answer. */
  | "unavailable"
  /** The backend is there but its tables have not been created yet. */
  | "not-set-up"
  /** A limit was reached, or the same thing was sent twice. */
  | "refused"
  /** Anything else. */
  | "failed";

export type ActionFailure = {
  ok: false;
  reason: FailureReason;
  message: string;
  /** Messages for single fields, by field name. */
  fields?: Record<string, string>;
};

export type ActionResult<T = null> =
  { ok: true; data: T; message?: string } | ActionFailure;
