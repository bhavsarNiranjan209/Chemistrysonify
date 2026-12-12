export function limiterCurve() {
  return Float32Array.from({ length: 2049 }, (_, i) => {
    const sample = i / 1024 - 1
    const magnitude = Math.abs(sample)
    return magnitude <= 0.8
      ? sample
      : Math.sign(sample) * (0.8 + 0.15 * Math.tanh((magnitude - 0.8) / 0.15))
  })
}
