import { useState } from 'react'
import { Duraklar } from './Duraklar'
import type { Lexicon, Root } from './lib/lexicon'
import { attach, options, start, textOf, type Train } from './lib/morphology'
import { fold } from './lib/phonology'
import type { Group } from './lib/suffixes'
import { Ray } from './Ray'
import { Tren } from './Tren'

const GROUPS: [Group, string][] = [
  ['isim', 'İsim ekleri'], ['fiil', 'Zaman, kip ve olumsuzluk'], ['kişi', 'Kişi ekleri'], ['yapım', 'Yeni kelime yapan ekler'],
]

/** Yazılan kelimeyi köke çevirir. "gelmek" yazan "gel-" fiilini kasteder. */
function findRoots(text: string, lexicon: Lexicon): Root[] {
  const word = fold(text.trim())
  const verb = /^(.+)m[ae]k$/.exec(word)?.[1]
  const roots = [...(verb ? lexicon.find(verb).filter((r) => r.verb) : []), ...lexicon.find(word)]
  return roots.filter((r) => r.state !== 'Bitti' && r.state !== 'BanaSana').sort((a, b) => a.cost - b.cost)
    .filter((r, i, all) => all.findIndex((o) => o.kind === r.kind) === i)
}

interface Props {
  lexicon: Lexicon
  initial: Train | null
}

export function Kur({ lexicon, initial }: Props) {
  const [text, setText] = useState(initial ? initial.root.lemma : 'göz')
  const [train, setTrain] = useState<Train | null>(() => {
    if (initial) return initial
    const root = findRoots('göz', lexicon)[0]
    return root ? start(root) : null
  })
  const [selected, setSelected] = useState<number | null>(null)
  const roots = findRoots(text, lexicon)
  const available = train ? options(train) : []

  function choose(root: Root | undefined) {
    setTrain(root ? start(root) : null)
    setSelected(null)
  }

  function removeLast() {
    if (!train) return
    // Baştan kurmak, son ekin değiştirdiği harfleri de geri getirir: kitab, kitap olur.
    const kept = train.wagons.slice(0, -1).reduce<Train>((t, w) => attach(t, w.suffix)!, start(train.root))
    setTrain(kept)
    setSelected(null)
  }

  return (
    <>
      <section className="sahne">
        <label className="giris">
          Kök
          <input
            value={text} spellCheck={false} autoComplete="off" maxLength={30}
            onChange={(e) => { setText(e.target.value); choose(findRoots(e.target.value, lexicon)[0]) }}
          />
        </label>
        {roots.length > 1 && (
          <p className="ornekler">
            {roots.map((root) => (
              <button key={root.kind} aria-pressed={train?.root.kind === root.kind} onClick={() => choose(root)}>
                {root.lemma}{root.verb && '-'} ({root.kind})
              </button>
            ))}
          </p>
        )}
        {train
          ? <Ray content={textOf(train)} followEnd><Tren key={train.root.kind + train.root.text} train={train} written={textOf(train)} selected={selected} onSelect={setSelected} /></Ray>
          : <p className="bos">{text.trim() ? `"${text.trim()}" sözlükte yok ya da ek almıyor. Başka bir kök dene.` : 'Bir kök yaz: göz, kitap, gelmek.'}</p>}
        {train && train.wagons.length > 0 && <button className="ana" onClick={removeLast}>Son vagonu çıkar</button>}
      </section>
      {train && (
        <div className="alt">
          <section>
            <h2>{available.length ? 'Sıradaki vagon' : 'Son durak'}</h2>
            {available.length === 0 && <p>Bu ekten sonra başka ek gelmez.</p>}
            {GROUPS.map(([group, title]) => {
              const list = available.filter((s) => s.group === group)
              return list.length > 0 && (
                <div key={group} className="grup">
                  <h3>{title}</h3>
                  <ul>
                    {list.map((suffix) => {
                      const next = attach(train, suffix)!
                      return (
                        <li key={suffix.id}>
                          <button className={group} onClick={() => { setTrain(next); setSelected(null) }}>
                            <b>-{next.wagons.at(-1)!.form}</b> {suffix.name}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}
          </section>
          <section>
            <h2>Duraklar</h2>
            <Duraklar train={train} selected={selected} />
          </section>
        </div>
      )}
    </>
  )
}
