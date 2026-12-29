/**
 * Türkçenin ses kuralları. Ekler kalıp olarak yazılır, kök ya da gövdeye göre biçim alır:
 *
 *   A       a, e                 (küçük ünlü uyumu)
 *   I       ı, i, u, ü           (dar ünlüler)
 *   D, C    d/t, c/ç             (ünsüz benzeşmesi)
 *   K       k, ünlüden önce ğ    (ünsüz yumuşaması)
 *   (y)     yalnızca ünlüden sonra gelir: kaynaştırma ünsüzü
 *   (I)     yalnızca ünsüzden sonra gelir
 *
 * Kelimeler burada şapkasız ve küçük harflidir (bkz. fold).
 */
const VOWELS = 'aıoueiöü'
const BACK = 'aıou'
const ROUND = 'ouöü'
const VOICELESS = 'fstkçşhp'
const SOFT: Record<string, string> = { p: 'b', ç: 'c', t: 'd', k: 'ğ', g: 'ğ' }

export const isVowel = (char: string | undefined) => !!char && VOWELS.includes(char)
export const countVowels = (text: string) => [...text].filter(isVowel).length
const lastVowel = (text: string) => [...text].reverse().find(isVowel)

/** Küçük harfe çevirir ve düzeltme işaretini kaldırır. Harf sayısı değişmez. */
export const fold = (text: string) =>
  text.normalize('NFC').toLocaleLowerCase('tr').replace(/[âîû]/g, (c) => ({ â: 'a', î: 'i', û: 'u' })[c]!)
    .replace(/ı(?=\u0307)/g, 'i').replace(/\u0307/g, '')

/** Eklenecek parçanın son bölümü ve ses olaylarını belirleyen özellikleri. */
export interface Stem {
  /** Kelimenin buraya kadarki tamamı. */
  text: string
  /** Sondaki p, ç, t, k ünlüden önce yumuşar: kitap, kitabı. */
  soft?: boolean
  /** Son ünlüsü kalın olduğu hâlde ince ek alır: saat, saatler. */
  front?: boolean
  /** Son hecedeki ünlü düşer: burun, burnu. */
  drops?: boolean
  /** Son ünsüz ikizleşir: hak, hakkı. */
  doubles?: boolean
  /** "su" ve "ne" kaynaştırmada hep y alır: suyu, suyun, neyin. */
  takesY?: boolean
  /** "de-" ve "ye-" fiilleri: diyor, yiyecek. */
  narrows?: 'de' | 'ye'
  /** Fiillerde ünlü yalnızca edilgen ekinden önce düşer: ayır, ayrıl ama ayıran. */
  isVerb?: boolean
}

export type Sound =
  | 'uyum' | 'benzeşme' | 'yumuşama' | 'düşme' | 'ikizleşme' | 'kaynaştırma' | 'daralma' | 'incelme'

export interface Rule {
  sound: Sound
  text: string
}

export interface Joined {
  /** Ses olayından sonra gövde: kitap yerine kitab. */
  stem: string
  suffix: string
  rules: Rule[]
}

const soften = (text: string) =>
  text.endsWith('nk') ? `${text.slice(0, -1)}g` : text.slice(0, -1) + (SOFT[text.at(-1)!] ?? text.at(-1)!)

const dropVowel = (text: string) => text.slice(0, -2) + text.at(-1)!

/** Gövdenin ünlüyle başlayan bir ekten önce alabileceği biçim. */
export function beforeVowel(stem: Stem): { text: string; rules: Rule[] } {
  let { text } = stem
  const rules: Rule[] = []
  const change = (next: string, sound: Sound, name: string) => {
    rules.push({ sound, text: `${name}: ünlüyle başlayan ek gelince "${text}" "${next}" olur.` })
    text = next
  }
  if (stem.drops) change(dropVowel(text), 'düşme', 'Ünlü düşmesi')
  if (stem.doubles) change(text + text.at(-1)!, 'ikizleşme', 'Ünsüz ikizleşmesi')
  // İkizleşen kelimede de yumuşama olabilir: tıp, tıbbı.
  if (stem.soft && SOFT[text.at(-1)!]) {
    const next = stem.doubles ? soften(text).slice(0, -2) + SOFT[text.at(-1)!]!.repeat(2) : soften(text)
    change(next, 'yumuşama', 'Ünsüz yumuşaması')
  }
  return { text, rules }
}

