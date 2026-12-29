import { countVowels, isVowel } from './phonology'
import type { Root } from './lexicon'

/**
 * Hangi ekin hangisinden sonra gelebileceği. Her durum bir istasyon, her ek bir hat gibidir.
 * Aynı tablo iki yönde kullanılır: kelimeyi çözerken ve ek ekleyerek kelime kurarken.
 */
export type State =
  | 'İsim' | 'ZamanAdı' | 'Çoğul' | 'İyelik' | 'İyelik3' | 'Hâl' | 'Bulunma' | 'Ki' | 'Mastar'
  | 'BenSen' | 'BanaSana' | 'BizSiz' | 'Gösterme' | 'Soru'
  | 'Fiil' | 'Fiil2' | 'Olumsuz' | 'Zaman' | 'Geçmiş' | 'Koşul' | 'Kişi' | 'Bitti'

export type Group = 'yapım' | 'isim' | 'fiil' | 'kişi'

export interface Suffix {
  id: string
  template: string
  name: string
  meaning: string
  group: Group
  from: readonly State[]
  to: State
  /** Birden çok çözüm varsa toplamı küçük olan öne geçer. */
  cost: number
  /** "Kendin kur" bölümünde düğme olarak gösterilir. */
  common?: boolean
  /** Ekin biçimi köke göre değişiyorsa (gelir, yapar) hangisinin geçerli olduğu. */
  when?: (stem: string, root: Root, isRoot: boolean) => boolean
}

const NOUN = ['İsim', 'ZamanAdı'] as const
const VERB = ['Fiil', 'Fiil2'] as const
const ANY_VERB = ['Fiil', 'Fiil2', 'Olumsuz'] as const
const PLAIN = ['İsim', 'ZamanAdı', 'Çoğul', 'İyelik'] as const
const WITH_N = ['İyelik3', 'Ki', 'Gösterme'] as const
const NOMINAL = ['İsim', 'ZamanAdı', 'Çoğul', 'İyelik', 'İyelik3', 'Hâl', 'Bulunma', 'Ki', 'BenSen', 'BizSiz', 'Gösterme'] as const

const endsInVowel = (stem: string) => isVowel(stem.at(-1))
const takesT = (stem: string, root: Root, isRoot: boolean) =>
  isRoot && root.verb ? root.verb.causativeT : endsInVowel(stem) || (/[lr]$/.test(stem) && countVowels(stem) > 1)
const takesN = (stem: string, root: Root, isRoot: boolean) =>
  isRoot && root.verb ? root.verb.passiveN : endsInVowel(stem) || stem.endsWith('l')
const aoristIsA = (_: string, root: Root, isRoot: boolean) => isRoot && root.verb?.aorist === 'A'

type Row = [id: string, template: string, name: string, meaning: string, from: readonly State[], to: State, cost: number, extra?: Partial<Suffix>]
const common = { common: true }
const rows = (group: Group, list: Row[]): Suffix[] =>
  list.map(([id, template, name, meaning, from, to, cost, extra]) => ({ id, template, name, meaning, group, from, to, cost, ...extra }))

