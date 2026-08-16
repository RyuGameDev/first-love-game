# Kontrak UI dan Runtime In-Game — First Love

Dokumen ini adalah acuan **no-regression** untuk layar cerita. Rancangan cerita boleh berkembang, jumlah adegan boleh bertambah, dan aset boleh ditambah, tetapi aturan presentasi serta alur runtime di bawah tidak boleh berubah tanpa keputusan desain yang disengaja dan pengujian ulang di ponsel.

Sumber implementasi utama:

- `src/screens/StoryScreen.tsx` — komposisi layar dan aturan siapa yang tampil.
- `src/components/TopBar.tsx` — header dan progress bar yang stabil.
- `src/components/DialoguePanel.tsx` — bubble, pagination, typewriter, dan tap.
- `src/components/CharacterStage.tsx` — posisi portrait, segi enam, decode gate, dan pergantian ekspresi.
- `src/components/ChoicePanel.tsx` + `src/components/ActionButton.tsx` — daftar pilihan.
- `src/components/LivingBackground.tsx` — gerakan kamera dan transisi latar.
- `planstories/chapter1.json`, `src/story/chapter1Plan.ts`, dan `src/story/chapter1.ts` — outline manual, adapter read-only, serta compiler graph Chapter 1.
- `src/story/types.ts`, `src/story/engine.ts`, dan `src/story/validate.ts` — kontrak node, checkpoint, state machine, dan validasi graph.
- `src/preloadChapterAssets.ts`, `src/components/ChapterImageWarmup.tsx`, dan `src/assets.ts` — preload/cache gambar.
- `src/audio/GameAudioController.ts` + `src/audio/useGameAudio.ts` — BGM dan suara ketik.
- `App.tsx`, `src/storage/save.ts`, dan `src/system/useImmersiveSystemBars.ts` — navigasi, save, entry gate, dan fullscreen.

## 1. Susunan layer layar cerita

Urutan visual `StoryScreen` harus tetap seperti ini:

1. `LivingBackground` mengisi layar penuh.
2. vignette atas setinggi `130` px, hanya sebagai wash tipis (`rgba(4,21,42,0.12)`).
3. `CharacterStage` mengisi layar penuh dan tidak menerima sentuhan.
4. layer tap layar penuh (`zIndex: 5`) menangkap tap untuk narasi/dialog.
5. `TopBar` berada pada `zIndex: 20`.
6. area narasi/dialog/pilihan terpasang absolut dari bawah.
7. Game Over berada pada `zIndex: 30`.
8. overlay persiapan chapter berada pada `zIndex: 100`.

Jangan memberi `key` berdasarkan `node.id` pada root background, header, atau stage. Remount per huruf/per node adalah sumber blink. Perubahan teks typewriter juga tidak boleh mengubah state di `StoryScreen`; state ketik dimiliki `DialoguePanel`.

## 2. Header yang tidak boleh berkedip

`TopBar` adalah komponen `memo` dengan visual statis berbasis `View`, bukan layer gradient/animasi. Konstanta saat ini:

- wrapper absolut di atas, `zIndex: 20`;
- padding atas `safeArea.top + 9`;
- padding kiri/kanan `safeArea + 20`;
- tinggi minimum row `46`;
- tombol kembali visual dan hit target `46 × 46`, radius `23`, `hitSlop: 10`;
- jarak tombol ke bar judul `10`;
- bar judul tinggi minimum `38`, padding horizontal `18`;
- teks judul satu baris, ukuran `12`, tebal `900`, letter spacing `0.8`, rata tengah;
- track progress tinggi `3`, jarak atas `3`, fill kuning `#FFE47E`;
- progress dihitung `(sceneIndex - 1 + beatIndex / beatCount) / sceneCount` lalu di-clamp `0..1`.

Larangan no-regression untuk header:

