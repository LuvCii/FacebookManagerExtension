import { delay } from "./loadingService"

export interface MockApiResult {
  succeeded: number
  failed: number
}

export async function runMockApiAction(
  ids: string[],
  perItemDelay = 450,
): Promise<MockApiResult> {
  await delay(600)
  let succeeded = 0
  let failed = 0
  for (const [index] of ids.entries()) {
    await delay(perItemDelay)
    if (index % 7 === 6) failed += 1
    else succeeded += 1
  }
  return { succeeded, failed }
}

export function summarizeMockResult(result: MockApiResult, noun: string): string {
  const { succeeded, failed } = result
  if (failed === 0) return `Đã ${noun} ${succeeded} mục thành công`
  if (succeeded === 0) return `Không ${noun} được mục nào (${failed} lỗi)`
  return `Đã ${noun} ${succeeded} mục, ${failed} mục gặp lỗi`
}
