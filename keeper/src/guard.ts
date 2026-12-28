/**
 * The keeper holds the router's key and nothing else.
 *
 * The contract already refuses a wrong key, but a keeper started with the
 * owner's key would be holding a key that *can* withdraw. Better to refuse to
 * run at all, and say why.
 */

export interface KeyCheck {
  me: string;
  owner: string;
  delegation: { router: string; expiresAt: number } | null;
  ledger: number;
}

/** Null when the key is fit to run with; otherwise the reason it is not. */
export function keyProblem(c: KeyCheck): string | null {
  if (c.me === c.owner) {
    return "this is the owner's key; the keeper must run with the router's key, which cannot withdraw";
  }
  if (!c.delegation) {
    return "the vault has no router delegated; nothing for this key to do";
  }
  if (c.delegation.router !== c.me) {
    return `this key is not the delegated router (${c.delegation.router})`;
  }
  return null;
}