- jangan pasang opacity animation, fade, React `key` per beat, `LinearGradient`, atau shadow/elevation lebar pada wrapper header;
- jangan ikut menyimpan state typewriter di header;
- `onMenu` harus callback stabil;
- perubahan `sceneLabel` dan lebar progress boleh merender ulang isi, tetapi struktur native header harus tetap terpasang;
- tombol kembali dan bar judul harus tetap terpisah `10` px, bukan saling menempel.

## 3. Narasi dan dialog

Tidak ada scroll di bubble. Teks panjang selalu dipaginasi berdasarkan hasil `onTextLayout` native; estimasi karakter hanya fallback frame pertama.

### Geometri responsif

Dengan `h = tinggi viewport`, `w = lebar viewport`, dan `clamp(x,a,b) = min(max(x,a),b)`:

| Elemen | Rumus saat ini |
| --- | --- |
| Tinggi narasi | `clamp(h × 0.232, 164, 196)` |
| Tinggi dialog | `clamp(h × 0.192, 146, 166)` |
| Tengah vertikal narasi | sekitar `42%` dari atas viewport |
| Bottom margin dialog | `max(safeBottom, 6) + clamp(h × 0.247, 142, 214)` |
| Margin horizontal narasi | `safeLeft/Right + 24` |
| Margin horizontal dialog | `safeLeft/Right + 18` |
| Font narasi | `clamp(w × 0.044, 16, 18.5)` |
| Font dialog | `clamp(w × 0.045, 16, 18.5)` |
| Line height | pembulatan `fontSize × 1.38` |
| Baris per halaman | narasi `5` bila tinggi panel `>=190`, selain itu `4`; dialog selalu `4` |

Semua teks rata kiri. Viewport teks memakai latar `#FDE9D8`, border `3` berwarna `#B5DCE8`, padding kiri `18`, kanan `42`, vertikal `12`, serta `overflow: hidden`. Jangan mengecilkan font atau memaksa seluruh paragraf masuk satu bubble.

Dialog memiliki:

- tab nama di sisi portrait pembicara, tinggi `27`, top `-20`;
- tab kiri pada `left: 24`, tab kanan pada `right: 24`;
- ekor bubble di sisi yang sama dengan pembicara;
- nama uppercase, satu baris;
- maksimal satu pembicara per node.

Narasi tidak menampilkan portrait dan menggunakan cap tiga kotak. Kotak aktif mengikuti halaman maksimum indeks `0..2`; jumlah halaman teks sendiri tidak dibatasi tiga.

### Aturan authoring teks

- Satu node dialog hanya berisi ucapan satu karakter. Jangan memasukkan beberapa speaker, `Nama: ...`, atau arahan aksi panjang ke satu `text`.
- Pecah pergantian pembicara menjadi node terpisah. Pecah narasi pada perubahan aksi/lokasi yang jelas; pagination menangani paragraf yang masih terlalu panjang.
- `ChoiceNode.prompt` adalah metadata dan saat ini tidak dirender oleh `ChoicePanel`. Informasi penting sebelum pilihan harus menjadi node narasi/dialog eksplisit.
- Setelah pilihan benar, jawaban yang dipilih tetap harus muncul sebagai dialog Wahyu sebelum reaksi lawan bicara. Jangan langsung melompati ucapan protagonis.
- Teks harus berupa kalimat bersih tanpa nomor `1.`, `2.`, dan seterusnya; urutan sudah disampaikan lewat posisi tombol dan accessibility hint.

### Kontrak compiler Chapter 1

`planstories/chapter1.json` adalah sumber manual milik penulis dan tidak boleh ditulis ulang oleh runtime atau tooling otomatis. `chapter1Plan.ts` mengimpor JSON tersebut secara read-only, meratakan array `adegan` yang bersarang, menerima ID tampilan duplikat, memisahkan paragraf dialog, serta membuat `runtimeKey` unik berbentuk `pNN_scene_ID[suffix]`. Urutan hasil flatten adalah bagian dari identitas save: menyisipkan atau memindahkan segmen dapat mengubah ID node setelahnya.

