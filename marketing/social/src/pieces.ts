// The kit pieces as plain data (15 launch + 6 Premium + the T1 promo film). Root.tsx maps them to components.
export type PieceId =
  | "F1" | "F2" | "F3" | "F4" | "F5" | "F6"
  | "S1" | "S2" | "S3" | "S4"
  | "R1" | "R2" | "R3"
  | "X1" | "L1"
  | "PF1" | "PF2" | "PS1" | "PS2" | "PR1" | "PR2"
  | "T1" | "T1P"
  | "IF1" | "IF2" | "IF3" | "IF4" | "IF5" | "IF6"
  | "IS1" | "IS2" | "IS3" | "IS4" | "IS5" | "IS6"
  | "IR1"
  | "K1" | "K2"
  | "WS1" | "WS2" | "WS3" | "WR1"
  | "DRP" | "DRK" | "DRH" | "DRY"
  | "TP1" | "MA1" | "KA1" | "TP2" | "TP3" | "KA2"
  | "TP5" | "MA2" | "KA3" | "TP6" | "MA3" | "TP4"
  | "MZ1";

export type Format = "feed" | "story" | "reel" | "landscape";

export const SIZES: Record<Format, { width: number; height: number }> = {
  feed: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
  reel: { width: 1080, height: 1920 },
  landscape: { width: 1200, height: 675 },
};

// music: the bed baked into the mp4 (Igloo for the everyday reels, Balkan brass for Premium).
// endCardFrom = durationInFrames: the video has no end card.
export type Video = { fps: 30; durationInFrames: number; endCardFrom: number; coverFrame: number; music?: "reelIgloo" | "reelBalkan" };

export type Piece = { id: PieceId; format: Format; title: string; cards?: number; video?: Video };

// One beat = 0.5 s at 30 fps; cuts land on this grid.
export const BEAT = 15;