/** Ekin kalıbını gövdeye uydurur. */
export function join(stem: Stem, template: string): Joined {
  const rules: Rule[] = []
  let base = stem.text
  let body = template
  let buffer = ''
  const optional = /^\((.)\)/.exec(template)
  if (optional) {
    const letter = optional[1]!
    body = template.slice(3)
    if (stem.takesY && letter !== 'y' && !(stem.text === 'ne' && letter === 's')) {
      // su + (s)I, su + (n)In, su + (I)m: hepsi y ile bağlanır. Tek ayrıklık "nesi".
      buffer = 'y'
      if (letter === 'I') body = `I${body}`
    } else if (letter === 'I') {
      if (!isVowel(base.at(-1))) body = `I${body}`
    } else if (isVowel(base.at(-1))) buffer = letter
    if (buffer) {
      rules.push({ sound: 'kaynaştırma', text: `Kaynaştırma: iki ünlü yan yana gelmesin diye araya "${buffer}" girer.` })
    }
  }

  // Şimdiki zaman geniş ünlüyü daraltır: anla-yor değil, anlıyor.
  if (template === '(I)yor' && /[ae]$/.test(base)) {
    const front = !BACK.includes(base.at(-1)!)
    const before = lastVowel(base.slice(0, -1))
    const narrow = highVowel(before ?? base.at(-1)!, before ? !BACK.includes(before) : front)
    const next = base.slice(0, -1) + narrow
    rules.push({ sound: 'daralma', text: `Ünlü daralması: -yor eki "${base}" sonundaki geniş ünlüyü daraltır, "${next}" olur.` })
    base = next
  } else if (stem.narrows && buffer === 'y' && (stem.narrows === 'ye' || body.startsWith('A'))) {
    const next = `${base.slice(0, -1)}i`
    rules.push({ sound: 'daralma', text: `Ünlü daralması: "${base}" fiili y sesinden önce "${next}" olur.` })
    base = next
  }

  const startsWithVowel = !buffer && (isVowel(body[0]) || body[0] === 'A' || body[0] === 'I')
  if (startsWithVowel) {
    const changed = beforeVowel({ ...stem, text: base, drops: stem.drops && (!stem.isVerb || template === 'Il') })
    base = changed.text
    rules.push(...changed.rules)
  }

  let suffix = buffer
  let vowel = lastVowel(stem.text === base ? base : stem.text) ?? 'e'
  if (template === '(I)yor' || stem.narrows) vowel = lastVowel(base) ?? vowel
  let front = stem.front || !BACK.includes(vowel)
  if (stem.front && BACK.includes(vowel) && /[AI]/.test(body)) {
    rules.push({ sound: 'incelme', text: `Uyum dışı: "${stem.text}" kalın ünlüyle biter ama sonu ince okunduğu için ince ek alır.` })
  }
  let harmony: string | undefined
  for (const [i, char] of [...body].entries()) {
    const previous = (base + suffix).at(-1)!
    let out = char
    if (char === 'A') out = front ? 'e' : 'a'
    else if (char === 'I') out = highVowel(vowel, front)
    else if (char === 'D' || char === 'C') {
      const hard = VOICELESS.includes(previous)
      out = char === 'D' ? (hard ? 't' : 'd') : hard ? 'ç' : 'c'
      if (hard && i === 0) {
        rules.push({ sound: 'benzeşme', text: `Ünsüz benzeşmesi: "${previous}" sert olduğu için ek "${out}" ile başlar.` })
      }
    } else if (char === 'K') out = 'k'
    if ((char === 'A' || char === 'I') && !harmony) harmony = `${vowel}${out}`
    if (isVowel(out)) {
      vowel = out
      front = !BACK.includes(out)
    }
    suffix += out
  }
  if (harmony && !stem.front) {
    const [from, to] = harmony
    rules.unshift({
      sound: 'uyum',
      text: `Ünlü uyumu: son ünlü "${from}" ${BACK.includes(from!) ? 'kalın' : 'ince'}${/[ıiuü]/.test(to!) ? ` ve ${ROUND.includes(from!) ? 'yuvarlak' : 'düz'}` : ''} olduğu için ekteki ünlü "${to}" olur.`,
    })
  }
  return { stem: base, suffix, rules }
}

function highVowel(previous: string, front: boolean) {
  const round = ROUND.includes(previous)
  return front ? (round ? 'ü' : 'i') : round ? 'u' : 'ı'
}