Compiler `chapter1.ts` wajib mempertahankan invariant berikut:

- snapshot plan matang saat ini: 31 segmen, 21 choice-node, 73 opsi (21 benar + 52 salah), 343 node runtime terjangkau, dan 464 reaction beat gagal;
- entry `p01_scene_1_b01`, ending `c1_end`;
- satu speaker per node; prefix yang dikenali adalah Wahyu/Kamu, Rehan, Vera, Febri, Lala, Sera, Guru, Penjual, dan Murid-murid;
- jawaban benar selalu menjadi node ucapan/aksi Wahyu sebelum kelanjutan cerita, serta duplikat jawaban pada awal segmen berikutnya dibuang;
- jawaban salah selalu memuat pilihan pemain (ditambahkan bila belum ada), lalu seluruh `nextDialogBeforeGameOver`, baru Game Over;
- `alasan` hanya fallback/metadata authoring dan tidak ditampilkan sebagai pesan gagal;
- copyedit serta split narasi dilakukan pada hasil runtime saja dan tidak boleh ditulis kembali ke plan;
- ekspresi dipilih deterministik dari karakter, teks, cue, sequence, dan ordinal, bukan secara acak saat render;
- arah lokasi saat ini adalah kelas (segmen 1–15), kantin (16–20), kelas kembali (21–26), koridor (27–30), dan keluar sekolah/langit sore (31).

Field `penjelasan` dan `backgroundAndScene` tetap berguna sebagai arahan penulis, tetapi stage aktual ditetapkan compiler. Jika batas lokasi plan berubah, perbarui mapping stage, `locationId`, camera motion, checkpoint test, dan preload bersama-sama.

## 4. Typewriter dan perilaku tap

Kecepatan typewriter adalah satu karakter setiap `26 ms`. Tap dapat dilakukan di mana pun pada layar cerita, bukan hanya bubble. Urutannya wajib:

1. Jika halaman masih diketik, tap pertama langsung menampilkan seluruh halaman dan menghentikan suara ketik.
2. Jika halaman sudah penuh dan masih ada halaman berikutnya, tap mengosongkan bubble selama `90 ms`, berpindah halaman, lalu typewriter mulai lagi.
3. Jika halaman terakhir sudah penuh, tap baru memajukan story node.

Saat node berubah atau ukuran layar berubah, pagination, indeks halaman, dan jumlah karakter terungkap direset. Semua timeout harus dibatalkan saat node berubah/unmount. Tanda lanjut hanya terlihat setelah typewriter halaman aktif berhenti.

Action dispatch membawa `expectedNodeId` dan `expectedPhase`; guard ini wajib dipertahankan agar dua tap yang terantre tidak melompati dua beat.

## 5. Portrait, sisi karakter, dan frame segi enam

Aturan karakter yang tampil di `StoryScreen`:

- narasi: tidak ada portrait;
- dialog Wahyu: hanya Wahyu, di kiri;
- dialog karakter lain: hanya speaker tersebut, di kanan;
- pilihan: selalu Wahyu, di kiri, dengan geometri vertikal yang sama seperti dialog;
- Game Over akhir: tidak mewarisi portrait karakter terakhir secara acak.

`CharacterStage` sengaja dipanggil dengan `presentation="dialogue"` juga saat choice. Jangan menggantinya dengan presentation choice atau memindahkan aktor ke tengah; ini mencegah karakter meloncat saat pilihan muncul.

Setiap `DialogueNode` dengan speaker visual (`wahyu`, `rehan`, `vera`, `febri`, `lala`, atau `sera`) **wajib** memiliki actor dengan `characterId === speakerId` dan `emotionVariant` yang terdaftar. Jika actor speaker visual tidak ada, filter render menghasilkan daftar kosong dan karakter terlihat hilang. Speaker eksternal `guru`, `penjual`, dan `murid_murid` sengaja boleh mempunyai nameplate/dialog tanpa actor/portrait. Setiap `ChoiceNode` sebaiknya mengandung Wahyu sebagai actor fokus dengan ekspresi yang diinginkan; fallback UI adalah `wahyu.neutral_02` di kiri.

