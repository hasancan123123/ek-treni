"""Zemberek kök sözlüğünü uygulamanın kullandığı küçük biçime çevirir.

    python scripts/sozluk.py lexicon.csv > public/sozluk.txt

Kaynak: zemberek-python paketindeki resources/lexicon.csv (Apache 2.0).
Satır biçimi: kök TAB tür TAB bayraklar. Türler ve bayraklar src/lib/lexicon.ts içinde açıklanır.
"""
import sys

FLAGS = {
    "Voicing": "y", "LastVowelDrop": "d", "Doubling": "i", "InverseHarmony": "k",
    "Aorist_I": "I", "Aorist_A": "A", "Passive_In": "n", "Causative_t": "t", "CompoundP3sg": "3",
}
TYPES = {"Noun": "n", "Adj": "n", "Verb": "f", "Num": "n", "Pron": "n", "Ques": "q"}
# Çekimi kurala uymayan zamirler lexicon.ts içinde elle tanımlıdır.
BY_HAND = {"ben", "sen", "biz", "siz", "o", "bu", "şu", "su", "ne", "değil"}


def lower(text):
    return text.replace("I", "ı").replace("İ", "i").lower()


seen = set()
for line in open(sys.argv[1], encoding="utf-8"):
    _, lemma, _, pos, sub, _, _, _, attributes = line.rstrip("\n").split("\t")
    attributes = attributes.split()
    if pos == "Punc" or sub == "Abbrv" or "Dummy" in attributes:
        continue
    root = lower(lemma)
    if pos == "Verb":
        root = root[:-3]
    if not root.isalpha() or root in BY_HAND and pos != "Verb":
        continue
    kind = "o" if sub == "Prop" else TYPES.get(pos, "s")
    if "NoSuffix" in attributes:
        kind = "s"
    if kind == "o" and len(root) < 3:
        continue
    flags = "".join(FLAGS[a] for a in attributes if a in FLAGS)
    if sub == "Time":
        flags += "z"
    if pos == "Pron" and sub == "Quant" and root[-1] in "ıiuü":
        flags += "3"
    seen.add((root, kind, "".join(sorted(set(flags)))))

for row in sorted(seen):
    print("\t".join(row))
