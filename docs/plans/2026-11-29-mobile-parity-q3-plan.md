# Q3 · Tasarım 1:1 — Mobile Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline, owner's choice in Q1/Q2). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Defterler webdeki gibi bir sahne olsun.
- Defterlerim bir masa: Puhu, kitap nesneleri ve "Yeni defter" paketi.
- Bir defter kapalı kapağıyla açılır ve sayfaları çevrilir.

Ardından Q0 tablosundaki P3 farkları kapanır:
- Seans kart sırası
- Hedef panosu boş durumu
- Puhu hoş geldin görselinin kırpılması (Q2 minor)

**Architecture:**
- Web sahneyi CSS 3D ile çiziyor (`components/notebook-desk/*`, `notebooks/_components/desk-*`). Mobilde aynı nesneler RN `View` + `react-native-svg` (spiral, doku, degrade) + `react-native-reanimated` (kaldırma, düşme, sayfa çevirme) ile kurulur.
- Seçimler saf yardımcılarda durur ve `node --test` ile sınanır: hangi baloncuk, kitabın yüzünde ne yazar, hangi sayfaya dönülür.
- Puhu kareleri mobildeki mevcut desenle (`require("../../../../web/public/…")`) `apps/web/public/mascot/puhu/desk/*.png` dosyalarından okunur. Yeni varlık kopyalanmaz.

**Tech Stack:** Expo SDK 58 · expo-router · react-native-svg 15 · react-native-reanimated 4 · expo-image · TanStack Query · `node:test`.

**Spec:**
- `.superpowers/parity/2026-11-29-mobile-parity/prompts.md` (Agent Q · Q3)
- `ledger.md` → "Q0 tablosu" ve "Q0 sahip kararları" (Q3: önce defter sahneleri, sonra P3 farkları)
- Web referansı: `apps/web/src/app/[locale]/(app)/notebooks/_components/notebooks-shell.tsx`, `desk-*.tsx`, `components/notebook-desk/notebook-book.tsx`, `notebook/_components/notebook-closed-cover.tsx`, `use-notebook-turns.tsx`

## Sahip kararları (onaydan önce)

**D1 · Masa sahnesi ne kadar derin?**

| Seçenek | Öğrenci ne görür | Maliyet |
|---|---|---|
| **A (öneri)** | Duvar, pencere ve ahşap masa. Kitap yığınının üstünde Puhu (okuyor, göz kırpıyor, yeni defterde el sallıyor) ve konuşma baloncuğu. Defterler eğik duran kitap nesneleri olarak görünür: spiral, etiket, ders bandı, "Bugün N tekrar" yapışkan notu, renkli tekrar sekmeleri ve kurdele. "Yeni defter" kraft paketi masada durur. Dokununca kitap hafifçe kalkar. Yeni defter masaya düşer. | Orta |
| B | A'ya ek olarak kâğıt sesleri (kaldırma, düşme, sayfa) ve ses düğmesi. Web sesleri anlık sentezliyor, RN'de sentez yok. 6 kısa ses dosyası üretilip paketlenmeli. | +varlık |
| C | A'ya ek olarak açılış uçuşu: kitap masadan kalkar ve ekranı doldurarak açılır. | +~1 gün |

A'da masa lambasının ışık takibi ve reklam kartı yok. Reklam bu turun dışında.

**D2 · Sayfa çevirme nasıl görünsün?**

| Seçenek | Öğrenci ne görür |
|---|---|
| **A (öneri)** | Altta webdeki `‹ Kapak ›` pill'i. Sağa veya sola kaydırınca ya da oklara basınca sayfa hafif bir eğimle yana kayar. Hareket azaltılmışsa anında geçer. |
| B | Web telefonundaki gibi sayfa köşesinden kıvrılır (curl). SVG maske ve gölge gerekir, pahalı ve emülatörde takılma riski var. |

**D3 · Defter açılınca ilk ne görünür?**

| Seçenek | Öğrenci ne görür |
|---|---|
| **A (öneri, web gibi)** | Kapalı kapak. Kitaba ya da `›` okuna dokununca İçindekiler açılır. Özel defterlerde de aynısı olur, çünkü web iki türü aynı kabukta gösteriyor. |
| B | Doğrudan İçindekiler. Kapağa yalnız `‹` ile dönülür. |

Odak tekrarı ve derin bağlantıyla gelen sheet'ler (`review=focus`, `entryId`) kapağı atlar, bugünkü gibi doğrudan açılır.