### Ukuran portrait tunggal pada presentasi dialog

- frame width: `clamp(w × 0.68, 224, 292)`;
- frame height: `clamp(h × 0.33, 218, 278)`;
- bottom stage: `clamp(h × 0.435, 256, 382)`;
- anchor Wahyu/kiri `37%`, lawan bicara/kanan `63%`;
- gambar: tinggi `frameHeight × 1.52 × framing.scale`, lebar dihitung dari aspect ratio sumber;
- backplate dimulai pada `top: 13%` frame dan berakhir tepat di bawah frame;
- viewport portrait `overflow: hidden`, sehingga sprite bust menyatu dengan sisi atas bubble tanpa membesar memenuhi layar.

Koreksi framing identitas saat ini: Wahyu `1.02`, Rehan `1.01` dengan Y `-0.005`, Vera `0.98` dengan X `+0.025`, Febri `1.00`, Lala `1.03` dengan Y `-0.005`, Sera `1.00`. Aspect ratio diambil dari kanvas referensi per karakter; `resizeMode="contain"` harus dipertahankan. Jangan mengatur width dan height dari persentase terpisah yang merusak rasio wajah/tubuh.

Frame adalah segi enam asli dari SVG, bukan kotak/trapesium ber-radius:

- polygon putih: `18,1 82,1 99,25 89,99 11,99 1,25`;
- polygon warna: `20,5 80,5 94,27 85,95 15,95 6,27`;
- garis dalam: `22,8 78,8 91,29 82,92 18,92 9,29`.

Warna backplate mengikuti emosi, bukan identitas:

| Kelompok emosi | Warna |
| --- | --- |
| neutral, calm, reserved | `#3187B9` |
| friendly, warm | `#10A5B4` |
| cheerful | `#E6A23A` |
| curious, surprised | `#D99132` |
| shy, flustered | `#B85FA9` |
| teasing | `#D3448B` |
| awkward, confused | `#687F9F` |
| sleepy, sad, lonely | `#526A8C` |
| annoyed, angry, upset | `#C43D4D` |
| tense, failure | `#B84255` |

Token yang tidak dikenal fallback ke neutral. Bila emosi baru ditambahkan, perluas tipe `Emotion`, daftar varian karakter, registry sprite, dan warna bila perlu.

### Konsistensi aset ekspresi

- Identitas wajah, bentuk mata/hidung/rahang, rambut, tinggi/proposi tubuh, dan seragam harus mengikuti model referensi karakter di `assets/t pose models/`.
- Seragam SMA menggunakan bawahan abu-abu, bukan biru.
- Sprite gameplay wajib PNG transparan, kanvas/aspect ratio konsisten dengan karakter yang sama, tanpa background atau halo kotak.
- Variasi `_01`, `_02`, `_03` harus berbeda pada ekspresi/gesture kecil, tetapi bukan mengganti wajah.
- Pilih varian secara deterministik di story node. Jangan mengacak varian saat render karena save/replay akan berkedip dan tidak reproducible.
- Aset baru diberi nama varian baru; jangan menimpa aset lama kecuali memang melakukan replacement terverifikasi.

## 6. Anti-hilang dan anti-blink gambar

Ada tiga lapis kesiapan gambar dan semuanya wajib dipertahankan:

1. `Asset.loadAsync(chapter1ImageModules)` menyiapkan seluruh background, home sprite, dan ekspresi ke disk cache satu kali. Promise tunggal dibagi bila dipanggil bersamaan; kegagalan mengosongkan retain list agar tap berikutnya dapat retry.
2. `ChapterImageWarmup` memasang satu RN `Image` asli pada satu waktu (`320 × 480`, opacity `0.001`, di luar layar) dan menunggu native `onLoad`. Setiap gambar boleh retry dua kali. Working set kecil mencegah lonjakan RAM.
3. `CharacterStage` decode-gate setiap portrait target. Panel interaktif baru terbuka setelah portrait siap; safety timeout `6000 ms` mencegah deadlock jika file rusak.