export const PIECES: Piece[] = [
  { id: "F1", format: "feed", title: "Yalnız çalışmak yasak" },
  { id: "F2", format: "feed", title: "Sınava çalışmak zor" },
  { id: "F3", format: "feed", title: "Yerini şimdiden ayıralım" },
  { id: "F4", format: "feed", title: "Puhu'yla bir gün", cards: 5 },
  { id: "F5", format: "feed", title: "Hangi sınava hazırlanıyorsun" },
  { id: "F6", format: "feed", title: "Tek başına ben, masada ben" },
  { id: "S1", format: "story", title: "POV: son bir video" },
  { id: "S2", format: "story", title: "Gece çalışan tek kişi sen değilsin" },
  { id: "S3", format: "story", title: "Bugünün listesi" },
  { id: "S4", format: "story", title: "Hangi çalışma tipisin" },
  { id: "R1", format: "reel", title: "POV reel", video: { fps: 30, durationInFrames: 300, endCardFrom: 180, coverFrame: 120, music: "reelIgloo" } },
  { id: "R2", format: "reel", title: "Masa doluyor", video: { fps: 30, durationInFrames: 360, endCardFrom: 270, coverFrame: 210, music: "reelIgloo" } },
  { id: "R3", format: "reel", title: "Rozet ritmi", video: { fps: 30, durationInFrames: 270, endCardFrom: 195, coverFrame: 120, music: "reelIgloo" } },
  { id: "X1", format: "landscape", title: "X kartı" },
  { id: "L1", format: "landscape", title: "LinkedIn kartı" },
  // Premium (2026-11-08): 1 = Kahraman modu (cream), 2 = Gece uçuşu (night).
  { id: "PF1", format: "feed", title: "Premium · Kahraman modu" },
  { id: "PF2", format: "feed", title: "Premium · Puhu'ya pelerin geldi" },
  { id: "PS1", format: "story", title: "Premium · Kahraman modu" },
  { id: "PS2", format: "story", title: "Premium · Puhu'ya pelerin geldi" },
  { id: "PR1", format: "reel", title: "Premium · Kahraman modu", video: { fps: 30, durationInFrames: 270, endCardFrom: 210, coverFrame: 180, music: "reelBalkan" } },
  { id: "PR2", format: "reel", title: "Premium · Gece uçuşu", video: { fps: 30, durationInFrames: 270, endCardFrom: 210, coverFrame: 180, music: "reelBalkan" } },
  // Promo film (spec docs/plans/2026-11-08-promo-video-design.md): 62,5 s at 120 BPM (31 bars and one extra intro beat).
  { id: "T1", format: "reel", title: "Tanıtım · Ekrana dalış", video: { fps: 30, durationInFrames: 1875, endCardFrom: 1815, coverFrame: 490 } },
  { id: "T1P", format: "feed", title: "Tanıtım · Ekrana dalış (post 4:5)", video: { fps: 30, durationInFrames: 1875, endCardFrom: 1815, coverFrame: 490 } },
  // Feature ads, wave 1 (spec docs/plans/2026-11-10-feature-ads-design.md). The number is the feature:
  // 1 odak seansı, 2 haftalık plan, 3 Yanlış Defterim, 4 deneme analizi, 5 masa, 6 haftalık lakap. IF = "Puhu iş başında" feed,
  // IS = POV story, IR = 8 s reel (16 beats).
  { id: "IF1", format: "feed", title: "İş başında · Koruma (odak seansı)" },
  { id: "IF2", format: "feed", title: "İş başında · Navigasyon (haftalık plan)" },
  { id: "IF3", format: "feed", title: "İş başında · Dedektif (Yanlış Defterim)" },
  { id: "IF4", format: "feed", title: "İş başında · Hava durumu spikeri (deneme analizi)" },
  { id: "IF5", format: "feed", title: "İş başında · Hakem (masa)" },
  { id: "IF6", format: "feed", title: "İş başında · Sunucu (haftalık lakap)" },
  { id: "IS1", format: "story", title: "POV · bir bildirime bakıp çıkacağım" },
  { id: "IS2", format: "story", title: "POV · pazartesi başlıyorum" },
  { id: "IS3", format: "story", title: "POV · bu soruya sonra bakarım" },
  { id: "IS4", format: "story", title: "POV · hangi konudan başlasam" },
  { id: "IS5", format: "story", title: "POV · kütüphaneye gidince çalışırım" },
  { id: "IS6", format: "story", title: "POV · bu hafta hiçbir şey yapmadım" },
  { id: "IR1", format: "reel", title: "İş başında · Koruma reel", video: { fps: 30, durationInFrames: 240, endCardFrom: 180, coverFrame: 150, music: "reelIgloo" } },
  // "İşe yarar" carousels (spec docs/plans/2026-11-15-social-growth-strategy-design.md): saveable study tips, direction C.
  { id: "K1", format: "feed", title: "İşe yarar · Denemeden sonraki 20 dakika", cards: 5 },
  { id: "K2", format: "feed", title: "İşe yarar · Tutan bir haftalık plan", cards: 5 },
  // Waitlist series "Yerini kap" (same spec, Phase 1): three stories (B gece, A mavi, C krem) and an 8 s reel.
  { id: "WS1", format: "story", title: "Yerini kap · Işık yandı" },
  { id: "WS2", format: "story", title: "Yerini kap · Açılınca ilk işin ne (anket)" },
  { id: "WS3", format: "story", title: "Yerini kap · Hepsi aynı masada" },
  { id: "WR1", format: "reel", title: "Yerini kap · Işığı yak", video: { fps: 30, durationInFrames: 240, endCardFrom: 180, coverFrame: 150, music: "reelIgloo" } },
  // Feature ads, wave 2 "Kendi dünyası" (spec docs/plans/2026-11-23-feature-ads-wave2-design.md): the posts and
  // carousels are canvas exports; only these four reels live here (DRP, DRK 8 s; DRH, DRY 12 s so each step stays on screen long enough to read, owner 2026-11-23). P hedef panosu, K kariyer, H haftalık hikâye, Y Yanlış Defterim.
  { id: "DRP", format: "reel", title: "Kendi dünyası · Hedef panosu reel", video: { fps: 30, durationInFrames: 240, endCardFrom: 180, coverFrame: 150 } },
  { id: "DRK", format: "reel", title: "Kendi dünyası · Kariyer Puhu'ları reel", video: { fps: 30, durationInFrames: 240, endCardFrom: 180, coverFrame: 150 } },
  { id: "DRH", format: "reel", title: "Kendi dünyası · Haftalık hikâye reel", video: { fps: 30, durationInFrames: 360, endCardFrom: 300, coverFrame: 240 } },
  { id: "DRY", format: "reel", title: "Kendi dünyası · Yanlış Defterim reel", video: { fps: 30, durationInFrames: 360, endCardFrom: 300, coverFrame: 240 } },
  // "Puhu oynuyor" skits (spec docs/plans/2026-12-24-social-espri-series-design.md; beats in skits.ts). TP reaction, MA real desk, KA carousel.
  { id: "TP1", format: "reel", title: "Tepki · Annem kapıyı açınca ben", video: { fps: 30, durationInFrames: 216, endCardFrom: 216, coverFrame: 12 } },
  { id: "MA1", format: "reel", title: "Masa · Sen çözerken ben", video: { fps: 30, durationInFrames: 192, endCardFrom: 192, coverFrame: 70 } },
  { id: "KA1", format: "feed", title: "Kaydırmalı · Bu 5 kişi", cards: 7 },
  { id: "TP2", format: "reel", title: "Tepki · 1 Ocak'ta ben", video: { fps: 30, durationInFrames: 236, endCardFrom: 236, coverFrame: 62 } },
  { id: "TP3", format: "reel", title: "Tepki · Molam 5 dakikaydı", video: { fps: 30, durationInFrames: 194, endCardFrom: 194, coverFrame: 156 } },
  { id: "KA2", format: "feed", title: "Kaydırmalı · Başlamamak için 5 sebep", cards: 7 },
  { id: "TP5", format: "reel", title: "Tepki · Anlaşıldı mı?", video: { fps: 30, durationInFrames: 190, endCardFrom: 190, coverFrame: 40 } },
  { id: "MA2", format: "reel", title: "Masa · Yeni defterin ilk sayfası", video: { fps: 30, durationInFrames: 216, endCardFrom: 216, coverFrame: 60 } },
  { id: "KA3", format: "feed", title: "Kaydırmalı · Öğrenci dili sözlüğü", cards: 7 },
  { id: "TP6", format: "reel", title: "Tepki · Kütüphanede cips açan ben", video: { fps: 30, durationInFrames: 204, endCardFrom: 204, coverFrame: 40 } },
  { id: "MA3", format: "reel", title: "Masa · Cevabından eminken", video: { fps: 30, durationInFrames: 206, endCardFrom: 206, coverFrame: 80 } },
  { id: "TP4", format: "reel", title: "Tepki · Deneme sonucu açılırken ben", video: { fps: 30, durationInFrames: 238, endCardFrom: 238, coverFrame: 84 } },
  { id: "MZ1", format: "reel", title: "Mezun 1 · Evde çalışan mezunun günü", video: { fps: 30, durationInFrames: 234, endCardFrom: 234, coverFrame: 100 } },
];

export const compositionIds = (p: Piece): string[] =>
  p.cards ? Array.from({ length: p.cards }, (_, i) => `${p.id}-${i + 1}`) : [p.id];

export type GuideProps = { guides: boolean; safe: boolean };

// Exports never show the dashed sticker guides or the safe-zone overlay.
export const EXPORT_PROPS: GuideProps = { guides: false, safe: false };
export const STUDIO_PROPS: GuideProps = { guides: true, safe: false };

// What every piece component receives. Carousel cards (F4, K1, K2, KA1–KA3) also get `card` (1-based).
export type PieceProps = GuideProps & { card?: number };

// Sticker guides are a Studio preview aid; a render never shows them.
export const guideVisible = (guides: boolean, rendering: boolean): boolean => guides && !rendering;
