# Q4 · Kapanış — Mobile Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline, owner's choice in Q1–Q3). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Q turunu kapatmak. Q0 tablosundaki her satır Q1–Q3'te kapandı. İstemde Q4 diye bir durak yok. Bu yüzden Q4 üç açık işi toplar:
1. Cihazda gösterilemeyenleri doğrulamak. Bunlar Q1–Q3'ten kalan dört davranış.
2. Q0'da ayrıntılı bakılmayan iki ekranı web ile yan yana koymak: Plan ve Masa.
3. Q'nun üç commit'ini bütün olarak bir kez gözden geçirmek: 75c035e1, 364930a0, 9a4ac85a.

**Architecture:** Yeni özellik yok. Kod yalnız iki yerde değişir:
- Task 2'de bulunan küçük P3 farkları
- Task 3'te gözden geçirmenin Critical ve Important bulguları

Her düzeltme kendi testiyle gelir. Testi önce kırmızı, sonra yeşil görmek gerekir. Sonunda bütün test paketi yeşil olmalı.

**Tech Stack:** Expo SDK 58 · expo-router · TanStack Query · `node:test` · adb (emulator-5554).

**Spec:**
- `.superpowers/parity/2026-11-29-mobile-parity/prompts.md` (Agent Q, Q0–Q3 ve KAPI)
- `ledger.md` içinden: "Q0 tablosu", "Q0 sahip kararları", Q1–Q3 bölümlerinin "Görülemeyen / tetiklenmedi" satırları

## Kapsam dışı (Q0 kuralıyla, "webde ekran yok")

- **Bildirim canlı akışı** (`POST notifications/stream-token`): Web'de `getNotificationStreamToken` tanımlı ama onu çağıran hiçbir bileşen yok. Mobil yenilemeyle çalışmaya devam eder. Mock-exam fotoğraf erişimi de aynı gerekçeyle çıkarılmıştı.
- **Bilgi ve Seans geçmişi:** Web'de uygulama içinde karşılıkları yok.
- **Koçun plan görünümü** (`components/mentorship/coach/**`): P'nin alanı.
- **Reklam kartı:** Bu turun dışında.

## Sahip kararları (onaydan önce)

**D1 · Q4 neyi kapsasın?**

| Seçenek | Ne olur | Maliyet |
|---|---|---|
| **A (öneri)** | Üç iş birden: doğrulama (Task 1), Plan ve Masa karşılaştırması ile küçük farkların kapatılması (Task 2), bütün dal incelemesi ve tek düzeltme turu (Task 3). | ~yarım gün |
| B | Yalnız Task 1 ve Task 3. Plan ile Masa'ya bakılmaz. Önceki turlarda pariteye getirilmiş sayılırlar. | ~2 saat |
| C | Yalnız Task 3. Görülemeyenler deftere "doğrulanmadı" diye geçer. | ~1 saat |

Task 2'de büyük bir fark çıkarsa (yeni ekran, yeni akış, API) Q4'te kodlanmaz. Tabloya yazılır ve ayrı durak olarak sahibe sorulur. Q4'te yalnız boşluk, metin, sıra ve ikon gibi farklar kapanır.

**D2 · Doğrulama hangi hesapla yapılsın?** Görülemeyen davranışlar için Premium bir hesap ve tekrarı gelmiş yanlış kayıtları gerekiyor. test1 ikisini de sağlıyor: Q2'de Premium yapıldı, Q1'de 2 tekrar kartı eklendi. Emülatörde ise şu an P'nin oturumu açık (P1 Auth QA). İstem, giriş bilgisi girmemi yasaklıyor.

| Seçenek | Ne olur |
|---|---|
| **A (öneri)** | Emülatörde test1 ile girişi sen yaparsın. Ben yalnız test1'e yazarım ve her yazımı deftere işlerim. İş bitince P'nin hesabına geçişi yine sen yaparsın. |
| B | P1 Auth QA hesabında kalırım. Hesabı SQL ile geçici olarak Premium yapar, 1 tekrar kartı eklerim, sonunda ikisini geri alırım. Hızlıdır ama P'nin topluluk testlerinin durumunu değiştirme riski taşır. |