`chapter1ImageModules` diturunkan dari seluruh registry `backgrounds`, `homeSprites`, dan `sprites`, sehingga aset yang benar-benar didaftarkan otomatis ikut disk preload. Registry karakter saat ini memuat 39 sprite gameplay + dua key art Home. `chapter1NativeWarmupModules` adalah daftar manual 12 file untuk lima background cerita (`classroomTeacherDesk`, `classroomMorning`, `schoolCafeteria`, `schoolCorridor`, `afternoonSky`) dan tujuh portrait first-use (`wahyu/neutral_01`, `lala/shy_01`, `rehan/curious_02`, `rehan/friendly_03`, `wahyu/neutral_02`, `wahyu/shy_01`, `vera/cheerful_01`). Daftar ini harus diperbarui bila opening, urutan lokasi, atau first-use berubah.

Saat ekspresi berganti untuk karakter yang sama, `PortraitSlot` mempertahankan portrait sukses terakhir sampai target baru melewati `onLoad`. Saat identitas speaker berubah, karakter lama dilepas langsung agar choice/dialog tidak sempat mem-flash lawan bicara. Target yang gagal decode diremount dengan backoff `100 ms`, `200 ms`, lalu `1200 ms` sambil fallback tetap terlihat.

Jangan melakukan hal berikut:

- merender teks sebelum portrait baru siap;
- decode puluhan portrait high-resolution secara paralel;
- memasang `fadeDuration` nonnol pada portrait;
- mengosongkan stage selama satu render hanya karena `node.id` berubah tetapi aset portrait tetap sama;
- mengubah readiness key menjadi sekadar node ID. Key visual yang benar adalah kombinasi karakter, varian ekspresi, dan posisi.

## 7. Pilihan dan alur gagal

Area pilihan dimulai di `top: 53.8%` dan berakhir di bawah layar. Margin bawah panel adalah `max(safeBottom, 8) + 10`, margin kiri `safeLeft + 5`, kanan `safeRight + 6`. Panel memiliki padding horizontal `10`, vertikal `9`; setiap row berjarak vertikal `3`.

Tombol pilihan:

- tinggi minimum `50`;
- border putih `4`, border bawah `6`;
- padding kiri/kanan `35`;
- font `15`, line height `19`, maksimal mengikuti ruang tombol;
- end cap kuning `9 × 31` di kiri dan kanan;
- tidak boleh memakai scroll; kalimat pilihan harus cukup ringkas untuk layar kecil.

Pilihan benar langsung memasuki rangkaian node lanjutan yang diawali ucapan/aksi Wahyu sesuai teks pilihan. Pilihan salah menjalankan urutan deterministik berikut:

1. Wahyu mengucapkan atau melakukan jawaban yang dipilih.
2. Semua beat `nextDialogBeforeGameOver`/reaksi authored dimainkan satu per satu memakai bubble, typewriter, posisi actor, dan ekspresi normal.
3. Setelah beat reaksi terakhir, baru tampil overlay `MOMEN INI BERAKHIR`.
4. Tidak ada tulisan “Gagal bro”, alasan mentah authoring, auto-retry, atau timer yang menutup Game Over.
5. Game Over hanya menawarkan `Coba Lagi` dan `Kembali ke Menu`.

Overlay akhir gagal adalah state stabil: pemain dapat membiarkannya tanpa perubahan. `Coba Lagi` kembali ke checkpoint lokasi; `Kembali ke Menu` membuka daftar chapter tanpa mereset otomatis.

## 8. Background hidup dan checkpoint lokasi

