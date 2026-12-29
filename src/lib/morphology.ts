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

export interface Correction {
  train: Train
  /** Yazılana uymayan ses kuralları. */
  rules: Rule[]
}

const LOOSE: Record<string, string> = { A: 'ae', I: 'ıiuü', D: 'dt', C: 'cç', K: 'kğg' }

/** Yazılan parça bu ekin, ses kuralları yanlış uygulanmış hâli olabilir mi? Kalıptaki sabit harfler aynen tutmalı. */
function resembles(form: string, written: string, template: string): boolean {
  const body = template.replace(/^\((.)\)/, '')
  const extra = form.length - body.length
  return form.length === written.length && [...form].every((char, i) => {
    if (char === written[i]) return true
    const symbol = i < extra ? (LOOSE.I!.includes(char) ? 'I' : '') : body[i - extra]!
    return !!LOOSE[symbol]?.includes(written[i]!)
  })
}

/**
 * Kurala uymayan bir yazımın doğrusunu bulur: dolapı, dolabı.
 *
 * Kökün ses özelliklerini kapatıp gevşek bir karşılaştırmayla hangi eklerin kastedildiğini arar,
 * sonra aynı ekleri gerçek köke kurallarıyla ekler. Yalnızca analyze sözlükten çözüm bulamadıysa
 * ya da kelime ancak küçük harfle yazılmış bir özel adla açıklanabiliyorsa çalışır.
 */
export function correct(word: string, readings: Train[], lexicon: Lexicon): Correction | null {
  if (/['’]/.test(word)) return null
  const lowercase = word[0] === fold(word)[0]
  const trusted = (t: Train) => !t.root.guess && (t.root.kind !== 'özel ad' || !lowercase || t.wagons.length === 0)
  if (readings.some(trusted)) return null

  const target = fold(word)
  const names = readings.filter((t) => !t.root.guess).map((t) => t.root.text)
  let best: Train | null = null
  const search = (naive: Train, root: Root) => {
    if (naive.wagons.length > 0 && textOf(naive).length === target.length && endCost(naive.state) < Infinity) {
      const real = naive.wagons.reduce<Train | null>((t, w) => t && attach(t, w.suffix), start(root))
      if (real && textOf(real) !== target && (!best || real.cost < best.cost)) best = real
    }
    if (naive.wagons.length === MAX_WAGONS) return
    for (const suffix of FROM.get(naive.state) ?? []) {
      if (suffix.cost >= 1.9) continue // Seyrek ekler öneri için fazla zorlama kalır.
      const next = attach(naive, suffix)
      if (!next) continue
      const { form } = next.wagons.at(-1)!
      const from = textOf(next).length - form.length
      if (resembles(form, target.slice(from, from + form.length), suffix.template)) search(next, root)
    }
  }
  for (const root of lexicon.rootsOf(target)) {
    // "iranlı" özel addan geliyor, başka bir kökün yanlış yazımı değil. "kitapı"da iki kök de aynı.
    if (names.length > 0 && !names.includes(root.text)) continue
    if (root.kind === 'özel ad' || !target.startsWith(root.text) || root.text.length < 2) continue
    const { soft: _s, drops: _d, doubles: _i, front: _f, takesY: _y, ...naive } = root
    search(start(naive), root)
  }
  if (!best) return null
  return { train: best, rules: brokenRules(best, target) }
}

/** Yazılandan ilk ayrılan ekin kuralları: öğretici olan, hatanın olduğu yerdir. */
function brokenRules(train: Train, target: string): Rule[] {
  let step = start(train.root)
  for (const { suffix } of train.wagons) {
    step = attach(step, suffix)!
    const text = textOf(step)
    if (target.startsWith(text)) continue
    const { form, rules } = step.wagons.at(-1)!
    const suffixIsRight = target.slice(text.length - form.length, text.length) === form
    // Ek doğruysa hata gövdededir, ekin kendi kurallarını saymak kafa karıştırır.
    return rules.filter((r) => (r.sound === 'uyum' || r.sound === 'benzeşme') !== suffixIsRight)
  }
  return []
}