## Global Constraints

- Dal `feature/APP-142-mobile-parity`, ana checkout. Worktree ve push yok.
- Yalnız Q dosyaları: `app/(app)/notebooks.tsx`, `notebook.tsx`, `components/notebooks/**`, `components/vision-board/**`, `app/(app)/vision-board/**`, `app/(app)/study-session.tsx`, `components/session/**`, `components/coach/**`, `lib/notebooks-view.ts`. P'nin dosyalarına dokunulmaz.
- Paylaşılan dosya beklenmiyor, KİLİT gerekmez. `components/ui/**` yalnız okunur. Yeni bir token gerekirse önce "KİLİT Q" yazılır.
- Yeni bağımlılık yok. Puhu kareleri web `public`'ten `require` ile okunur.
- Metin `i18n/notebooks-{tr,en}.ts` ve `vision-{tr,en}.ts` dosyalarına girer. Web metni olduğu gibi taşınır:
  - `notebooks.title`, `notebooks.subtitle`, `notebooks.create`
  - `notebooks.desk.bubble_*`, `notebooks.desk.open`
  - `notebooks.edit`, `notebooks.delete`
  - `visionBoard…no_goal_*`

  Ses: masa baloncukları Puhu'nun enerjik sesi, defter içi Companion. `tr.ts` ve `en.ts`'e dokunulmaz.
- Hareket `useReducedMotion()` ile sınırlanır. Hareket azaltılmışsa düşme, kalkma ve çevirme animasyonu yoktur.
- Kapı (her görev): `pnpm --filter @mentor/mobile typecheck`, `lint` ve `test` yeşil. Ekranlar Android'de açık ve koyu temada, 360 dp ve 1.3 yazı ölçeğinde çekilir. Dokunma alanı ≥ 44 dp, ikon düğmelerinde `accessibilityLabel` olur.
- Dev DB: yalnız test1/test2'ye yazılır, her yazım deftere girer. Bu durakta yapay zekâ çağrısı yok.
- Commit sahip onayından sonra `git commit -F <msg> -- <yollar>` ile yapılır. `git add -A` yok.

## Review Focus

1. **Kalabalık masa.** 360 dp ve 1.3 yazıda 8 veya daha çok defter olur ve "Daha fazla" çıkar. Izgara iki sütunda sarar, paket her zaman en sonda kalır, baloncuk kitapların üstüne binmez. Test: `deskBubble` + Android görüntüsü (Task 2).
2. **Uzun başlık ve uzun ders adı.** Etiket ve bant en çok 2 satırda kesilir, kitabın boyu değişmez. Test: `bookFace` başlığı kısaltmaz, sınırı `numberOfLines` koyar (Task 1).
3. **Boş defter (0 sayfa).** İçindekiler'de `›` kapalıdır, "Sayfa ekle" açık kalır. Sondaki sayfada `›` yoktur. Test: `turnTarget` (Task 3).
4. **Hareket azaltılmış.** Düşme ve çevirme anında biter, kitap yerinde kalır ve dokunuş hemen çalışır. Test: reduced-motion dalı `turnTarget`'tan bağımsızdır. Doğrulama Android "Animasyonları kaldır" ayarıyla yapılır (Task 2–3).
5. **Koyu tema.** Masa gece olur ve baloncuk "ışığın altına" metnini kullanır, çünkü webde `time=night`. Etiket mürekkebi okunur kalır. Test: `deskBubble({dark:true})` (Task 2).

---

### Task 1: Kitap nesnesi (`NotebookBook`)

**Files:**
- Create: `src/components/notebooks/notebook-book.tsx`
- Modify: `src/lib/notebooks-view.ts` (yardımcı)
- Test: `src/lib/notebooks-view.spec.ts`

**Interfaces:**
- Produces: `bookFace(item: NotebookSummaryDto, t): { title: string; meta: string; dueLabel: string | null; tape: string | null; tabs: number }`
  - `dueLabel` yalnız MISTAKE ve `dueCount > 0` olduğunda dolu.
  - `tape`: CUSTOM için `subjectName`, aksi halde null.
  - `tabs`: `min(dueCount, 5)`. Web `TAB_TOPS` beş yuvalı.
