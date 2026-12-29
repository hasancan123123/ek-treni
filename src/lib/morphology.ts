import { countVowels, fold, join, type Rule, type Stem } from './phonology'
import { guessRoot, type Lexicon, type Root } from './lexicon'
import { endCost, FROM, type State, type Suffix } from './suffixes'

export interface Wagon {
  suffix: Suffix
  /** Son hâli: sonraki ek yumuşattıysa "lik" değil "liğ". */
  form: string
  rules: Rule[]
}

export interface Train {
  root: Root
  /** Kökün bu kelimedeki biçimi: kitap yerine kitab. */
  rootForm: string
  wagons: Wagon[]
  state: State
  cost: number
}

export const start = (root: Root): Train => ({ root, rootForm: root.text, wagons: [], state: root.state, cost: root.cost })
export const textOf = (train: Train) => train.rootForm + train.wagons.map((w) => w.form).join('')

function stemOf(train: Train): Stem {
  const last = train.wagons.at(-1)
  if (!last) return train.root
  return { text: textOf(train), soft: last.suffix.template.endsWith('K') }
}

/** Trenin sonuna bir vagon ekler. Ses olayları bir önceki vagonu da değiştirebilir. */
export function attach(train: Train, suffix: Suffix): Train | null {
  const stem = stemOf(train)
  if (suffix.when && !suffix.when(stem.text, train.root, train.wagons.length === 0)) return null
  const joined = join(stem, suffix.template)
  const wagons = [...train.wagons]
  let { rootForm } = train
  const last = wagons.pop()
  if (last) {
    const before = stem.text.length - last.form.length
    wagons.push({ ...last, form: joined.stem.slice(before) })
  } else rootForm = joined.stem
  wagons.push({ suffix, form: joined.suffix, rules: joined.rules })
  return { root: train.root, rootForm, wagons, state: suffix.to, cost: train.cost + suffix.cost }
}

export const options = (train: Train): Suffix[] =>
  (FROM.get(train.state) ?? []).filter((s) => s.common && attach(train, s) !== null)

const MAX_WAGONS = 20

/**
 * Bir kelimenin bütün çözümlerini bulur, en olasısı başta.
 *
 * Kelimeyi sondan kırpmak yerine baştan kurar: olası her kökten yola çıkar, sıradaki eki üretir
 * ve ortaya çıkan parça kelimeyle uyuşmuyorsa o yolu bırakır. Böylece ses kuralları tek yerde,
 * üretirken yazılmış olur, çözmek için tersleri gerekmez.
 */
export function analyze(word: string, lexicon: Lexicon): Train[] {
  const [head, ...rest] = fold(word).split(/['’]/)
  const target = head! + rest.join('')
  // Kesme işareti kökün bittiği yeri söyler: İstanbul'da
  const rootEnd = rest.length ? head!.length : null

  const found: Train[] = []
  const search = (train: Train) => {
    const text = textOf(train)
    if (text === target && endCost(train.state) < Infinity) found.push({ ...train, cost: train.cost + endCost(train.state) })
    if (train.wagons.length === MAX_WAGONS) return
    for (const suffix of FROM.get(train.state) ?? []) {
      const next = attach(train, suffix)
      if (!next) continue
      const grown = textOf(next)
      // Son harf sonraki ekle değişebilir (k, ğ olur), o yüzden denetimin dışında kalır.
      if (grown.length <= target.length && target.startsWith(grown.slice(0, -1))) search(next)
    }
  }

  for (const root of lexicon.rootsOf(target)) {
    if (rootEnd === null || root.text.length === rootEnd) search(start(root))
  }
  // Bakanlığı'na: kesme işareti kökten değil, çekimli bir addan sonra gelmiş.
  if (found.length === 0 && rootEnd !== null) {
    for (const root of lexicon.rootsOf(target)) search(start(root))
  }
  if (found.length === 0) {
    const ends = rootEnd !== null ? [rootEnd] : Array.from({ length: Math.max(0, target.length - 2) }, (_, i) => i + 3)
    for (const end of ends) {
      const text = target.slice(0, end)
      if (countVowels(text) > 0) search(start(guessRoot(text)))
    }
    // Bilinmeyen kökte en çok harfi eklerle açıklayan çözüm en iyi tahmindir.
    return dedupe(found.sort((a, b) => a.root.text.length - b.root.text.length || a.cost - b.cost))
  }
  return dedupe(found.sort((a, b) => a.cost - b.cost || b.root.text.length - a.root.text.length))
}

/** Aynı kök ve aynı eklerle kurulan çözümleri teke indirir. */
function dedupe(trains: Train[]): Train[] {
  const seen = new Set<string>()
  return trains.filter((train) => {
    const key = [train.root.text, train.root.kind, ...train.wagons.map((w) => w.suffix.name + w.form)].join('|')
    return !seen.has(key) && seen.add(key)
  })
}
