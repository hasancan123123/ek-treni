# Ek Treni

Türkçe bir kelime yaz, eklerine ayrılıp trene dönüşsün. Kök lokomotif, her ek bir vagon.

[Canlı demo](https://hasancan123123.github.io/ek-treni/)

![Çekoslovakyalılaştıramadıklarımızdan mısınız, vagonlarına ayrılmış hâlde](docs/ekran.png)

*In English: a morphological analyzer for Turkish, written from scratch in TypeScript. It splits a word into its root and suffixes, explains every sound change, and lists all readings of ambiguous words.*

## Neler yapıyor

- Kelimeyi kökten başlayarak durak durak kuruyor ve her adımda hangi ses kuralının çalıştığını açıklıyor.
- Eş yazılan kelimelerin bütün okumalarını buluyor. "Yüzün" hem "senin yüzün" hem de "siz yüzün" emri olabilir.
- Kurala uymayan yazımı yakalayıp doğrusunu nedeniyle söylüyor: "dolapı" değil "dolabı".
- "Kendin kur" bölümünde yalnızca dil bilgisine uyan ekleri sunuyor, sesleri kendisi ayarlıyor.
- Sözlükte olmayan kökleri tahmin ediyor ve tahmin olduğunu söylüyor.

## Nasıl çalışıyor

Motor üç parçadan oluşuyor:

- **Ses kuralları** ([`phonology.ts`](src/lib/phonology.ts)): ekler `lAr`, `(y)I`, `DAn` gibi kalıplar. Ünlü uyumu, benzeşme, yumuşama, ünlü düşmesi, daralma ve kaynaştırma kuralları kalıba son biçimini veriyor.
- **Ek sırası** ([`suffixes.ts`](src/lib/suffixes.ts)): hangi ekin hangisinden sonra gelebileceğini anlatan bir durum makinesi.
- **Çözümleme** ([`morphology.ts`](src/lib/morphology.ts)): kelimeyi sondan kırpmak yerine baştan kuruyor. Olası her kökten yola çıkıp sıradaki eki üretiyor, ortaya çıkan parça kelimeyle uyuşmazsa o yolu bırakıyor.

Baştan kurmanın kazancı şu: kurallar yalnızca üretmek için yazıldı, çözmek için tersleri gerekmedi. "Kelime ayır" ve "Kendin kur" bölümleri de aynı motoru kullanıyor.

## Ne kadar doğru

- En sık kullanılan yaklaşık 30.000 Türkçe kelimenin ([wordfreq](https://github.com/rspeer/wordfreq) listesi) %97'sini sözlükteki bir köke bağlıyor. Kalanların çoğu kısaltma, yabancı kelime ve yazım hatası.
- En sık 6.000 kelimeden, hem bu motorun hem Zemberek'in çözebildiği 5.883'ünde, ikisi %99 oranında ortak bir ayırma buluyor. Farkların çoğu gösterim farkı: `anlı+yor` ve `anl+ıyor`. İki motor aynı kök listesini kullandığı için bu tam bağımsız bir ölçüm değil.
- Testler rastgele 2.000 kelime kurup hepsini geri çözüyor.

## Sınırlar

Cümleye bakmıyor. Bir kelimenin birden çok okuması varsa hangisinin kastedildiğini bilemez, en olasısını öne koyar. Sıralama öğrenilmiş değil, elle verilmiş ağırlıklara dayanıyor.

## Çalıştırma

Node.js 22 ya da üstü gerekir.

```sh
npm install
npm run dev     # yerelde başlatır
npm test        # testleri çalıştırır
npm run build   # tür denetimi yapar ve derler
```

React, TypeScript, Vite ve Vitest ile yapıldı. `main` dalına giden her değişiklik test edilip GitHub Pages'te yayımlanır.

## Kaynak

`public/sozluk.txt`, [zemberek-python](https://github.com/Loodos/zemberek-python) içindeki kök sözlüğünden [`scripts/sozluk.py`](scripts/sozluk.py) ile dönüştürüldü. Sözlük Apache 2.0 lisanslıdır, lisans metni `public/sozluk-LICENSE.txt` dosyasındadır.