Background mengisi layar dengan `resizeMode="cover"` dan overscan `20` px pada setiap sisi. Skala dasar `1.045` memberi ruang untuk pan; saat reduce motion aktif, skala menjadi `1`.

Motion saat ini:

- `look_around`: X `0 → -13 → +13 → 0`, Y `0 → +4 → -3 → 0`, total sekitar `5.2 s`;
- `drift_left`/`drift_right`: X menuju `-16`/`+16` selama `6.5 s`;
- `push_in`: skala `1.045 → 1.095` dan Y `-5` selama `5.2 s`;
- `ambient_drift`: loop X `0 → -7 → +7 → 0`;
- `still`: tanpa animasi.

`soft_fade` menurunkan opacity sampai `0.74` selama `260 ms`, lalu kembali `1` selama `520 ms`. Transisi biasa memakai `150/300 ms`. Fade hanya dijalankan ketika `fadeIn` aktif, transisi bukan `cut`, dan reduce motion mati.

`sceneKey` harus mewakili **scene visual**, bukan setiap dialog: `backgroundId:cameraMotion:transition:sceneIndex/steady`. Jangan mengganti key atau nilai motion/transition tanpa alasan pada setiap beat karena effect akan reset dan terlihat blip.

Checkpoint berubah berdasarkan identitas semantik `stage.locationId ?? stage.backgroundId`, bukan setiap perubahan gambar. Karena itu shot meja guru `classroom_teacher_desk` dan kelas utama `classroom_morning` sama-sama memakai `locationId: "classroom"` dan tetap satu checkpoint. Lokasi retry Chapter 1 saat ini adalah kelas, kantin, kelas kembali, koridor, dan keluar sekolah; masuk kembali ke kelas pada segmen 21 tetap membuat checkpoint baru karena engine menemukan entry rute terbaru untuk lokasi pada traversal tersebut. Bila satu bitmap dipakai untuk lokasi logis berbeda, beri `locationId` berbeda. Pergantian label scene, kamera, atau angle dalam lokasi yang sama tidak boleh membuat checkpoint palsu.

## 9. Save, reset, dan navigasi chapter

- Save menyimpan stable node ID, checkpoint, chapter selesai, pengaturan, dan hitungan gagal per `choiceNodeId:choiceId` di `@first-love/save/v1`.
- Penulisan save diserialisasi dalam queue dan dilindungi session token agar write lama tidak mengembalikan progres setelah reset.
- Restore memvalidasi node ID. Checkpoint dipulihkan dengan menelusuri rute pilihan benar dari entry chapter.
- Node ID dan choice ID adalah bagian dari format persistence; jangan mengganti ID setelah rilis tanpa migrasi. Selama build debug belum dibagikan, reset data tetap harus diuji setelah perubahan graph besar.
- Tombol reset di daftar chapter selalu membuka konfirmasi. Konfirmasi hanya menghapus progres/completion/wrong-attempt Chapter 1, mempertahankan settings serta chapter lain, dan **tetap berada di daftar chapter**.
- Label tombol chapter adalah `Mulai` bila tidak ada progres dan `Lanjutkan` bila progres ada.
- Chapter hanya boleh dibuka setelah disk preload, native warmup, dan audio preload siap. Selama menunggu, tampilkan blocking `ChapterLoadingOverlay`; bila gagal, tetap di menu dan izinkan retry melalui tap berikutnya.

## 10. Audio

- Home dan daftar chapter memakai BGM menu; story dan ending memakai BGM gameplay.
- Kedua BGM di-loop, tetapi hanya satu player boleh berbunyi. Pergantian memakai fade-to-silence lalu fade-in, `6 × 34 ms`; bukan crossfade dua track bersamaan.
- Volume default gameplay `0.30`, menu `0.246`, typing `0.24`.
- Tick hanya dipicu untuk karakter non-whitespace dan di-throttle minimal `42 ms`.
- Silence guard menghentikan tick maksimal sekitar `72 ms` setelah trigger terakhir.
- Ketika typewriter selesai, di-skip dengan tap, halaman/node/screen berubah, atau komponen unmount, `stopTypingTick()` wajib dipanggil. Generation/request lama harus dibatalkan agar promise `seekTo(0)` tidak boleh memutar tick setelah teks berhenti.
- Saat aplikasi background, BGM pause; saat kembali aktif, konteks track terakhir resume. Audio session tidak bermain di background dan tetap dapat berbunyi dalam silent mode.