**D3 · Bütün dal incelemesini kim yapsın?**

| Seçenek | Ne olur |
|---|---|
| **A (öneri)** | Taze bir gözden geçirici alt ajan, en yetenekli modelle. `superpowers:requesting-code-review` ve `docs/standards/code-review.md` ile çalışır. Kapsam yalnız Q'nun üç commit'idir. |
| B | Kendim gözden geçiririm. Daha ucuzdur ama aynı yazarın kör noktalarını taşır. Deftere "self-review" diye yazılır. |

## Global Constraints

- Dal `feature/APP-142-mobile-parity`, ana checkout. Worktree ve push yok.
- Yalnız Q dosyalarına dokunulur:
  - Panel ve Plan: `app/(app)/(tabs)/{dashboard,plan,analysis,coach}.tsx` ve `components/plan/**`. Koç görünümü hariç.
  - Seans ve Masa: `study-session.tsx`, `study-room.tsx`, `components/session/**`
  - Defterler, hedef ve Puhu: `components/{notebooks,vision-board,coach}/**`
  - İlgili `lib/*-view.ts` dosyaları
- P'nin dosyalarına dokunulmaz.
- Paylaşılan dosyaya (`i18n/tr.ts`, `en.ts`, `lib/http.ts`, `components/ui/**`) dokunmak gerekirse önce "KİLİT Q" satırı yazılır. Değişiklik yalnız ekleme olur.
- Yeni bağımlılık eklenmez.
- Dev DB'de yalnız QA hesaplarına yazılır ve her yazım deftere işlenir. QA'nın oluşturduğu defter ve görev gibi kayıtlar sonunda silinir.
- Yapay zekâ: en fazla 1 çağrı yapılır, o da yalnız Task 1'deki topluluk plan görevi için ve test1'in mesaj bütçesi yenilenmişse. Bütçe yenilenmemişse o davranış birim testiyle kalır ve deftere yazılır.
- Emülatör: önce "EMÜ Q: hh:mm–hh:mm" satırı yazılır. Sonunda density, font ve animasyonlar eski hâline döner.
- KAPI: `apps/mobile` içinde `pnpm typecheck`, `pnpm lint`, `pnpm test`. Ekran değiştiyse açık ve koyu temada, 360 dp ve 1.3 yazı ölçeğinde Android görüntüsü alınır. 44 dp dokunma alanı ve `accessibilityLabel` aranır.

## Review Focus

1. **Masa ve Plan, 360 dp ve 1.3 yazı ölçeği:** Q0 bu iki ekrana 411 dp ve 1.0'da baktı. Dar ekranda ve büyük yazıda satır taşması veya kesilme olmamalı.
2. **Kapalı kapakla gelen derin bağlantılar:** `review=focus` ve `entryId` ile açılış kapağı atlamalı. Q3 bunu birim testiyle kapsıyor, cihazda bir kez soğuk açılışla denenir.
3. **Dropping zamanlayıcısı:** Yeni defter düşerken ekrandan çıkılırsa zamanlayıcı temizlenmeli, uyarı çıkmamalı.
4. **Puhu akışlı yanıtı yarıda kesilince:** Sohbetten çıkılır ya da ağ kesilirse yarım mesaj kalmamalı, yeniden üret düğmesi doğru durumda olmalı (Q2).
5. **Topluluk kaynaklı plan görevi:** Plana eklenen görev Plan sekmesinde doğru günde görünmeli ve iki kez eklenmemeli.

---

### Task 1: Cihazda görülemeyenleri doğrula

**Files:** Kod değişmez. Bir bulgu çıkarsa düzeltmesi Task 3'teki tek düzeltme turuna girer.

