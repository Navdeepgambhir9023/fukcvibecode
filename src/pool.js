// Concurrency-limited processing pool (Decision 17A)

/**
 * Process items with limited concurrency.
 *
 * @template T, R
 * @param {T[]} items - Items to process
 * @param {(item: T, index: number) => Promise<R>} fn - Async processor
 * @param {number} concurrency - Max concurrent operations
 * @returns {Promise<R[]>} Results in order
 */
export async function pool(items, fn, concurrency) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await fn(items[index], index);
    }
  }

  const workers = [];
  for (let i = 0; i < Math.min(concurrency, items.length); i++) {
    workers.push(worker());
  }

  await Promise.all(workers);
  return results;
}
