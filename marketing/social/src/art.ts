// Real app screens (F4 phones), captured 2026-11-17 from a demo account.
export const SCREENS = {
  today: "screens/F4-1.png",
  masa: "screens/F4-2.png",
  recap: "screens/F4-3.png",
  koc: "screens/F4-4.png",
};

// Art paths under public/, used with staticFile().
export const ART = {
  p1: "art/p1-referee-whistle.png",
  p2: "art/p2-over-glasses.png",
  p3: "art/p3-wink-peek.png",
  phone: "art/phone-3d-screen-hole.png",
  mindBlown: "art/sticker-mind-blown.png",
  nightShift: "art/sticker-night-shift.png",
  facepalm: "art/sticker-facepalm.png",
  cryingLaughing: "art/sticker-crying-laughing.png",
  masa: "art/room-masa.webp",
  w2: "art/w2.webp",
  nightCity: "art/night-city.webp",
  readPuhu: "art/read-puhu.png",
  happy: "art/puhu-happy.png",
  proud: "art/puhu-proud.png",
  encouraging: "art/puhu-encouraging.png",
  night: "art/puhu-night.png",
  host: "art/puhu-host.png",
  wave: "art/puhu-wave.png",
  // Skits: the app's 1024 px poses. All share one box and one foot line (body x 90–934, y 58–928), so swapping never jumps.
  motionRest: "art/motion/rest.png",
  motionGazeLeft: "art/motion/gaze-left.png",
  motionGazeRight: "art/motion/gaze-right.png",
  motionLookDown: "art/motion/look-down.png",
  motionBlink: "art/motion/blink.png",
  motionTalkClosed: "art/motion/talk-closed.png",
  // The promo film's empty study room (941x1672, the owner's ChatGPT start frame for clip K5).
  roomStudy: "art/room-study.webp",
  // MZ1's costumes. New art keeps these names; its box is set in skits.ts (MZ1_COSTUMES).
  mzTeacher: "art/mz/ogretmen.png",
  mzHandyman: "art/mz/tamirci.png",
  mzDoctor: "art/mz/doktor.png",
  // Feature ads ("Puhu iş başında"): Higgsfield renders, keyed with art-source.local/social/tools.
  koruma: "art/b1-koruma.png",
  navigasyon: "art/b2-navigasyon.png",
  dedektif: "art/b3-dedektif.png",
  hava: "art/b4-hava.png",
  // Premium: masked hero (transparent) and the flight loop's first frame on its own night ground #020B26.
  premiumHero: "art/puhu-premium-hero.png",
  premiumFlight: "art/puhu-premium-flight.webp",
  // T1 (promo film), copied from the app. Career Puhus: 320 px squares on white (the sticker card).
  t1CareerSaglik: "art/t1/career-saglik.webp",
  t1CareerMuhendislik: "art/t1/career-muhendislik.webp",
  t1CareerHukuk: "art/t1/career-hukuk.webp",
  t1CareerYazilim: "art/t1/career-yazilim.webp",
  t1CareerEgitim: "art/t1/career-egitim.webp",
  t1CareerIsletme: "art/t1/career-isletme.webp",
  t1CareerSosyal: "art/t1/career-sosyal.webp",
  t1CareerSanat: "art/t1/career-sanat.webp",
  t1CareerFen: "art/t1/career-fen.webp",
  t1CareerMimarlik: "art/t1/career-mimarlik.webp",
  // Vision board photos (landing board, 1254 px squares).
  t1Board1: "art/t1/board-v1-kampus.webp",
  t1Board2: "art/t1/board-v2-kod.webp",
  t1Board3: "art/t1/board-v3-konya.webp",
  t1Board4: "art/t1/board-v4-mezuniyet.webp",
  // Landing city: the lit apartment facade and the three night layers.
  t1Facade: "art/t1/city-facade.webp",
  t1CityFar: "art/t1/city-far.webp",
  t1CityMid: "art/t1/city-mid.webp",
  t1CityFront: "art/t1/city-front.webp",
  // Seans rooms: the floor fills the screen, the table sits in the timer ring.
  t1RoomHomeBg: "art/t1/room-home-bg.webp",
  t1RoomHomeTable: "art/t1/room-home-table.webp",
  t1RoomCafeBg: "art/t1/room-cafe-bg.webp",
  t1RoomCafeTable: "art/t1/room-cafe-table.webp",
  t1RoomLibraryBg: "art/t1/room-library-bg.webp",
  t1RoomLibraryTable: "art/t1/room-library-table.webp",
  // Defterlerim desk Puhu (360 px) and the peek over the book.
  t1DeskPuhuLeft: "art/t1/desk-puhu-left.webp",
  t1DeskPuhuRight: "art/t1/desk-puhu-right.webp",
  t1DeskPuhuBlink: "art/t1/desk-puhu-blink.webp",
  t1DeskPuhuPeek: "art/t1/desk-puhu-peek.png",
  // Weekly chest: open chest (384 px, transparent) and the closed desk scene (the clip's first frame).
  t1ChestOpen: "art/t1/chest-open.webp",
  t1DeskChestClosed: "art/t1/desk-chest-closed-tall.webp",
  // Weekly nickname characters (941x1672): Odak Makinesi, Seri Canavarı, Korkusuz Denemeci.
  t1CharFocus: "art/t1/char-nebula-diver.png",
  t1CharStreak: "art/t1/char-time-bender.png",
  t1CharBrave: "art/t1/char-phoenix-pilot.png",
  // Gizli Kahraman (FOCUS_TRAVELER) art, copied from apps/web/public/img/character/nova-traveler.png.
  t1CharHidden: "art/t1/char-nova-traveler.png",
  // Real app screens for frame 08 (1134x2466, 378x822 @3x): /plan and the deneme result on /analiz, local web
  // app with mocked demo data ("Deniz", no real user). Raw captures in art-source.local/social/promo/screens.
  t1ScreenPlan: "art/t1/screen-plan.png",
  t1ScreenDeneme: "art/t1/screen-deneme.png",
  // Feature ads wave 2 (2026-11-23): flat career stickers (800 px, from apps/web/public/mascot/career) and the
  // weekly recap shapes (apps/web/public/visuals/weekly-recap-2023), as webp.
  d2Saglik: "art/d2/career-saglik.webp",
  d2Muhendislik: "art/d2/career-muhendislik.webp",
  d2Yazilim: "art/d2/career-yazilim.webp",
  d2Hukuk: "art/d2/career-hukuk_kamu.webp",
  d2Egitim: "art/d2/career-egitim.webp",
  d2Isletme: "art/d2/career-isletme.webp",
  d2Sosyal: "art/d2/career-sosyal_iletisim.webp",
  d2Sanat: "art/d2/career-sanat_tasarim.webp",
  d2Fen: "art/d2/career-fen.webp",
  d2Mimarlik: "art/d2/career-mimarlik.webp",
  d2Floral: "art/d2/recap-floral.webp",
  d2SilverWiggle: "art/d2/recap-silver-wiggle.webp",
  d2WorldMap: "art/d2/recap-world-map.webp",
  d2LavenderShape: "art/d2/recap-lavender-shape.webp",
  d2RedPixel: "art/d2/recap-red-pixel.webp",
  d2GreenShape: "art/d2/recap-green-shape.webp",
  d2GreenWiggle: "art/d2/recap-green-wiggle.webp",
  d2Graphics: "art/d2/recap-graphics.webp",
  d2LavenderPixel: "art/d2/recap-lavender-pixel.webp",
} as const;

