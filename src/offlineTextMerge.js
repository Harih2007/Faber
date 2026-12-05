export function mergeOfflineTextSnapshots(baseValue, snapshots) {
  const base = String(baseValue ?? '');
  const changes = [];
  for (const snapshot of snapshots) {
    const value = String(snapshot.value ?? '');
    if (value === base) continue;
    let start = 0;
    while (start < base.length && start < value.length && base[start] === value[start]) start++;
    let suffix = 0;
    while (suffix < base.length - start && suffix < value.length - start && base[base.length - 1 - suffix] === value[value.length - 1 - suffix]) suffix++;
    changes.push({ start, end: base.length - suffix, insert: value.slice(start, value.length - suffix), client: String(snapshot.client) });
  }
  if (!changes.length) return base;
  changes.sort((a, b) => a.start - b.start || a.end - b.end || a.client.localeCompare(b.client));
  const merged = [];
  for (const change of changes) {
    const previous = merged.at(-1);
    if (previous && change.start === previous.start && change.end === previous.end) {
      if (change.start === change.end) {
        const separator = previous.insert && change.insert && !/\s$/.test(previous.insert) && !/^\s/.test(change.insert) ? '\n' : '';
        previous.insert += separator + change.insert;
      } else {
        previous.insert = [...new Set([previous.insert, change.insert])].filter(Boolean).join('\n');
      }
      continue;
    }
    if (previous && change.start < previous.end) {
      previous.end = Math.max(previous.end, change.end);
      previous.insert = [...new Set([previous.insert, change.insert])].filter(Boolean).join('\n');
      continue;
    }
    merged.push({ ...change });
  }
  let result = base;
  for (const change of merged.reverse()) result = result.slice(0, change.start) + change.insert + result.slice(change.end);
  return result;
}
