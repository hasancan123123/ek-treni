import { beforeVowel, fold, type Stem } from './phonology'
import type { State } from './suffixes'

export interface Root extends Stem {
  /** Sözlükteki yazılışı. Fiillerde -mek, -mak yoktur. */
  lemma: string
  /** Ek almaya hangi durumdan başlar. */
  state: State
  kind: string
  /** Sıralamada geri düşürür: özel adlar yaygın kelimelerin önüne geçmesin. */
  cost: number
  verb?: { aorist: 'I' | 'A'; passiveN: boolean; causativeT: boolean }
  guess?: boolean
}

/** Çekimi kurala uymayan az sayıda kelime. */
const BY_HAND: Root[] = [
  ...['ben', 'sen'].flatMap((lemma): Root[] => [
    { lemma, text: lemma, state: 'BenSen', kind: 'zamir', cost: -0.2 },
    // bene, sene değil: bana, sana
    { lemma, text: lemma.replace('e', 'a'), state: 'BanaSana', kind: 'zamir', cost: -0.2 },
  ]),
  ...['biz', 'siz'].map((lemma): Root => ({ lemma, text: lemma, state: 'BizSiz', kind: 'zamir', cost: -0.2 })),
  ...['o', 'bu', 'şu'].map((lemma): Root => ({ lemma, text: lemma, state: 'Gösterme', kind: 'zamir', cost: -0.2 })),
  ...['su', 'ne'].map((lemma): Root => ({ lemma, text: lemma, state: 'İsim', kind: lemma === 'su' ? 'isim' : 'zamir', cost: 0, takesY: true })),
  ...['değil', 'gibi'].map((lemma): Root => ({ lemma, text: lemma, state: 'İsim', kind: 'edat', cost: 0 })),
  ...['birbir', 'kimi'].map((lemma): Root => ({ lemma, text: lemma, state: 'İsim', kind: 'zamir', cost: 0 })),
  { lemma: 'birisi', text: 'birisi', state: 'İyelik3', kind: 'zamir', cost: 0 },
]

const KINDS: Record<string, [string, State]> = {
  n: ['isim', 'İsim'], o: ['özel ad', 'İsim'], f: ['fiil', 'Fiil'], q: ['soru eki', 'Soru'], s: ['çekimsiz', 'Bitti'],
}

/**
 * Sözlük satırı: kök, tür, bayraklar.
 * y yumuşar, d ünlüsü düşer, i ikizleşir, k ince ek alır, I/A geniş zamanı -ır/-ar,
 * n edilgeni -n, t ettirgeni -t, 3 iyelikli birleşik (açıortayı), z zaman adı (yarınki).
 */
function parseLine(line: string): Root {
  const [lemma, type, flags] = line.split('\t') as [string, string, string]
  const [kind, state] = KINDS[type]!
  const has = (flag: string) => flags.includes(flag)
  const text = fold(lemma)
  const shown = type === 'o' ? lemma[0]!.toLocaleUpperCase('tr') + lemma.slice(1) : lemma
  const root: Root = { lemma: shown, text, kind, state, cost: type === 'o' ? 1.5 : 0 }
  if (type !== 'o') {
    root.soft = has('y')
    root.drops = has('d')
    root.doubles = has('i')
  }
  root.front = has('k')
  if (has('3') && /[ıiuü]$/.test(text)) root.state = 'İyelik3'
  else if (has('z')) root.state = 'ZamanAdı'
  if (type === 'f') {
    root.verb = { aorist: has('A') ? 'A' : 'I', passiveN: has('n'), causativeT: has('t') }
    root.isVerb = true
    if (text === 'de' || text === 'ye') root.narrows = text
  }
  return root
}

/** Kökleri, kelimenin başında görünebilecekleri her biçimle bulmayı sağlar: burun ve burn, kitap ve kitab. */
export class Lexicon {
  private readonly byForm = new Map<string, Root[]>()
  readonly size: number

  constructor(source: string) {
    const roots = [...BY_HAND, ...source.split('\n').filter(Boolean).map(parseLine)]
    this.size = roots.length
    for (const root of roots) {
      const forms = new Set([root.text])
      if (root.soft || root.drops || root.doubles) forms.add(beforeVowel(root).text)
      if (root.narrows) forms.add(`${root.text[0]}i`)
      if (root.state === 'Fiil' && /[ae]$/.test(root.text)) {
        for (const vowel of 'ıiuü') forms.add(root.text.slice(0, -1) + vowel)
      }
      for (const form of forms) {
        const list = this.byForm.get(form)
        if (list) list.push(root)
        else this.byForm.set(form, [root])
      }
    }
  }

  /** Kelimenin başındaki olası kökler. */
  rootsOf(word: string): Root[] {
    const found = new Set<Root>()
    for (let end = 1; end <= word.length; end++) {
      for (const root of this.byForm.get(word.slice(0, end)) ?? []) found.add(root)
    }
    return [...found]
  }

  /** Yazılışı tam olarak bu olan kökler. */
  find(text: string): Root[] {
    return (this.byForm.get(text) ?? []).filter((root) => root.text === text)
  }
}

/** Sözlükte olmayan kelimeler için: yeni adlar, yabancı kelimeler. */
export const guessRoot = (text: string): Root => ({ lemma: text, text, state: 'İsim', kind: 'tahmin', cost: 5, guess: true })
