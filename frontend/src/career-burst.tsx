import { useEffect, useRef } from 'react'

export function CareerBurst({ roots, dark }: { roots: HTMLElement; dark: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const surface = canvas.current
    const context = surface?.getContext('2d')
    if (!surface || !context) return

    const sprites = Array.from(roots.querySelectorAll<SVGElement>('[data-orbit-icon] svg')).map((svg) => {
      const color = getComputedStyle(svg).color
      const clone = svg.cloneNode(true) as SVGElement
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
      clone.setAttribute('width', '64')
      clone.setAttribute('height', '64')
      clone.setAttribute('stroke', color)
      const image = new Image()
      image.src = 'data:image/svg+xml,' + encodeURIComponent(clone.outerHTML)
      return { image, color }
    })
    if (!sprites.length) return

    const width = surface.clientWidth
    const height = surface.clientHeight
    const dpr = Math.min(devicePixelRatio, 1.5, Math.sqrt(2_300_000 / Math.max(1, width * height)))
    surface.width = Math.ceil(width * dpr)
    surface.height = Math.ceil(height * dpr)
    context.scale(dpr, dpr)
    const compact = width < 700 || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4)
    const count = compact ? 52 : 112
    const particles = Array.from({ length: count }, (_, index) => {
      const angle = index * 2.399963
      const distance = Math.min(width, height) * (.23 + (index * 17 % 53) / 84)
      return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance,
        size: 9 + index * 13 % 32, spin: ((index % 9) - 4) * .33,
        sprite: sprites[index % sprites.length], duration: 700 + index * 31 % 530 }
    })
    let frame = 0
    const start = performance.now()

    function draw(now: number) {
      if (!context || document.hidden) return
      context.clearRect(0, 0, width, height)
      const elapsed = now - start
      if (elapsed >= 1240) return
      for (const item of particles) {
        if (elapsed >= item.duration) continue
        const t = elapsed / item.duration
        const distance = 1 - (1 - t) ** 3
        const x = width / 2 + item.x * distance
        const y = height / 2 + item.y * distance
        context.save()
        context.translate(x, y)
        context.globalAlpha = Math.min(1, t * 12) * (1 - t) * (dark ? .78 : .65)
        context.strokeStyle = item.sprite.color
        context.beginPath()
        context.moveTo(-item.x * .05 * (1 - t), -item.y * .05 * (1 - t))
        context.lineTo(0, 0)
        context.stroke()
        context.rotate(item.spin * t)
        const { image } = item.sprite
        if (image.complete && image.naturalWidth) {
          context.drawImage(image, -item.size / 2, -item.size / 2, item.size, item.size)
        } else {
          context.fillStyle = item.sprite.color
          context.fillRect(-1, -1, 3, 3)
        }
        context.restore()
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [roots, dark])

  return <canvas ref={canvas} className="career-burst" aria-hidden="true" />
}