## 11. Fullscreen dan safe area

Konfigurasi native wajib tetap portrait dan edge-to-edge:

- `app.json`: `orientation: portrait`, `android.edgeToEdgeEnabled: true`;
- status bar hidden + translucent dengan background transparan;
- plugin navigation bar: `visibility: hidden`, `behavior: overlay-swipe`;
- root React juga memasang `<StatusBar hidden />`;
- `useImmersiveSystemBars` menyembunyikan ulang status/navigation bar saat mount dan app kembali aktif, serta `650 ms` setelah navigation bar dibuka lewat edge swipe.

Walaupun system bars tersembunyi, semua kontrol tetap memakai `react-native-safe-area-context`. Jangan memakai tinggi/status-bar hard-coded, karena notch, gesture inset, dan OEM Android berbeda.

## 12. Checklist setiap perubahan chapter

Sebelum dianggap selesai:

1. Jalankan `npm run typecheck`.
2. Jalankan `npm run validate:story`; semua node harus reachable, destination valid, pilihan punya tepat satu jalur benar, dan sprite setiap actor terdaftar.
3. Jalankan `npm run test:save-restart` bila graph/node ID/save berubah.
4. Jalankan `npm run audit:uniforms` bila sprite baru ditambah; semua bawahan seragam harus abu-abu dan alpha tetap bersih.
5. Export web lalu jalankan smoke visual. Default script memakai `390 × 844`; ulangi setidaknya pada `360 × 640` dan `412 × 915` lewat `SMOKE_WIDTH`/`SMOKE_HEIGHT`.
6. Perbarui locator smoke bila kalimat cerita berubah, tetapi jangan menghapus assertion perilaku.
7. Verifikasi screenshot: header tidak blink, tidak ada shadow kotak, portrait tidak hilang/berpindah tengah, frame benar-benar enam sisi, teks tidak terpotong, choice menampilkan Wahyu kiri, dan narration tetap di upper-middle.
8. Uji typewriter alami dan tap-to-reveal melalui `scripts/typing-audio-smoke.cjs`; tidak boleh ada play/tick setelah stop.
9. Uji pilihan salah sampai seluruh dialog reaksi selesai, Game Over tetap diam setidaknya beberapa detik, lalu `Coba Lagi` kembali ke entry lokasi.
10. Uji reset: warning muncul, `YA, HAPUS` tidak membuka game, save hilang, dan label kembali menjadi `Mulai`.
11. Terakhir, uji pada dev build Android asli. Web tidak dapat membuktikan immersive system bars, perilaku native bitmap decode, memory pressure, atau lifecycle audio OEM.

## Ringkasan aturan yang paling mudah rusak

- Wahyu selalu kiri; lawan bicara selalu kanan; choice selalu Wahyu kiri.
- Narasi tanpa karakter; dialog hanya speaker aktif.
- Satu speaker per node, teks panjang dipaginasi, tidak pernah discroll.
- Header/background tidak diremount per beat dan tidak boleh memiliki animasi opacity yang ikut typewriter.
- Portrait dan bubble baru interaktif setelah native image siap; ekspresi lama karakter yang sama bertahan selama decode.
- Ekspresi deterministik dan wajah/model tidak berubah antarvarian.
- Jawaban salah dimainkan sebagai percakapan lengkap sebelum Game Over manual.
- Checkpoint hanya pada perubahan lokasi/background.
- Tick typing berhenti pada semua boundary.
- Semua ukuran berasal dari viewport + safe area, bukan satu screenshot perangkat.
