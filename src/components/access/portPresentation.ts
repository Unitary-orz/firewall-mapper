type PolicyLike = { id?: string; action: string };
type LineLike = { action: string; policies: readonly PolicyLike[] };

/** A path whose hit policies are all deny must read as denied even when the
 *  row itself came from a NAT rule (whose own action is only 已关联/未关联).
 *  Pure presentation: it never changes which policies were matched. */
export function lineVerdict(line: LineLike): string {
  const hasPermit = line.policies.some((p) => p.action === "permit");
  const hasDeny =
    line.policies.some((p) => p.action === "deny") ||
    (line.policies.length === 0 && line.action === "deny");
  if (!hasPermit && hasDeny) return "deny";
  return line.action;
}

/** permit / deny counts for a group, de-duplicated by policy id. */
export function countPolicyActions(
  lines: readonly { policies: readonly PolicyLike[] }[],
): { permit: number; deny: number } {
  const permit = new Set<string>();
  const deny = new Set<string>();
  for (const line of lines) {
    for (const p of line.policies) {
      const key = p.id ?? p.action;
      if (p.action === "permit") permit.add(key);
      else if (p.action === "deny") deny.add(key);
    }
  }
  return { permit: permit.size, deny: deny.size };
}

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
