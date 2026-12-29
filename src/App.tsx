import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Duraklar } from './Duraklar'
import { Kur } from './Kur'
import { Lexicon } from './lib/lexicon'
import { analyze, correct, textOf, type Train } from './lib/morphology'
import { Ray } from './Ray'
import { Tren } from './Tren'

const EXAMPLES = ['Çekoslovakyalılaştıramadıklarımızdan mısınız', 'evlerimizdekilerden', 'kitaplığımda', 'gidiyorum', 'burnuna', 'yüzün']
const MAX_WORDS = 6
const MAX_LETTERS = 90
const number = new Intl.NumberFormat('tr')

const wordsIn = (text: string) =>
  (text.normalize('NFC').match(/\p{L}+(?:['’]\p{L}+)*/gu) ?? []).slice(0, MAX_WORDS).map((w) => w.slice(0, MAX_LETTERS))

function wordFromLink() {
  try {
    return decodeURIComponent(location.hash.slice(1)).slice(0, 200)
  } catch {
    return ''
  }
}

export function App() {
  const [lexicon, setLexicon] = useState<Lexicon | null>(null)
  const [failed, setFailed] = useState(false)
  const [building, setBuilding] = useState(false)
  const [extend, setExtend] = useState<Train | null>(null)

  useEffect(() => {
    fetch('./sozluk.txt')
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status))
        return response.text()
      })
      .then((text) => setLexicon(new Lexicon(text)))
      .catch(() => setFailed(true))
  }, [])

  return (
    <main>
      <header>
        <h1>Ek Treni</h1>
        <nav aria-label="Bölümler">
          <button aria-pressed={!building} onClick={() => setBuilding(false)}>Kelime ayır</button>
          <button aria-pressed={building} onClick={() => { setExtend(null); setBuilding(true) }}>Kendin kur</button>
        </nav>
      </header>
      {!lexicon && (
        <section className="sahne">
          <p className="bos" role="status">{failed ? 'Sözlük yüklenemedi. Bağlantını denetleyip sayfayı yenile.' : 'Sözlük yükleniyor.'}</p>
        </section>
      )}
      {lexicon && (building
        ? <Kur key={extend ? 'uzat' : 'yeni'} lexicon={lexicon} initial={extend} />
        : <Ayir lexicon={lexicon} onExtend={(train) => { setExtend(train); setBuilding(true) }} />)}
      <footer>
        {lexicon && <>Sözlükte {number.format(lexicon.size)} kök var. </>}
        Kök listesi <a href="https://github.com/Loodos/zemberek-python">Zemberek</a> projesinden (Apache 2.0) uyarlandı.
        Yazdığın kelimeler tarayıcından çıkmaz.
      </footer>
    </main>
  )
}

function Ayir({ lexicon, onExtend }: { lexicon: Lexicon; onExtend: (train: Train) => void }) {
  const [text, setText] = useState(() => wordFromLink() || EXAMPLES[0]!)
  const [active, setActive] = useState(0)
  const [reading, setReading] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const deferred = useDeferredValue(text)
  const words = useMemo(() => wordsIn(deferred).map((word) => {
    const readings = analyze(word, lexicon)
    const correction = correct(word, readings, lexicon)
    // Kurala uymayan yazımı ayırıp doğruymuş gibi göstermek yanıltır.
    return { word, correction, readings: correction ? [] : readings.slice(0, 6) }
  }), [deferred, lexicon])

  function write(next: string) {
    setText(next)
    setActive(0)
    setReading(0)
    setSelected(null)
    history.replaceState(null, '', `#${encodeURIComponent(next.trim())}`)
  }

  const current = words[Math.min(active, words.length - 1)]
  const train = current?.readings[reading] ?? current?.readings[0]

  return (
    <>
      <section className="sahne">
        <label className="giris">
          Bir kelime yaz
          <input value={text} spellCheck={false} autoComplete="off" autoCapitalize="off" maxLength={200} onChange={(e) => write(e.target.value)} />
        </label>
        <p className="ornekler">
          {EXAMPLES.map((example) => <button key={example} aria-pressed={text === example} onClick={() => write(example)}>{example}</button>)}
        </p>
        {words.length === 0 && <p className="bos">Tren kelimeni bekliyor.</p>}
        {words.some((w) => w.readings.length > 0) && (
          <Ray content={`${deferred}|${active}|${reading}`}>
            {words.map(({ word, readings }, i) => {
              const shown = i === active ? (readings[reading] ?? readings[0]) : readings[0]
              return shown && (
                <Tren
                  key={`${i}-${word}-${i === active ? reading : 0}`} train={shown} written={word.replace(/['’]/g, '')}
                  selected={i === active ? selected : null}
                  onSelect={(index) => { if (i !== active) setReading(0); setActive(i); setSelected(index) }}
                />
              )
            })}
          </Ray>
        )}
        {words.map(({ word, readings, correction }, i) => readings.length === 0 && (correction ? (
          <div key={i} className="yanlis" role="status">
            <p>"{word}" kurala uymuyor. Doğrusu <button onClick={() => write(text.replace(word, textOf(correction.train)))}>{textOf(correction.train)}</button></p>
            {correction.rules.length > 0 && <ul>{correction.rules.map((rule) => <li key={rule.text}>{rule.text}</li>)}</ul>}
          </div>
        ) : <p key={i} className="bos">"{word}" çözülemedi. Yazımını denetle.</p>))}
      </section>
      {train && current && (
        <div className="alt">
          <section>
            <h2>{current.word}</h2>
            <p>{summary(train)}</p>
            <button className="ana" onClick={() => onExtend({ ...train })}>Bu trene vagon ekle</button>
            {current.readings.length > 1 && (
              <>
                <h3>Olası okumalar</h3>
                <ul className="okumalar">
                  {current.readings.map((r, i) => (
                    <li key={i}>
                      <button aria-pressed={r === train} onClick={() => { setReading(i); setSelected(null) }}>
                        <b>{[r.rootForm, ...r.wagons.map((w) => w.form)].join(' + ')}</b>
                        <span>{[r.root.kind, ...r.wagons.map((w) => w.suffix.name)].join(' + ')}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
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

function summary({ root, wagons }: Train) {
  if (root.guess) return `"${root.lemma}" sözlükte yok. Ekleri kurallara göre tahmin ettim.`
  if (wagons.length === 0) return 'Bu kelime ek almamış ya da ekiyle birlikte sözlüğe girmiş.'
  const count = new Set(wagons.flatMap((w) => w.rules.map((r) => r.sound))).size
  return `Bir kök ve ${wagons.length} ek. Eklenirken ${count === 0 ? 'hiçbir ses kuralı çalışmadı' : `${count} farklı ses kuralı çalıştı`}.`
}