- [ ] D2'ye göre hesap hazır olur. Defter satırı: "EMÜ Q başladı …".
- [ ] **Düşme animasyonu:** Premium hesapta ikinci özel defter oluşturulur. Defter masaya düşer, Puhu el sallar. Görüntü: `Q4-drop-*.png`. Defter sonunda uygulamadan silinir, deftere yazılır.
- [ ] **"Tekrar zamanı" çipi:** Masada Yanlış Defterim'de "Bugün N tekrar" notu ve renkli sekmeler görünür, kapakta da çip görünür. Tekrar kartı artık tekrar zamanında değilse, `next_review_at` SQL ile bugüne çekilir ve deftere yazılır.
- [ ] **Kompakt Puhu karşılaması:** Topluluktan bir soruya "Puhu'ya sor" ile gelinir. Karşılama küçük görsel ve kaynak kartıyla görünür, kırpılma olmaz. Mesaj gönderilmez.
- [ ] **Topluluk plan görevi:** Yalnız bütçe yenilenmişse 1 mesaj gönderilir ve "Plana ekle" denenir. Plan sekmesinde görev görünür, ikinci denemede tekrar eklenmez. Görev sonunda silinir.
- [ ] **Derin bağlantı soğuk açılışı:** `notebook?review=focus` ile kapak atlanır.

Expected: Dört davranış görüntüyle kanıtlanır ya da gerekçesiyle "doğrulanmadı" diye deftere yazılır.

### Task 2: Plan ve Masa yan yana (D1-A ise)

**Files:** Yalnız bulunan farkın dosyası değişir: `components/plan/**`, `study-room.tsx`, `components/session/room-sheets.tsx`, `lib/room-view.ts` ya da ilgili i18n ad alanı.

- [ ] Web 390 px (Chrome) ve Android 411 dp'de iki ekran çekilir:
  - Plan: Liste, Timeline, Ajanda, Ay ve Gün
  - Masa: oda detayı ve üye sheet'i
  - Görüntüler `Q4-<ekran>-{web,android}.png` olarak kaydedilir.
  - test1'in masası yoksa test1 adına bir QA masası kurulur, deftere yazılır ve sonunda silinir.
- [ ] Defterde "Q4 tablosu" açılır: ekran · fark · boy (küçük/büyük) · karar.
- [ ] Küçük farklar kapanır. Mantık değişiyorsa ilgili `lib/*-view.spec.ts` içine önce kırmızı bir test yazılır. Yalnız görünüm değişiyorsa kanıt görüntüdür.
- [ ] Büyük farklar kodlanmaz, sahibe ayrı durak olarak sunulur.

Expected: Tablo yazılmıştır, küçük farklar kapanmıştır, KAPI yeşildir.

### Task 3: Bütün dal incelemesi ve tek düzeltme turu

**Files:** Yalnız bulguların dosyaları değişir.

- [ ] Kapsam `75c035e1~1..HEAD` aralığındaki Q yollarıdır. P'nin commit'i 63d0fd5f ve P'nin dosyaları hariç tutulur. Paket `superpowers:subagent-driven-development/scripts/review-package` ile hazırlanır.
- [ ] D3'e göre gözden geçirici çalışır. Ona plan yolları (Q1–Q4), yukarıdaki Review Focus ve defterdeki `Ruling:` satırları verilir.
- [ ] Bulgular etkisine göre yeniden derecelendirilir:
  - Critical ve Important olanlar tek düzeltme turuna girer. Her biri kırmızıdan yeşile giden bir testle gelir, sonunda paket yeşil olmalı.
  - Minor olanlar deftere "minor (deferred)" diye yazılır.
- [ ] Düzeltilmeyen her bulgu için deftere `Final: Ruling:` satırı yazılır.

Expected: Bulgular sınıflanmıştır, düzeltmeler test ve KAPI ile yeşildir.

### Task 4: Android son tur, defter ve commit onayı

- [ ] Task 2 ve 3'te değişen ekranlar açık ve koyu temada, 360 dp ve 1.3 yazı ölçeğinde çekilir.
- [ ] Emülatör eski hâline döner. Defter satırı: "EMÜ Q bırakıldı …".
- [ ] Defterde "## Q · Q4 Kapanış" bölümü yazılır: değişen dosyalar, kanıt yolları, KAPI sonucu, Dev DB yazımları ve geri alımları, Rulings, deferred minors.
- [ ] Sahibe kısa özet verilir ve commit onayı istenir.
- [ ] Onay gelirse commit edilir: `git add -- <yeni dosyalar>` ve ardından `git commit -F <msg> -- <Q4 yolları>`. Mesaj Co-Authored-By satırıyla biter. Push yok.