export type ArtKey = keyof typeof ART;

// Video clips under public/, kept apart from ART because sharp can't read them.
export const CLIPS = {
  // Mixkit 4533, Mixkit Stock Video Free License (README "Stock clips"): 1080x1920 cut from the 4K file, 6,6 s, tripod.
  ma1Desk: "art/ma/desk-mixkit-4533.mp4",
  // Mixkit 99888, same licence: 155 frames, camera movement taken out by scripts/track-desk.py. The pen lifts at 134.
  ma2Desk: "art/ma/desk-mixkit-99888.mp4",
  // A later stretch of 4533 (16,5–21,0 s): the hand writes, then pulls back at frame 117.
  ma3Desk: "art/ma/desk-mixkit-4533-b.mp4",
  // 121 frames at 24 fps (5.04 s), seamless, KlingAI mark already cropped. Ground #020B26.
  premiumFlight: "art/puhu-premium-flight-loop.mp4",
  // Owner's Kling clip, 720x1280, 121 frames at 24 fps: crouch, jump out the top, hero landing (~2.2 s), pose.
  // Cream #F8F1EA, beam #F9D58E. The KlingAI mark (bottom right) is not cropped: PR1's navy floor covers it.
  premiumLanding: "art/puhu-premium-landing.mp4",
  // T1 Kling clips (owner, 2026-11-10): 720x1280, 24 fps, 5.04 s, audio muted. KlingAI mark at y 96–98 %,
  // x 78–96 %; ClipScene's 6 % top-centre scale pushes it out of frame.
  t1K1: "art/t1/promo-K1.mp4",
  t1K3: "art/t1/promo-K3.mp4",
  t1K4: "art/t1/promo-K4.mp4",
  t1K5: "art/t1/promo-K5.mp4",
  // The app's clips: "Şehrin üstünde" magic loop (720², 4.2 s, ground ~#0E0F26) and the tall chest (mark cropped).
  t1Magic: "art/t1/puhu-hero-magic-loop.mp4",
  t1Chest: "art/t1/chest-open-tall.mp4",
} as const;

