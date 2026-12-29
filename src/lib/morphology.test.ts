import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { Lexicon } from './lexicon'
import { analyze, attach, correct, start, textOf, type Train } from './morphology'
import { fold, join } from './phonology'
import { endCost, FROM } from './suffixes'

let lexicon: Lexicon
beforeAll(() => {
  lexicon = new Lexicon(readFileSync('public/sozluk.txt', 'utf8'))
})

const parts = (train: Train) => [train.rootForm, ...train.wagons.map((w) => w.form)].join('+')
const best = (word: string) => parts(analyze(word, lexicon)[0]!)
const all = (word: string) => analyze(word, lexicon).map(parts)

describe('join', () => {
  const add = (text: string, template: string, more = {}) => {
    const { stem, suffix } = join({ text, ...more }, template)
    return stem + suffix
  }

  it('ünlü uyumuna uyar', () => {
    expect(['kız', 'ev', 'okul', 'göz'].map((w) => add(w, '(I)m'))).toEqual(['kızım', 'evim', 'okulum', 'gözüm'])
    expect(add('saat', 'lAr', { front: true })).toBe('saatler')
  })

  it('sert ünsüzden sonra eki sertleştirir', () => {
    expect([add('kitap', 'DA'), add('masa', 'DA'), add('ağaç', 'DAn')]).toEqual(['kitapta', 'masada', 'ağaçtan'])
  })

  it('ünlüyle başlayan ekten önce gövdeyi değiştirir', () => {
    expect(add('kitap', '(y)I', { soft: true })).toBe('kitabı')
    expect(add('kitap', 'lAr', { soft: true })).toBe('kitaplar')
    expect(add('renk', '(s)I', { soft: true })).toBe('rengi')
    expect(add('burun', '(s)I', { drops: true })).toBe('burnu')
    expect(add('hak', '(s)I', { doubles: true })).toBe('hakkı')
    expect(add('tıp', '(s)I', { doubles: true, soft: true })).toBe('tıbbı')
    expect(add('kayıp', '(s)I', { drops: true, soft: true })).toBe('kaybı')
  })

  it('kaynaştırma ünsüzünü yalnızca ünlüden sonra kullanır', () => {
    expect([add('kapı', '(y)I'), add('ev', '(y)I'), add('kapı', '(s)I')]).toEqual(['kapıyı', 'evi', 'kapısı'])
    expect([add('su', '(s)I', { takesY: true }), add('su', '(I)m', { takesY: true })]).toEqual(['suyu', 'suyum'])
  })

  it('şimdiki zamanda geniş ünlüyü daraltır', () => {
    expect(['anla', 'bekle', 'özle', 'topla', 'oku', 'gel'].map((w) => add(w, '(I)yor')))
      .toEqual(['anlıyor', 'bekliyor', 'özlüyor', 'topluyor', 'okuyor', 'geliyor'])
  })
})

describe('fold', () => {
  it('Türkçe büyük harfleri doğru çevirir ve harf sayısını korur', () => {
    expect(['ISPARTA', 'İZMİR', 'Hikâye', 'Millî'].map(fold)).toEqual(['ısparta', 'izmir', 'hikaye', 'milli'])
  })
})

