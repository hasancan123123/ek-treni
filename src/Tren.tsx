import type { Train } from './lib/morphology'

interface Props {
  train: Train
  /** Kullanıcının yazdığı hâli: büyük harfler ve düzeltme işaretleri korunur. */
  written: string
  selected: number | null
  onSelect: (index: number) => void
}

/** Kök lokomotif, her ek bir vagon. */
export function Tren({ train, written, selected, onSelect }: Props) {
  let position = train.rootForm.length
  return (
    <ol className="tren" aria-label={written}>
      <li className="loko">
        <button aria-pressed={selected === 0} onClick={() => onSelect(0)}>
          <b>{written.slice(0, position)}</b>
          <span>{train.root.kind}</span>
        </button>
      </li>
      {train.wagons.map(({ suffix, form }, i) => {
        const text = written.slice(position, position + form.length)
        position += form.length
        return (
          <li key={`${i}-${suffix.id}`} className={suffix.group} style={{ animationDelay: `${Math.min(i, 12) * 45}ms` }}>
            <button aria-pressed={selected === i + 1} onClick={() => onSelect(i + 1)}>
              <b>{text}</b>
              <span>{suffix.name}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
