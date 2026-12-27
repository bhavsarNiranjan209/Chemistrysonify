// Short, locally synthesized feedback. Create the context only after a gesture.
let context: AudioContext | undefined
export function silence() {
  void context?.close()
  context = undefined
}

type Effect = 'coffee' | 'breakfast' | 'lunch' | 'diamond' | 'tick' | 'clink' | 'cheers'
export function playEffect(effect: Effect) {
  if (!window.AudioContext) return
  try {
    const audio = (context ??= new AudioContext())
    if (audio.state === 'suspended') void audio.resume().catch(silence)
    function strike(hz: number, delay = 0, decay = 0.25, level = 0.08) {
      const start = audio.currentTime + delay
      const source = audio.createOscillator()
      const gain = audio.createGain()
      source.frequency.value = hz
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(level, start + 0.005)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + decay)
      source.connect(gain).connect(audio.destination)
      source.start(start)
      source.stop(start + decay)
    }
    if (effect === 'tick') return strike(330, 0, 0.09)
    if (effect === 'diamond' || effect === 'cheers') {
      const pitch = effect === 'diamond' ? 2080 : 1320
      for (let i = 0; i < 6; i++) strike(pitch * (1 + i * 0.29), i * 0.075, 0.62, 0.065)
      return
    }
    const pitch = { coffee: 1800, breakfast: 1500, lunch: 1100, clink: 1900 }[effect]
    strike(pitch, 0.08)
    strike(pitch * 1.51, 0.08, 0.28, 0.045)
    if (effect === 'clink') return
    // A short filtered noise burst gives each dish a different pouring or sizzling sound.
    const noise = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.45), audio.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    const source = audio.createBufferSource()
    source.buffer = noise
    const filter = audio.createBiquadFilter()
    filter.type = 'bandpass'
    const start = audio.currentTime
    filter.frequency.setValueAtTime(effect === 'breakfast' ? 3200 : pitch / 3, start)
    filter.frequency.linearRampToValueAtTime(
      effect === 'breakfast' ? 5100 : pitch / 2,
      start + 0.45,
    )
    const gain = audio.createGain()
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(0.11, start + 0.05)
    gain.gain.linearRampToValueAtTime(0, start + 0.45)
    source.connect(filter).connect(gain).connect(audio.destination)
    source.start()
  } catch {
    // The bench and dialogs also work without audio.
    silence()
  }
}

export function celebrate(layer: HTMLElement) {
  const colors = ['#2dd4bf', '#a3e635', '#ff8277', '#86b4ff', '#efefef']
  const symbols = ['H', 'He', 'C', 'N', 'O', 'Na', 'Cl', 'Fe', 'Au', 'Ne', 'Ca', 'Li']
  const pieces = innerWidth < 600 ? 44 : 88
  for (let i = 0; i < pieces; i++) {
    const tile = document.createElement('span')
    const color = colors[i % colors.length]
    const atom = i % 4 === 0
    if (atom) tile.textContent = symbols[(i / 4) % symbols.length]
    Object.assign(tile.style, {
      position: 'absolute',
      top: '-36px',
      left: Math.random() * 100 + '%',
      color,
      background: atom ? 'transparent' : color,
      border: atom ? '1px solid currentColor' : 'none',
      font: '600 13px/28px var(--mono)',
      textAlign: 'center',
      width: atom ? '26px' : '9px',
      height: atom ? '30px' : '5px',
    })
    layer.append(tile)
    const rotation = Math.random() * 360 - 180
    const animation = tile.animate(
      [
        { transform: 'translateY(0) rotate(' + rotation + 'deg)', opacity: 1 },
        { opacity: 1, offset: 0.75 },
        {
          transform:
            'translate(' +
            (Math.random() * 18 - 9) +
            'vw,110vh) rotate(' +
            (rotation + 360) +
            'deg)',
          opacity: 0,
        },
      ],
      { duration: 1650 + Math.random() * 1250, delay: Math.random() * 550, easing: 'ease-in' },
    )
    animation.onfinish = () => tile.remove()
  }
}