describe('analyze', () => {
  it.each([
    ['evlerimizdekilerden', 'ev+ler+imiz+de+ki+ler+den'],
    ['Çekoslovakyalılaştıramadıklarımızdan', 'çekoslovakya+lı+laş+tır+ama+dık+lar+ımız+dan'],
    ['muvaffakiyetsizleştiricileştiriveremeyebileceklerimizdenmişsinizcesine',
      'muvaffakiyet+siz+leş+tir+ici+leş+tir+iver+eme+yebil+ecek+ler+imiz+den+miş+siniz+cesine'],
    ['kitaplığımda', 'kitap+lığ+ım+da'],
    ['burnuna', 'burn+u+na'],
    ['gidiyorum', 'gid+iyor+um'],
    ['diyecek', 'di+yecek'],
    ['ayrılan', 'ayrıl+an'],
    ['ayıran', 'ayır+an'],
    ['gelmeyiz', 'gel+me+yiz'],
    ['bana', 'ban+a'],
    ['dünkü', 'dün+kü'],
    ["İstanbul'da", 'istanbul+da'],
  ])('%s', (word, expected) => expect(best(word)).toBe(expected))

  it('eş yazılan kelimelerin bütün okumalarını bulur', () => {
    const readings = analyze('yüzün', lexicon).map((t) => `${t.root.kind} ${t.wagons[0]?.suffix.name}`)
    expect(readings).toEqual(expect.arrayContaining(['isim Tamlayan', 'isim İyelik, senin', 'fiil Emir, 2. çoğul kişi']))
    expect(all('ağacın')).toEqual(expect.arrayContaining(['ağac+ın', 'ağa+cı+n']))
  })

  it.each(['kitaplerden', 'evlar', 'kitapı', 'gelyor'])('kurala uymayan "%s" için sözlükten çözüm uydurmaz', (word) => {
    expect(analyze(word, lexicon).every((t) => t.root.guess || t.root.kind === 'özel ad')).toBe(true)
  })

  it('sözlükte olmayan kökü tahmin eder ve bunu belirtir', () => {
    const [train] = analyze("Hasancan'ınki", lexicon)
    expect([parts(train!), train!.root.guess]).toEqual(['hasancan+ın+ki', true])
  })

  it('harf olmayan ya da çözülemeyen girdide boş döner', () => {
    expect([analyze('', lexicon), analyze('brrr', lexicon)]).toEqual([[], []])
  })
})

describe('correct', () => {
  const fix = (word: string) => {
    const found = correct(word, analyze(word, lexicon), lexicon)
    return found && textOf(found.train)
  }

  it.each([
    ['dolapı', 'dolabı'], ['kitapım', 'kitabım'], ['ağaçı', 'ağacı'], ['şehire', 'şehre'], ['renki', 'rengi'],
    ['evlar', 'evler'], ['kitaplerden', 'kitaplardan'], ['ağaçda', 'ağaçta'], ['saatlar', 'saatler'], ['olmasi', 'olması'],
  ])('%s yerine %s önerir', (wrong, right) => expect(fix(wrong)).toBe(right))

  it('hatanın olduğu yerdeki kuralı söyler', () => {
    const { rules } = correct('dolapı', analyze('dolapı', lexicon), lexicon)!
    expect(rules.map((r) => r.sound)).toEqual(['yumuşama'])
  })

  it.each(['dolabı', 'dolaplar', 'evi', 'saatler', 'Ahmeti', "Kitap'ı", 'blokzincirleri', 'topu', 'sinan', 'iran', 'iranlı', 'içerde', 'nesi', 'değildirler'])('doğru yazılan "%s" için öneri yapmaz', (word) => {
    expect(fix(word)).toBeNull()
  })
})

it('kurduğu her kelimeyi geri çözer (rastgele 2000 kelime)', () => {
  let seed = 11
  const next = (n: number) => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return Math.floor((seed / 2 ** 32) * n)
  }
  const roots = ['kitap', 'saat', 'burun', 'hak', 'renk', 'su', 'kapı', 'göz', 'git', 'gel', 'anla', 'oku', 'ye', 'de', 'ayır', 'yap', 'o', 'ben', 'dün']
    .flatMap((text) => lexicon.find(text)).filter((r) => r.state !== 'Bitti')
  for (let i = 0; i < 2000; i++) {
    let train = start(roots[next(roots.length)]!)
    const length = 1 + next(6)
    for (let k = 0; k < length || endCost(train.state) === Infinity; k++) {
      const choices = (FROM.get(train.state) ?? []).flatMap((s) => attach(train, s) ?? [])
      if (choices.length === 0) break
      train = choices[next(choices.length)]!
    }
    const word = textOf(train)
    expect(all(word), word).toContain(parts(train))
  }
}, 60_000)
