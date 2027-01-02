import { initWasm } from '@resvg/resvg-wasm'
import wasm from '@resvg/resvg-wasm/index_bg.wasm'
import { shareImage, type Assets } from '../src/lib/share-card.ts'

// Pages supplies a precompiled module. Initialize it once per isolate.
const ready = initWasm(wasm)

export async function onRequest({ request, env }: { request: Request; env: { ASSETS: Assets } }) {
  await ready
  return shareImage(request, env.ASSETS)
}