// Audio under public/: T1's music, the Igloo cut (120 BPM, 62 s; source and bar map in the spec).
export const SOUND = {
  // The app's own study-room sounds (Pixabay Content License, sources in apps/web/public/audio/README.md): rain, lo-fi.
  homeAmbience: "audio/home-ambience.mp3",
  homeMusic: "audio/home-music.mp3",
  t1Music: "audio/t1-music.mp3",
  // Reel beds: the T1 120 BPM cuts (Pixabay Content License, no Content ID). Drop at 8,0 s in both.
  reelIgloo: "audio/reel-igloo.mp3", // NickPanek "Dirty Igloo" (pixabay 318363)
  reelBalkan: "audio/reel-balkan.mp3", // "Energetic Balkan Funk Brass" (pixabay 309553)
  // T1 effects, Pixabay Content License; sources in art-source.local/social/gen/sfx-sources.md.
  t1SfxPing: "sfx/ping.mp3",
  t1SfxWhoosh: "sfx/whoosh.mp3",
  t1SfxBlop: "sfx/blop.mp3",
  t1SfxStamp: "sfx/stamp.mp3",
  t1SfxPop: "sfx/pop.mp3",
  t1SfxSlap: "sfx/slap.mp3",
  t1SfxTear: "sfx/tear.mp3",
  t1SfxPin: "sfx/pin.mp3",
  t1SfxSparkle: "sfx/sparkle.mp3",
  t1SfxSwish: "sfx/swish.mp3",
  t1SfxClick: "sfx/click.mp3",
  t1SfxRustle: "sfx/rustle.mp3",
  t1SfxThump: "sfx/thump.mp3",
  t1SfxPage: "sfx/page.mp3",
  t1SfxClap: "sfx/clap.mp3",
  t1SfxLid: "sfx/lid.mp3",
  t1SfxChime: "sfx/chime.mp3",
  t1SfxFlick: "sfx/flick.mp3",
  t1SfxSnap: "sfx/snap.mp3",
  t1SfxSwitch: "sfx/switch.mp3",
  // Wave 2 reel music (Pixabay Content License, NickPanek, who claims no Content ID): 8,5 s cuts (12,5 s for DRH, DRY) from each track's
  // drop, stretched to 120 BPM without a pitch change, first beat on frame 0. Sources in art-source.local/social/gen/music-wave2.
  d2MusicBalkan: "audio/d2/drk-balkan-funk.mp3", // "Energetic Balkan Funk Brass Instrumental" (309553), 117 BPM, from 115,12 s
  d2MusicDubai: "audio/d2/drh-hopeful-dubai.mp3", // "Hopeful Dubai Techno & Uplifting Melodic Trance" (497228), 142 BPM, from 27,07 s
  d2MusicRetro: "audio/d2/dry-retro-8bit.mp3", // "Retro 8-Bit Chiptune Action…" (499059), 133,3 BPM, from 135,20 s
} as const;

// Poses a reel end card may use: whole body, transparent on every edge (p2/p3 are cropped peeks).
export const END_CARD_PUHU = ["p1", "host", "wave", "premiumHero", "koruma"] as const satisfies readonly ArtKey[];
// Nudge (px) that puts each end-card Puhu's body axis on the frame centre (test/art.test.ts measures it).
export const END_CARD_SHIFT: Partial<Record<(typeof END_CARD_PUHU)[number], number>> = { premiumHero: -35 }; // the cape fills the left of the PNG
