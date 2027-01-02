# PuhuKoç sosyal kit · ChatGPT istemleri

Burada yalnız şu an üretilecek görsellerin istemleri durur; iş bitince silinir. İstemler İngilizce, çünkü modeller daha tutarlı
çalışıyor. Eski istemler (kit, Kling klipleri, tanıtım videosu, POV serisi) git'te:
`git show 513ded19f:marketing/social/PROMPTS.md`.

**Sıradaki iş:** "Puhu mezuna kaldı" 1. bölümün (MZ1, 8 Ocak Cuma 21.00) üç kostümü: öğretmen, tamirci, doktor. Videonun kurgusu
onaylı; içindeki kostümler şimdilik uygulamanın düz çizimleri. Kardeş isteğe bağlı: gelmezse kahverengi boyanmış Puhu kalır.

## Nasıl yapılır

1. ChatGPT'de yeni bir sohbet aç. `art-source.local/social/gen/mz-referans/` klasöründeki dört dosyayı birlikte ekle.
2. Birinci mesajı gönder. Görsel gelince aynı sohbette ikinciyi, sonra üçüncüyü gönder.
3. Görsel bozuksa aynı sohbete yaz:
   - Gözlük, kafa tüyleri, mavi kalp ya da ayaklar değiştiyse: `Same image, but keep the character exactly as in image 1.`
   - Bir parça kadrajdan taştıysa: `Same image, but smaller, with empty magenta on all four sides.`
   - Zemin düz pembe değilse: `Same image, but on a flat #FF00FF background, with no floor and no shadow.`
4. Görseli ekran görüntüsüyle değil, indirme düğmesiyle al. 1000 pikselden küçük görsel videoda bulanık durur.
5. `art-source.local/social/gen/` içine şu adlarla kaydet: `mz-ogretmen.png`, `mz-tamirci.png`, `mz-doktor.png`, varsa
   `mz-kardes.png`. Zemini ben temizler, videoyu yeniden üretirim.

## 1. mesaj · öğretmen (dört dosyayla birlikte)
```
I need costume images of one mascot for a short video. I attached four pictures.
Image 1 is the character, Puhu. Keep him exactly like this in every image: the same face, big round blue glasses, blue ear
tufts and wing tips, small blue heart on the chest, orange beak and feet, pink cheeks, round fluffy white body, the same
proportions.
Images 2, 3 and 4 are small old versions of three costumes. Use them only as a guide for the outfit.

Rules for every image in this chat:
- Soft 3D plush toy render, the same look as image 1. Even, soft studio light.
- Full body from the front, standing, both feet visible at the same height. He fills about 80% of the picture height. Nothing
  touches or leaves the edges.
- Square picture, as large as you can. The background is one flat colour, pure magenta #FF00FF: no floor, no shadow, no
  gradient, no glow.
- No text, letters, numbers or logos. No red cross and no red crescent. No other characters, no sparkles, no motion lines.
- High energy: a clear, exaggerated cartoon pose, caught mid-action. Never calm.

Image A, the teacher in the middle of a lesson. On the right side of the picture he holds up a green chalkboard with a wooden
frame, at the height of his face; the only thing on it is a big white chalk heart. His other wing, on the left side, points at
the board with a piece of white chalk. Eyes wide, beak open, very keen. The bottom right corner of the picture stays empty.
Make image A now.
```

## 2. mesaj · tamirci
```
Image B, the handyman. Same character, same rules. He wears a yellow safety helmet that sits straight on his head between the
two ear tufts, and a brown leather tool belt. On the left side of the picture he holds up a big silver spanner like a trophy;
the other wing is on his hip. A proud, cheeky grin: he has never done this before. The space above the helmet stays empty.
```

## 3. mesaj · doktor
```
Image C, the doctor. Same character, same rules. He wears an open white doctor's coat with a small blue heart badge, and a blue
stethoscope hangs round his neck. The wing on the right side of the picture is raised, as if he says "take a deep breath". The
other wing hangs down. A very serious, very concentrated look, one eyebrow up, beak a little open. The bottom left corner of the
picture stays empty.
```

## 4. mesaj · kardeş (isteğe bağlı)
```
Image D is a new character: Puhu's little brother. Same render style, light, picture size and magenta background. He is a small,
round, caramel-brown owl chick without glasses, with short cream ear tufts, an orange beak and orange feet, and no heart on the
chest. This one is not energetic: he sits with his legs stretched out towards the viewer, one wing under his chin, and looks off
to the right, completely bored.
```

---

**Kurgu (ben yaparım):** `key-studio.mjs` ile zemin silinir, dosya `mz-` ön eki olmadan `public/art/mz/` içine konur
(`mz-ogretmen.png` → `ogretmen.png`),
kutusu `src/skits.ts` içindeki `MZ1_COSTUMES`te ayarlanır, `npm test` boyu ve ayak hizasını denetler, video yeniden üretilir.
