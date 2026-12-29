import { useLayoutEffect, useRef, type ReactNode } from 'react'

/** Bundan küçükte yazılar okunmaz, o yüzden daha fazla küçültmek yerine ray kaydırılır. */
const SMALLEST = 0.72

interface Props {
  children: ReactNode
  /** Değişince tren yeniden ölçülür. */
  content: string
  /** Yeni vagon eklenince trenin sonunu göster. */
  followEnd?: boolean
}

/** Bütün trenleri tek satırda tutar: sığmıyorsa küçültür, yine sığmıyorsa kaydırır. */
export function Ray({ children, content, followEnd }: Props) {
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const frame = outer.current!
    const track = inner.current!
    const fit = () => {
      track.style.zoom = '1'
      const scale = Math.min(1, frame.clientWidth / track.offsetWidth)
      track.style.zoom = String(Math.max(SMALLEST, scale))
    }
    fit()
    frame.scrollLeft = followEnd ? frame.scrollWidth : 0
    const observer = new ResizeObserver(fit)
    observer.observe(frame)
    // Yazı tipi sonradan yüklenirse genişlik değişir.
    void document.fonts.ready.then(fit)
    return () => observer.disconnect()
  }, [content, followEnd])

  return (
    <div className="ray" ref={outer}>
      <div ref={inner}>{children}</div>
    </div>
  )
}
