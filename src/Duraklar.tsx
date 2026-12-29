import { useEffect, useRef } from 'react'
import { attach, start, textOf, type Train } from './lib/morphology'
import { join } from './lib/phonology'

/** Bir ekin alabileceği biçimleri örnek gövdelere ekleyerek bulur: -lar, -ler. */
function variants(template: string): string[] {
  const samples = ['kal', 'gel', 'bul', 'gül', 'kap', 'tek', 'tut', 'küs', 'ata', 'dere', 'koru', 'sürü']
  return [...new Set(samples.map((text) => join({ text }, template).suffix))]
}

/** Kelimenin kökten son hâline kadar geçtiği adımlar. */
export function Duraklar({ train, selected }: { train: Train; selected: number | null }) {
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    if (selected !== null) list.current?.children[selected]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [selected])

  const { root } = train
  let current = start(root)
  const steps = train.wagons.map(({ suffix }) => {
    current = attach(current, suffix)!
    return { suffix, word: textOf(current), rules: current.wagons.at(-1)!.rules }
  })
  const isBack = /[aıou][^aıoueiöü]*$/.test(root.text)

  return (
    <ol className="duraklar" ref={list}>
      <li className={selected === 0 ? 'secili' : ''}>
        <b className="kelime">{root.lemma}{root.kind === 'fiil' && '-'}</b>
        <div>
          <h3>Kök</h3>
          <p>{root.guess ? 'Sözlükte yok, bu bir tahmin.' : `Sözlükteki hâli: ${root.lemma}${root.kind === 'fiil' ? (isBack ? 'mak' : 'mek') : ''} (${root.kind})`}</p>
        </div>
      </li>
      {steps.map(({ suffix, word, rules }, i) => (
        <li key={i} className={selected === i + 1 ? 'secili' : ''}>
          <b className="kelime">{word}</b>
          <div>
            <h3>{suffix.name}</h3>
            <p>{suffix.meaning} <span className="bicim">Biçimleri: {variants(suffix.template).map((v) => `-${v}`).join(', ')}</span></p>
            {rules.length > 0 && <ul>{rules.map((rule) => <li key={rule.text}>{rule.text}</li>)}</ul>}
          </div>
        </li>
      ))}
    </ol>
  )
}
