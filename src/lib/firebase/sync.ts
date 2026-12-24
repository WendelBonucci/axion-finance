export function cacheFor<T extends { revision: string; records: { size: number } }>() {
  let cached: { uid: string; value: T } | undefined;
  return {
    remember(uid: string, value: T) {
      cached = { uid, value };
    },
    clear() {
      cached = undefined;
    },
    get(uid: string, revision: string, count: number) {
      return revision && cached?.uid === uid && cached.value.revision === revision && cached.value.records.size === count ? cached.value : undefined;
    },
  };
}
export function historyPage<T>(list: T[], page: number, size = 50) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const index = Math.min(Math.max(0, page), pages - 1);
  return { pages, index, rows: list.slice(index * size, (index + 1) * size) };
}
