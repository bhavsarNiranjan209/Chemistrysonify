import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  Quality,
  WebMOutputFormat,
  canEncodeAudio,
  canEncodeVideo,
} from 'mediabunny'
import { renderScore } from '../audio/engine'
import type { Soundtrack } from '../viz/export-frame'

const fps = 30
const audioQuality = new Quality({ bitrate: 128_000 })
const sampleRate = 48000

export async function videoEncoder(canvas: HTMLCanvasElement, bitrate: number, preferred: string) {
  const quality = new Quality({ bitrate })
  const { width, height } = canvas
  const configs = [
    { video: 'avc', audio: 'aac', extension: 'mp4' },
    { video: 'vp9', audio: 'opus', extension: 'webm' },
    { video: 'vp8', audio: 'opus', extension: 'webm' },
  ] as const
  // Prefer the requested container. Show the working alternative if its codecs are unavailable.
  const ordered = [...configs].sort(
    (a, b) => Number(b.extension === preferred) - Number(a.extension === preferred),
  )
  for (const config of ordered) {
    const [picture, sound] = await Promise.all([
      canEncodeVideo(config.video, { width, height, quality, frameRate: fps }),
      canEncodeAudio(config.audio, { numberOfChannels: 1, sampleRate, quality: audioQuality }),
    ])
    if (picture && sound)
      return {
        extension: config.extension,
        async encode(
          track: Soundtrack,
          signal: AbortSignal,
          draw: (time: number, audio: AudioBuffer) => Promise<void>,
          progress: (value: number) => void,
        ) {
          const audio = await renderScore(track.score, track, sampleRate)
          signal.throwIfAborted()
          const output = new Output({
            format: config.extension === 'mp4' ? new Mp4OutputFormat() : new WebMOutputFormat(),
            target: new BufferTarget(),
          })
          const frames = new CanvasSource(canvas, { codec: config.video, quality })
          const mix = new AudioBufferSource({ codec: config.audio, quality: audioQuality })
          output.addVideoTrack(frames, { frameRate: fps })
          output.addAudioTrack(mix)
          try {
            await output.start()
            await mix.add(audio)
            mix.close()
            const count = Math.ceil(audio.duration * fps)
            for (let i = 0; i < count; i++) {
              signal.throwIfAborted()
              const time = i / fps
              await draw(time, audio)
              await frames.add(time, Math.min(1 / fps, audio.duration - time))
              progress((i + 1) / count)
            }
            signal.throwIfAborted()
            await output.finalize()
            return new Blob([output.target.buffer!], { type: 'video/' + config.extension })
          } catch (error) {
            await output.cancel()
            throw error
          }
        },
      }
  }
  throw Error(
    'This browser cannot encode MP4 or WebM with sound. Choose PNG or try another browser.',
  )
}
