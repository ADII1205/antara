/** Collision-resistant ids with a readable prefix, e.g. `med_lq3k_8f2a`. */
export function nextId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
