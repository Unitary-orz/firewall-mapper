/** Collapse one chain (same source / NAT / destination) into a single row:
 *  ports ordered associated-first, policies de-duplicated by id. Pure display
 *  helper — it never changes how policies were matched. */
export function summarizeChain<
  T extends { action: string; policies: readonly { id: string; action: string }[] },
>(chain: T[]) {
  const associated = chain.filter((l) => l.policies.length > 0);
  const unassociated = chain.filter((l) => l.policies.length === 0);
  const seen = new Map<string, T["policies"][number]>();
  for (const line of associated) for (const p of line.policies) if (!seen.has(p.id)) seen.set(p.id, p);
  const policies = [...seen.values()];
  const hasDeny = chain.some((l) => l.action === "deny" || l.policies.some((p) => p.action === "deny"));
  const action =
    chain.length === 1 ? chain[0]!.action : hasDeny ? "deny" : associated.length > 0 ? "associated" : "unassociated";
  return { ports: [...associated, ...unassociated], associated, unassociated, policies, action };
}
