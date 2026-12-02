export async function runUploadQueue<T>(items: T[], process: (item: T) => Promise<void>, shouldStop: () => boolean) {
  let cursor = 0
  async function worker() {
    while (!shouldStop() && cursor < items.length) await process(items[cursor++])
  }
  await Promise.all([worker(), worker()])
}