- Produces: `<NotebookBook item size="desk" | "held" lifted? />` (web `NotebookBook`'un RN karşılığı).
  - Kapak rengi ve dokusu mevcut `NotebookCover` paletinden gelir.
  - Sayfa bloğu kalınlığı ve SVG spiral web ile aynı.
  - Etiket başlığı serif değil, Nunito 900 (DESIGN.md §8). Web etiketi el yazısı fontuyla, mobil uygulama fontuyla çizer. Fark deftere not edilir.
  - Washi bandı, yapışkan not, sekmeler ve kurdele de çizilir.

- [ ] **Step 1: Failing tests** `describe("book face")`:
  - MISTAKE ve `dueCount: 3` → `dueLabel` "Bugün 3 tekrar", `tabs` 3.
  - MISTAKE ve `dueCount: 0` → `dueLabel` null.
  - CUSTOM ve `subjectName: "Tarih"` → `tape` "Tarih".
  - `dueCount: 9` → `tabs` 5.
  - `title: null` → `cover_title` metni.
- [ ] **Step 2:** `pnpm --filter @mentor/mobile test` → FAIL (`bookFace` yok).
- [ ] **Step 3:** Yardımcıyı ve bileşeni yaz. Yeni anahtarlar `notebooks-{tr,en}.ts` dosyalarına, web `notebooks.due` / `notebook.cover_title` metniyle.
- [ ] **Step 4:** test → PASS. typecheck ve lint temiz.

### Task 2: Defterlerim masa sahnesi

**Files:**
- Modify: `src/app/(app)/notebooks.tsx`
- Create: `src/components/notebooks/desk-scene.tsx` (duvar, pencere ve masa arka planı)
- Create: `src/components/notebooks/desk-puhu.tsx` (sprite'lar)
- Create: `src/components/notebooks/desk-package.tsx`
- Modify: `src/lib/notebooks-view.ts`
- Modify: `i18n/notebooks-{tr,en}.ts`
- Test: `notebooks-view.spec.ts`

**Interfaces:**
- Consumes: Task 1 `NotebookBook` ve `bookFace`.
- Produces: `deskBubble({ dropping, mistakeDue, customCount, dark }): { key: "bubble_new" | "bubble_due" | "bubble_idle" | "bubble_first"; count?: number; time?: "night" | "day" }`. Sıra web `notebooks-shell.tsx` ile aynı: düşen defter → tekrar → ilk defter → boşta.
- Produces: `deskBookPose(id: string, lifted: boolean): { rotateX: number; rotateZ: number }`. Web `deskBookPose`/`deskPose(id)` hesabının aynısı, aynı id'ye aynı poz.

- [ ] **Step 1: Failing tests:**
  - `deskBubble` her dal için bir test: dropping her şeyin önüne geçer; `mistakeDue 5` ve `dark` → `time` "night"; `customCount 0` → `bubble_first`.
  - `deskBookPose("a", false)` iki çağrıda aynı; `lifted` true iken `rotateZ` daha küçük mutlak değer.
- [ ] **Step 2:** test → FAIL.
- [ ] **Step 3: Ekran.**
  - Başlık "Defterlerim", altyazı ve "Özel defter: X / Y" sayacı. Sayacın kaynağı mevcut `limits`, Premium'da sayaç yok.
  - Pencere ve kitap yığınının üstünde Puhu. Kareler `read`/`blink` döngüsü, düşüşte `wave`.
  - Baloncuk `role` olarak `accessibilityLiveRegion="polite"` taşır.
  - Defterler iki sütunlu ızgarada `NotebookBook`. Kitaba dokununca 120 ms kalkar, sonra `/(app)/notebook` açılır.
  - Kitabın köşesinde 44 dp kalem ve çöp ikonları var, web `edit`/`delete` aria metinleriyle. Kalem `NotebookCoverForm`'u açar. Çöp, onaylı silme diyaloğunu açar (`ConfirmDialog`, web `delete_title`/`delete_message`).
  - Izgaranın sonunda kraft paket ("Yeni defter"). Sınır dolduysa `NotebookCapacity` açılır. Mantık bugünküyle aynı.
  - Yeni oluşturulan defter yukarıdan düşer, 1400 ms sürer (web `DROP_MS`).
  - Yükleniyor: masada üç iskelet kitap. Hata: masada not kartı ve "Yeniden dene".
- [ ] **Step 4:** test → PASS. Kapı yeşil.

### Task 3: Kapalı kapak ve sayfa çevirme

**Files:**
- Modify: `src/app/(app)/notebook.tsx`
- Create: `src/components/notebooks/notebook-pager.tsx` (`‹ Kapak ›` pill'i ve kaydırma)
- Modify: `src/lib/notebooks-view.ts`
- Test: `notebooks-view.spec.ts`

**Interfaces:**
- Produces: `type Place = "cover" | "contents" | number`
- Produces: `turnTarget(place: Place, dir: 1 | -1, pageCount: number): Place | null`. Sıra: cover ↔ contents ↔ 0 … `pageCount-1`. Uçlarda null döner.
- Produces: `placeLabel(place, t)`: "Kapak", "İçindekiler", "Sayfa N".

- [ ] **Step 1: Failing tests:**
  - `turnTarget("cover", 1, 0)` → "contents".
  - `turnTarget("contents", 1, 0)` → null.
  - `turnTarget("contents", 1, 3)` → 0.
  - `turnTarget(2, 1, 3)` → null.
  - `turnTarget(0, -1, 3)` → "contents".
  - `turnTarget("cover", -1, 3)` → null.
- [ ] **Step 2:** test → FAIL.
- [ ] **Step 3: Ekran.**
  - İlk yer `"cover"`: büyük `NotebookBook` ("held" pozu, masanın bulanık arka planı). D3-B seçilirse ilk yer `"contents"` olur.
  - Kitaba dokunmak ya da `›` İçindekiler'i açar. İçindekiler bugünkü listedir, kâğıt sayfa görünümünde.
  - Sayfa yeri bugünkü `NotebookPageEditor`'ı gösterir.
  - Geçiş: reanimated ile `translateX` ve hafif `rotateY` (D2-A). Yatay kaydırma için gesture-handler `Pan`. Uygulama kökünde `GestureHandlerRootView` zaten var.
  - Tekrar çipi web pill'ine döner: geçmiş ikonu ve bilgi tonu, kapakta sol üstte (Q1'den kalan karar).
  - `review=focus` ve `entryId` gelişleri kapağı atlar.
- [ ] **Step 4:** test → PASS. Kapı yeşil. Q1'in defter testleri de yeşil kalır.

### Task 4: P3 farkları ve Q2 minor

**Files:**
- `src/app/(app)/study-session.tsx`
- `src/components/vision-board/*` + `app/(app)/vision-board/board.tsx`
- `i18n/vision-{tr,en}.ts`
- `src/components/coach/coach-chat-chrome.tsx`

- [ ] **Seans:** kart sırası web gibi Bugün → Masaların → Yol arkadaşın. Masaların, `availability.studyRooms` ile gösterilir (web `AvailableFeature`). Varsayılan sahne iki tarafta da `LIBRARY`. Q0'daki "Ev" emülatörde kayıtlı seçimdi, değişiklik yok.
- [ ] **Hedef panosu boş durumu:** ortalanmış "Önce hedefini seç" başlığı, web gövde metni ve "Hedefimi seç" düğmesi (web `no_goal_*`). Eski `noGoal` ve `goal` kullanımı kaldırılır.
- [ ] **Puhu hoş geldin:** kaynak kartı görünürken hoş geldin görseli küçülür ve kırpılmaz (`CoachWelcome` için `compact` özelliği).
- [ ] **Panel "Tüm görevler ›":** mobil `quests-card.tsx:59`'da zaten var. Yalnız Android'de görülüp kanıtlanır, kod yok.

### Task 5: Android doğrulama ve defter

- [ ] Deftere `EMÜ Q: hh:mm–hh:mm` yazılır.
- [ ] Kanıt dosyaları `apps/mobile/.expo/qa/2026-11-29-parity/Q3-*.png`:
  - Masa (test1: Yanlış Defterim, tekrar notu, 1 özel defter), açık ve koyu
  - Yeni defter düşüşü
  - Kapak → İçindekiler → Sayfa 1 çevirisi
  - Boş defterde kapalı `›`
  - Seans kart sırası
  - Hedef panosu boş durumu (test2, hedefsiz)
  - Puhu hoş geldin
  - Panel "Tüm görevler"
- [ ] Her ana ekran 360 dp ve 1.3 yazıyla koyu temada da çekilir. "Animasyonları kaldır" açıkken düşüş ve çeviri bir kez denenir.
- [ ] Dev DB'ye ancak gerekirse yazılır: test1'e bir özel defter (uygulamadan) ve test2'nin hedefsiz olduğunun kontrolü. Her yazım deftere girer.
- [ ] Kapı: mobile test, typecheck ve lint. Defter bölümü yazılır, sahipten commit onayı istenir.