export const SUFFIXES: Suffix[] = [
  ...rows('yapım', [
    // İsimden isim. Eksi bedel, "kitaplık" gibi sözlükte de olan kelimelerin yine ayrılmasını sağlar.
    ['lı', 'lI', 'Sahiplik', 'Bir şeye sahip olanı ya da bir yerden olanı anlatır.', NOUN, 'İsim', -0.1, common],
    ['sız', 'sIz', 'Yokluk', 'Bir şeyden yoksun olmayı anlatır.', [...NOUN, 'BenSen', 'BizSiz'], 'İsim', -0.1, common],
    ['lık', 'lIK', 'Soyut ad, yer, araç', 'Kavram, yer ya da bir işe yarayan şey adı yapar.', [...NOUN, 'Çoğul'], 'İsim', -0.1, common],
    ['cı', 'CI', 'Meslek, uğraş', 'Bir işi yapanı ya da bir şeyden yana olanı anlatır.', NOUN, 'İsim', -0.1, common],
    ['sal', 'sAl', 'İlgi', 'Bir şeyle ilgili olanı anlatır.', NOUN, 'İsim', 0.3, common],
    ['cık', 'CIK', 'Küçültme', 'Küçültür ya da sevgi katar.', NOUN, 'İsim', 1.4],
    ['ca', 'CA', 'Dil, tarz', 'Dil adı yapar ya da nasıl olduğunu anlatır.', [...NOUN, 'Çoğul', 'BenSen', 'BizSiz'], 'Hâl', 0.9],
    ['laş', 'lAş', 'Dönüşme', 'İsimden fiil yapar: o hâle gelmek.', NOUN, 'Fiil', 0.2, common],
    ['lan', 'lAn', 'Edinme', 'İsimden fiil yapar: ona sahip olmak.', NOUN, 'Fiil', 0.4],
    ['la', 'lA', 'İsimden fiil', 'O şeyi yapmak ya da o şeyle iş görmek.', NOUN, 'Fiil', 0.9],
    // Çatı
    ['dır-', 'DIr', 'Ettirgen', 'İşi başkasına yaptırmayı anlatır.', ['Fiil'], 'Fiil', 0.5, { ...common, when: (s, r, i) => !takesT(s, r, i) }],
    ['t-', 't', 'Ettirgen', 'İşi başkasına yaptırmayı anlatır.', ['Fiil'], 'Fiil', 0.5, { ...common, when: takesT }],
    ['ıl-', 'Il', 'Edilgen', 'İşi yapan söylenmez, işten etkilenen öne çıkar.', ['Fiil'], 'Fiil', 0.5, { ...common, when: (s, r, i) => !takesN(s, r, i) }],
    ['n-', '(I)n', 'Edilgen, dönüşlü', 'İşten etkilenen öne çıkar ya da iş yapana döner.', ['Fiil'], 'Fiil', 0.5, { ...common, when: takesN }],
    ['ş-', '(I)ş', 'İşteş', 'İşin birlikte ya da karşılıklı yapıldığını anlatır.', ['Fiil'], 'Fiil', 0.8],
    // Fiilden isim ve sıfat
    ['mak', 'mAK', 'Mastar', 'Fiilin adıdır.', ANY_VERB, 'Mastar', 0.8, common],
    ['ma', 'mA', 'İsim-fiil', 'Fiili isme çevirir.', ANY_VERB, 'İsim', 0.9, common],
    ['ış', '(y)Iş', 'İsim-fiil', 'Fiilin yapılma biçimini anlatan isim yapar.', ANY_VERB, 'İsim', 1.1, common],
    ['ıcı', '(y)IcI', 'Yapan', 'İşi yapanı ya da o özelliği taşıyanı anlatır.', ANY_VERB, 'İsim', 0.8, common],
    ['an', '(y)An', 'Sıfat-fiil', 'İşi yapanı anlatır.', ANY_VERB, 'İsim', 0.9, common],
    ['dık', 'DIK', 'Sıfat-fiil', 'Geçmişte ya da şimdi yapılan işi anlatır.', ANY_VERB, 'İsim', 0.8, common],
    ['acak+', '(y)AcAK', 'Sıfat-fiil', 'İleride yapılacak işi anlatır.', ANY_VERB, 'İsim', 1, common],
    ['mış+', 'mIş', 'Sıfat-fiil', 'Yapılmış, bitmiş olanı anlatır.', ANY_VERB, 'İsim', 1.4],
    ['ıp', '(y)Ip', 'Zarf-fiil', 'Bir işi ötekine bağlar.', ANY_VERB, 'Bitti', 0.8, common],
    ['arak', '(y)ArAk', 'Zarf-fiil', 'İşin nasıl yapıldığını anlatır.', ANY_VERB, 'Bitti', 0.8],
    ['ınca', '(y)IncA', 'Zarf-fiil', 'İşin ne zaman yapıldığını anlatır.', ANY_VERB, 'Bitti', 0.8],
    ['madan', 'mAdAn', 'Zarf-fiil', 'Bir iş olmadan ötekinin olduğunu anlatır.', VERB, 'Bitti', 0.7],
    ['dıkça', 'DIkçA', 'Zarf-fiil', 'İşin her yinelendiğinde anlamı katar.', ANY_VERB, 'Bitti', 0.7],
    ['alı', '(y)AlI', 'Zarf-fiil', 'O zamandan beri anlamı katar.', ANY_VERB, 'Bitti', 1.2],
    ['maksızın', 'mAksIzIn', 'Zarf-fiil', 'Bir iş olmadan ötekinin olduğunu anlatır.', VERB, 'Bitti', 0.7],
    ['casına', 'CAsInA', 'Zarf-fiil', 'Sanki öyleymiş gibi anlamı katar.', ['Zaman', 'Kişi'], 'Bitti', 1],
  ]),
  ...rows('isim', [
    ['lar', 'lAr', 'Çoğul', 'Birden çok olduğunu anlatır.', [...NOUN, 'Ki'], 'Çoğul', 0.9, common],
    ['nlar', 'nlAr', 'Çoğul', 'Birden çok olduğunu anlatır.', ['Gösterme'], 'Çoğul', 0.5, common],
    ['lar=', 'lAr', 'Çoğul', 'Birden çok olduğunu anlatır.', ['BizSiz'], 'Çoğul', 1],
    ['ım', '(I)m', 'İyelik, benim', 'Kime ait olduğunu anlatır: benim.', [...NOUN, 'Çoğul'], 'İyelik', 1, common],
    ['ın', '(I)n', 'İyelik, senin', 'Kime ait olduğunu anlatır: senin.', [...NOUN, 'Çoğul'], 'İyelik', 1.3, common],
    ['ı', '(s)I', 'İyelik, onun', 'Kime ait olduğunu anlatır: onun.', [...NOUN, 'Çoğul'], 'İyelik3', 1, common],
    ['ımız', '(I)mIz', 'İyelik, bizim', 'Kime ait olduğunu anlatır: bizim.', [...NOUN, 'Çoğul'], 'İyelik', 1, common],
    ['ınız', '(I)nIz', 'İyelik, sizin', 'Kime ait olduğunu anlatır: sizin.', [...NOUN, 'Çoğul'], 'İyelik', 1, common],
    ['ları', 'lArI', 'İyelik, onların', 'Kime ait olduğunu anlatır: onların.', NOUN, 'İyelik3', 1.95, common],
    ['yı', '(y)I', 'Belirtme hâli', 'İşin neyi ya da kimi etkilediğini gösterir.', PLAIN, 'Hâl', 1.05, common],
    ['ya', '(y)A', 'Yönelme hâli', 'Nereye, kime sorusunu yanıtlar.', PLAIN, 'Hâl', 1, common],
    ['da', 'DA', 'Bulunma hâli', 'Nerede, kimde sorusunu yanıtlar.', [...PLAIN, 'Mastar', 'BenSen', 'BizSiz'], 'Bulunma', 1, common],
    ['dan', 'DAn', 'Ayrılma hâli', 'Nereden, kimden sorusunu yanıtlar.', [...PLAIN, 'Mastar', 'BenSen', 'BizSiz'], 'Hâl', 1, common],
    ['nın', '(n)In', 'Tamlayan', 'Kimin, neyin sorusunu yanıtlar.', PLAIN, 'Bulunma', 1, common],
    ['yla', '(y)lA', 'Araç, birliktelik', 'Neyle, kiminle sorusunu yanıtlar.', [...PLAIN, 'Mastar', 'İyelik3', 'BenSen', 'BizSiz'], 'Hâl', 1, common],
    // Üçüncü kişi iyeliğinden, -ki ekinden ve gösterme zamirlerinden sonra araya n girer.
    ['nı', 'nI', 'Belirtme hâli', 'İşin neyi ya da kimi etkilediğini gösterir.', WITH_N, 'Hâl', 1, common],
    ['na', 'nA', 'Yönelme hâli', 'Nereye, kime sorusunu yanıtlar.', WITH_N, 'Hâl', 1, common],
    ['nda', 'nDA', 'Bulunma hâli', 'Nerede, kimde sorusunu yanıtlar.', WITH_N, 'Bulunma', 1, common],
    ['ndan', 'nDAn', 'Ayrılma hâli', 'Nereden, kimden sorusunu yanıtlar.', WITH_N, 'Hâl', 1, common],
    ['nın=', 'nIn', 'Tamlayan', 'Kimin, neyin sorusunu yanıtlar.', WITH_N, 'Bulunma', 1, common],
    ['ca=', 'ncA', 'Görelik', 'Ona göre ya da onun tarafından anlamı katar.', ['İyelik3', 'Gösterme'], 'Hâl', 1.1],
    ['nunla', 'nunla', 'Araç, birliktelik', 'Neyle, kiminle sorusunu yanıtlar.', ['Gösterme'], 'Hâl', 1],
    ['i=', '(y)I', 'Belirtme hâli', 'İşin kimi etkilediğini gösterir.', ['BenSen', 'BizSiz'], 'Hâl', 0.9, common],
    ['a=', 'A', 'Yönelme hâli', 'Kime sorusunu yanıtlar.', ['BanaSana', 'BizSiz'], 'Hâl', 0.9, common],
    ['im=', 'Im', 'Tamlayan', 'Kimin sorusunu yanıtlar.', ['BenSen', 'BizSiz'], 'Bulunma', 0.9, { ...common, when: (s) => s !== 'sen' && s !== 'siz' }],
    ['in=', 'In', 'Tamlayan', 'Kimin sorusunu yanıtlar.', ['BenSen', 'BizSiz'], 'Bulunma', 0.9, { ...common, when: (s) => s === 'sen' || s === 'siz' }],
    ['imle', 'ImlA', 'Birliktelik', 'Kiminle sorusunu yanıtlar.', ['BenSen', 'BizSiz'], 'Hâl', 0.9, { when: (s) => s !== 'sen' && s !== 'siz' }],
    ['inle', 'InlA', 'Birliktelik', 'Kiminle sorusunu yanıtlar.', ['BenSen', 'BizSiz'], 'Hâl', 0.9, { when: (s) => s === 'sen' || s === 'siz' }],
    ['ki', 'ki', 'Aitlik', 'Orada olanı ya da ona ait olanı anlatır.', ['Bulunma', 'ZamanAdı'], 'Ki', 0.9, { ...common, when: (s) => !/(^|bu)gün$|^dün$/.test(s) }],
    ['kü', 'kü', 'Aitlik', 'O zamana ait olanı anlatır. -ki yalnızca "gün" ve "dün"den sonra uyuma girer.', NOUN, 'Ki', 0.9, { ...common, when: (s) => /(^|bu)gün$|^dün$/.test(s) }],
  ]),
  ...rows('fiil', [
    ['ma-', 'mA', 'Olumsuzluk', 'İşin yapılmadığını anlatır.', VERB, 'Olumsuz', 0.8, common],
    ['ama-', '(y)AmA', 'Yapamama', 'İşe güç ya da izin olmadığını anlatır.', VERB, 'Olumsuz', 0.7, common],
    ['abil-', '(y)Abil', 'Yeterlik', 'Yapabilmeyi ya da olasılığı anlatır.', ANY_VERB, 'Fiil2', 0.6, common],
    ['ıver-', '(y)Iver', 'Tezlik', 'İşin çabuk ya da kolay yapıldığını anlatır.', ANY_VERB, 'Fiil2', 0.9, common],
    ['yor', '(I)yor', 'Şimdiki zaman', 'İşin şu anda sürdüğünü anlatır.', ANY_VERB, 'Zaman', 0.8, common],
    ['dı', 'DI', 'Görülen geçmiş zaman', 'İşin geçmişte olduğunu, konuşanın bildiğini anlatır.', ANY_VERB, 'Geçmiş', 0.8, common],
    ['mış', 'mIş', 'Duyulan geçmiş zaman', 'İşin geçmişte olduğunu, sonradan öğrenildiğini anlatır.', ANY_VERB, 'Zaman', 0.8, common],
    ['acak', '(y)AcAK', 'Gelecek zaman', 'İşin ileride olacağını anlatır.', ANY_VERB, 'Zaman', 0.9, common],
    ['ar', 'Ar', 'Geniş zaman', 'İşin her zaman ya da genel olarak yapıldığını anlatır.', ['Fiil'], 'Zaman', 0.8, { ...common, when: aoristIsA }],
    ['ır', '(I)r', 'Geniş zaman', 'İşin her zaman ya da genel olarak yapıldığını anlatır.', VERB, 'Zaman', 0.8, { ...common, when: (s, r, i) => endsInVowel(s) || !aoristIsA(s, r, i) }],
    ['z', 'z', 'Geniş zaman', 'Olumsuz fiilde geniş zaman eki z olur.', ['Olumsuz'], 'Zaman', 0.7, common],
    ['malı', 'mAlI', 'Gereklilik', 'İşin yapılması gerektiğini anlatır.', ANY_VERB, 'Zaman', 0.8, common],
    ['sa', 'sA', 'Dilek-koşul', 'Bir koşulu ya da dileği anlatır.', ANY_VERB, 'Koşul', 0.8, common],
    ['makta', 'mAktA', 'Sürerlik', 'İşin sürmekte olduğunu anlatır.', ANY_VERB, 'Zaman', 1.9],
    // Ek-fiil: isimleri yüklem yapar, zamanları birleştirir.
    ['ydı', '(y)DI', 'Ek-fiil, geçmiş', 'İdi: yüklemi geçmişe taşır.', [...NOMINAL, 'Zaman', 'Koşul', 'Soru'], 'Geçmiş', 1.2, common],
    ['ymış', '(y)mIş', 'Ek-fiil, duyulan geçmiş', 'İmiş: sonradan öğrenildiğini anlatır.', [...NOMINAL, 'Zaman', 'Koşul', 'Soru'], 'Zaman', 1.2, common],
    ['ysa', '(y)sA', 'Ek-fiil, koşul', 'İse: koşul anlamı katar.', [...NOMINAL, 'Zaman', 'Geçmiş'], 'Koşul', 1.2, common],
    ['ken', '(y)ken', 'Ek-fiil, zarf', 'İken: o sırada anlamı katar.', [...NOMINAL, 'Zaman'], 'Bitti', 1],
    ['dırlar', 'DIrlAr', 'Bildirme, 3. çoğul kişi', 'Onlar için kesinlik ya da güçlü olasılık katar.', [...NOMINAL, 'Zaman'], 'Bitti', 1.3],
    ['dır', 'DIr', 'Bildirme', 'Kesinlik ya da güçlü olasılık katar.', [...NOMINAL, 'Mastar', 'Zaman', 'Kişi', 'Soru'], 'Bitti', 1.1, common],
  ]),
  ...rows('kişi', [
    ['yım', '(y)Im', '1. tekil kişi', 'Ben.', [...NOMINAL, 'Zaman', 'Soru'], 'Kişi', 1.2, { ...common, when: (s) => !s.endsWith('z') || !/m[ae]z$/.test(s) }],
    ['sın', 'sIn', '2. tekil kişi', 'Sen.', [...NOMINAL, 'Zaman', 'Soru'], 'Kişi', 1, common],
    ['yız', '(y)Iz', '1. çoğul kişi', 'Biz.', [...NOMINAL, 'Zaman', 'Soru'], 'Kişi', 1.1, { ...common, when: (s) => !/m[ae]z$/.test(s) }],
    ['sınız', 'sInIz', '2. çoğul kişi', 'Siz.', [...NOMINAL, 'Zaman', 'Soru'], 'Kişi', 1, common],
    ['lar*', 'lAr', '3. çoğul kişi', 'Onlar.', ['Zaman', 'Geçmiş', 'Koşul', 'Hâl', 'Bulunma'], 'Kişi', 0.8, common],
    ['ydılar', '(y)DI', 'Ek-fiil, geçmiş', 'İdi: yüklemi geçmişe taşır.', ['Kişi'], 'Bitti', 1.2, { when: (s) => /l[ae]r$/.test(s) }],
    ['ysalar', '(y)sA', 'Ek-fiil, koşul', 'İse: koşul anlamı katar.', ['Kişi'], 'Bitti', 1.2, { when: (s) => /l[ae]r$/.test(s) }],
    ['m', 'm', '1. tekil kişi', 'Ben.', ['Geçmiş', 'Koşul'], 'Bitti', 0.7, common],
    ['n', 'n', '2. tekil kişi', 'Sen.', ['Geçmiş', 'Koşul'], 'Bitti', 0.8, common],
    ['k', 'k', '1. çoğul kişi', 'Biz.', ['Geçmiş', 'Koşul'], 'Bitti', 0.7, common],
    ['nız', 'nIz', '2. çoğul kişi', 'Siz.', ['Geçmiş', 'Koşul'], 'Bitti', 0.7, common],
    ['mam', 'm', 'Geniş zaman, 1. tekil kişi', 'Olumsuz geniş zamanda ben: gelmem.', ['Olumsuz'], 'Bitti', 1.3],
    ['mayız', '(y)Iz', 'Geniş zaman, 1. çoğul kişi', 'Olumsuz geniş zamanda biz: gelmeyiz.', ['Olumsuz'], 'Bitti', 1],
    ['ayım', '(y)AyIm', 'İstek, 1. tekil kişi', 'Ben yapayım.', ANY_VERB, 'Bitti', 0.9],
    ['alım', '(y)AlIm', 'İstek, 1. çoğul kişi', 'Biz yapalım.', ANY_VERB, 'Bitti', 0.9],
    ['a', '(y)A', 'İstek', 'Dilek anlatır.', ANY_VERB, 'Zaman', 2],
    ['sana', 'sAnA', 'Emir, 2. tekil kişi', 'Israr ya da rica katar: baksana.', ANY_VERB, 'Bitti', 0.9],
    ['sanıza', 'sAnIzA', 'Emir, 2. çoğul kişi', 'Israr ya da rica katar: baksanıza.', ANY_VERB, 'Bitti', 0.9],
    ['sın!', 'sIn', 'Emir, 3. tekil kişi', 'O yapsın.', ANY_VERB, 'Bitti', 1],
    ['sınlar', 'sInlAr', 'Emir, 3. çoğul kişi', 'Onlar yapsın.', ANY_VERB, 'Bitti', 1],
    ['ın!', '(y)In', 'Emir, 2. çoğul kişi', 'Siz yapın.', ANY_VERB, 'Bitti', 1.4],
    ['ınız!', '(y)InIz', 'Emir, 2. çoğul kişi', 'Siz yapınız.', ANY_VERB, 'Bitti', 1.2],
  ]),
]

export const FROM = new Map<State, Suffix[]>()
for (const suffix of SUFFIXES) {
  for (const state of suffix.from) FROM.set(state, [...(FROM.get(state) ?? []), suffix])
}

/** Kelime bu durumda bitebilir mi, bitiyorsa ek bedeli ne? Yalın fiil emirdir: "gel". */
export const endCost = (state: State): number =>
  state === 'BanaSana' ? Infinity : state === 'Fiil' || state === 'Fiil2' || state === 'Olumsuz' ? 0.7 : 0
