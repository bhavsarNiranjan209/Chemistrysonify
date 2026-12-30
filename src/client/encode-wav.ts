import { AudioBufferSource, BufferTarget, Output, WavOutputFormat } from 'mediabunny'
import { renderScore } from '../audio/engine'
import type { Soundtrack } from '../viz/export-frame'

// Keep the sound dialog's downloaded PNG and the embedded WAV cover identical.
export async function wavWithCover(track: Soundtrack, title: string, cover: Blob) {
  const output = new Output({
    format: new WavOutputFormat({ metadataFormat: 'id3' }),
    target: new BufferTarget(),
  })
  const audio = new AudioBufferSource({ codec: 'pcm-s16' })
  output.addAudioTrack(audio)
  output.setMetadataTags({
    title,
    images: [
      { data: new Uint8Array(await cover.arrayBuffer()), mimeType: cover.type, kind: 'coverFront' },
    ],
  })
  const buffer = await renderScore(track.score, track)
  try {
    await output.start()
    await audio.add(buffer)
    audio.close()
    await output.finalize()
    return new Blob([output.target.buffer!], { type: 'audio/wav' })
  } catch (error) {
    await output.cancel()
    throw error
  }
}
