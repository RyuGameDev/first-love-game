# First Love

Panduan produk, canon, aset, dan handoff untuk game mobile visual novel ini. Baca dokumen ini sebelum mengubah cerita, karakter, UI, atau melakukan generasi gambar baru. Jika implementasi dan README berbeda, jangan menebak: periksa perubahan terbaru, lalu perbarui keduanya dalam pekerjaan yang sama.

## Ringkasan produk

`First Love` adalah visual novel / interactive story mobile berbasis Expo, React Native, dan TypeScript dengan tagline **“Cinta terindah yang kutemui di masa SMA.”** Cerita terinspirasi dari pengalaman nyata masa SMA seorang protagonis laki-laki, Wahyu, dan seorang perempuan dengan nama samaran Lala.

Arah pengalaman yang wajib:

- nuansa visual novel sekolah anime yang bersih, hidup, ekspresif, dan kontemporer;
- tema visual nostalgik, hangat, krem/kertas, atau scrapbook **bukan lagi requirement** dan tidak boleh dijadikan arah utama UI;
- sisi bittersweet boleh muncul secara alami dari perkembangan cerita, bukan melalui filter visual nostalgia yang dipaksakan;
- dialog Indonesia sehari-hari, tidak terlalu formal dan tidak terasa seperti terjemahan;
- humor remaja boleh hadir, tetapi jangan sampai merusak chemistry antarkarakter atau mempermalukan mereka;
- fokus pada tatapan, jeda, kecanggungan, pertemanan, dan detail kecil kehidupan sekolah;
- format portrait-first untuk ponsel;
- gameplay Android memakai tampilan immersive edge-to-edge: status bar disembunyikan dan navigation bar tiga tombol berada dalam mode hidden/overlay-swipe.

Kebutuhan produk yang tidak boleh hilang:

- pemain membaca narasi dan dialog, lalu memilih respons;
- tombol **Mulai** selalu membawa pemain ke daftar chapter terlebih dahulu, bukan langsung masuk ke adegan;
- layar daftar chapter menampilkan **LANJUTKAN** hanya bila Chapter 1 benar-benar memiliki progres (node sudah melewati entry, checkpoint, status selesai, atau wrong-attempt), bukan sekadar karena objek save/settings tersedia; tanpa progres, CTA wajib bertuliskan **MULAI**;
- tombol reset chapter berbentuk bundar berada pada header kartu dan selalu membuka warning konfirmasi terlebih dahulu; **BATAL** menutup warning tanpa perubahan, sedangkan **YA, HAPUS** hanya menghapus progres chapter tersebut dan pemain tetap berada di daftar chapter;
- reset Chapter 1 mengembalikan pointer chapter itu ke entry serta membersihkan checkpoint, status selesai, dan hitungan pilihan salah miliknya, tetapi wajib mempertahankan pengaturan pemain dan progres chapter lain; reset menu tidak boleh otomatis membuka Story;
- pilihan yang benar langsung melanjutkan cerita tanpa kartu, toast, atau teks konfirmasi keberhasilan seperti “momen tersimpan”;
- pilihan yang salah lebih dahulu memainkan seluruh rangkaian reaksi yang ditulis pada `nextDialogBeforeGameOver`, lalu berhenti pada layar stabil **MOMEN INI BERAKHIR** dengan aksi **COBA LAGI** dan **KEMBALI KE MENU**; alasan mentah `alasan`, copy “Gagal Bro”, timer, serta auto-retry tidak boleh ditampilkan;
- mimik dapat berubah pada setiap pergantian dialog, respons pilihan, atau beat emosional;
- satu emosi boleh dan sebaiknya mempunyai beberapa varian, misalnya `cheerful_01`, `cheerful_02`, dan `cheerful_03`, agar sprite tidak terasa berulang;
- wajah setiap karakter harus tetap konsisten dengan lembar modelnya dalam semua ekspresi dan pose;
- sprite karakter di layar cerita menggunakan crop bust/upper-body; jangan menampilkan karakter full-body sebagai komposisi utama gameplay;
- komposisi story mengikuti ukuran rancangan pada viewport acuan 390x844: polygon karakter kira-kira 80% lebar, bust sekitar 48-50% lebar, kepala tidak menyentuh HUD, dan dasar sprite menempel pada seam dialog/choice dengan overlap tipis;
- backplate polygon menggunakan enam sisi dan warnanya mengikuti emosi beat (misalnya biru untuk tenang/netral, amber untuk ceria/penasaran, magenta untuk malu/flustered, merah untuk marah/tegang);
- background, sprite runtime, ikon, dan UI game dibuat khusus untuk proyek ini;
- contoh UI dari pengguna adalah referensi struktur, ritme, dan vibe visual novel sekolah anime, bukan template untuk disalin.

## Arah visual dan UI

Gunakan bahasa visual novel sekolah anime yang bersih dan modern: bidang UI tajam tetapi ramah dibaca, hirarki jelas, warna segar, dan ilustrasi kelas/sekolah bergaya anime. Hindari lapisan krem/kertas, scrapbook, filter sepia, aksen vintage, serta dekorasi yang sengaja dibuat nostalgik atau terlalu hangat. UI harus tetap orisinal: pelajari struktur, kepadatan informasi, framing karakter, dan rasa dari rancangan pengguna, tetapi jangan menjiplak tata letak, bentuk, ikon, komposisi, atau ornamennya.

Alur awal yang wajib adalah:

```text
Home/Menu → Mulai → Daftar Chapter → Pilih chapter → Story
```

Label CTA kartu chapter tidak ditentukan oleh keberadaan file save saja. Gunakan pemeriksaan progres chapter yang nyata: **LANJUTKAN** memulihkan node tersimpan bila chapter mempunyai progres, sedangkan **MULAI** memulai dari entry bila save hanya berisi settings/default state. Tombol Home tetap membuka daftar chapter agar pemain memahami pilihan konten sebelum masuk cerita.

Layar/keadaan utama MVP mencakup:

- pembuka/menu;
- daftar/pemilihan chapter sebagai layar tersendiri setelah menekan Mulai;
- narasi;
- dialog tanpa pilihan;
- dialog dengan pilihan;
- perubahan ekspresi/beat reaksi yang menyatu dengan kelanjutan cerita, tanpa layar sukses terpisah;
- hasil pilihan salah / game over ringan;
- retry dari checkpoint atau kembali ke daftar chapter;
- melanjutkan save;
- pengaturan dasar.

Prioritaskan keterbacaan teks di atas ilustrasi. Tampilkan karakter dengan framing bust/upper-body agar wajah dan mimik menjadi fokus; sprite full-body tidak dipakai sebagai framing utama layar story. Jangan membesarkan bust hingga memenuhi layar: bentuk, posisi, dan proporsinya harus dibandingkan dengan screenshot referensi pada viewport yang sama. Perubahan ekspresi harus terasa disengaja, bukan kedipan acak. Background anime boleh memakai parallax, drift, push-in, perubahan cahaya, atau transisi ringan agar sekolah terasa hidup. Gerak harus singkat, tidak mengganggu membaca, dan menghormati pengaturan `reduceMotion`.

Kartu chapter memakai thumbnail **16:9** yang mengisi frame secara utuh dan mengunci komposisi pada gedung sekolah; jangan biarkan gambar hanya mengisi separuh frame atau menyisakan bidang kosong. TopBar story memakai bidang warna solid dan tetap mounted sepanjang fase `reading`; jangan memakai gradient, elevation, atau shadow kotak lebar yang dapat berkedip ketika node berubah. Beri jarak yang jelas antara tombol kembali dan body header/progress bar. Panel narasi diposisikan dengan pusat vertikal sekitar **42% dari atas viewport** (sekitar area 70% jika dihitung dari bawah), sementara dialog tetap mengikuti anchor karakter.

Narasi dan dialog panjang wajib dibagi menjadi halaman berdasarkan hasil wrapping teks yang benar-benar dirender, bukan dipaksa mengecil atau dipotong. Satu halaman maksimal empat baris dialog; narasi dapat memakai lima baris pada panel tinggi. Tidak ada scroll di bubble: tap ketika mengetik membuka seluruh halaman, tap berikutnya berpindah halaman, dan tap pada halaman terakhir maju ke beat berikutnya.

## Canon identitas dan nama samaran

Nama di lembar model adalah identitas sumber visual, sedangkan nama di dalam game adalah nama samaran cerita. Jangan menampilkan nama sumber, nama asli, atau metadata pribadi di game tanpa persetujuan eksplisit penulis.

| Kunci karakter | Nama di game | Acuan visual | Status |
| --- | --- | --- | --- |
| `wahyu` | Wahyu, protagonis/MC | `assets/t pose models/yuu as wahyu mc.png` | Tetap: Yuu/MC → Wahyu |
| `lala` | Lala | `assets/t pose models/yeonala as yeo.png` | **Sementara:** lihat peringatan di bawah |
| `rehan` | Rehan | `assets/t pose models/galang as rehan.png` | Tetap: Galang → Rehan |
| `vera` | Vera | `assets/t pose models/ayu as vera.png` | Tetap: Ayu (lembar juga bertuliskan Yuna/Ayu) → Vera |
| `febri` | Febri | `assets/t pose models/yusna as febri.png` | Tetap: Yusna → Febri |
| `sera` | Sera | `assets/t pose models/sekar as sera.png` | Tetap: Sekar → Sera |
| `anang` | Anang | `assets/t pose models/danang as anang.png` | Dicadangkan; belum muncul di materi Chapter 1 yang diberikan |

### Peringatan khusus Lala

Cerita pengguna menyebut karakter utama perempuan sebagai **Lala**, sedangkan nama file dan lembar model menyebut **Yeonala / Yeo**. Pemetaan kerja saat ini adalah `Yeonala/Yeo → Lala`, tetapi ini masih provisional sampai penulis mengonfirmasinya.

Sampai ada konfirmasi:

- gunakan nama tampilan **Lala** di cerita dan UI;
- gunakan `yeonala as yeo.png` sebagai satu-satunya jangkar identitas visual Lala;
- jangan membuat karakter baru bernama Yeo atau Yeonala;
- jangan menggabungkan wajah Lala dengan karakter lain;
- jangan mengubah pemetaan ini diam-diam. Catat konfirmasi penulis di README dan registry karakter.

Teks profil, usia, kelas, sekolah, sifat, dan latar yang tertulis di lembar model bukan otomatis canon cerita. Lembar tersebut terutama merupakan sumber identitas visual. Fakta cerita hanya menjadi canon bila diberikan atau disetujui penulis.

## Canon warna seragam SMA

Semua aset karakter yang tampil di aplikasi wajib memakai warna seragam SMA Indonesia berikut:

- celana panjang karakter laki-laki berwarna abu-abu netral medium, dengan acuan dasar sekitar `#70757C`;
- rok karakter perempuan memakai abu-abu netral medium yang sama;
- dasi tetap navy, bukan ikut diubah menjadi abu-abu;
- kaus kaki Lala pada key art Home tetap navy;
- ikat pinggang dan sepatu tetap hitam, sedangkan kemeja tetap putih;
- lipatan, bayangan, highlight, dan pengaruh cahaya boleh membuat abu-abu lebih gelap atau terang, tetapi bawahan tidak boleh kembali terbaca biru/navy.

Canon warna ini berlaku untuk seluruh 41 PNG runtime di `assets/generated/characters/`: 39 sprite gameplay dan dua key art Home. Tiga puluh sprite gameplay awal merupakan recolor ter-mask dari snapshot lama, sedangkan sembilan varian baru dibuat langsung dengan bawahan abu-abu. Lembar model/T-pose di `assets/t pose models/` adalah referensi identitas wajah, tubuh, dan desain; **jangan mengedit lembar referensi tersebut** hanya untuk mengganti warna bawahan. Bila warna bawahan pada lembar model berbeda, canon abu-abu runtime di atas yang harus diikuti sambil tetap menjaga siluet dan detail seragam.

## Aturan mutlak konsistensi wajah

**Wajah tidak boleh berubah antar-ekspresi, pose, scene, chapter, atau sesi generasi.** Ekspresi yang berbeda bukan desain ulang karakter.

Untuk setiap generasi sprite baru:

1. Lampirkan lembar model T-pose karakter yang benar sebagai referensi utama.
2. Lampirkan juga sprite netral runtime terakhir yang sudah disetujui sebagai referensi kontinuitas.
3. Pertahankan bentuk wajah, proporsi kepala, mata, hidung, mulut saat netral, garis rambut, panjang dan belahan rambut, warna mata, warna kulit, bentuk tubuh, serta ciri pembeda.
4. Yang boleh berubah hanya sinyal emosi dan acting: alis, kelopak mata, arah pandang, bentuk mulut, blush, sedikit kemiringan kepala, dan gestur tangan/tubuh.
5. Pertahankan gaya ilustrasi, sudut kamera, pencahayaan, skala, crop bust/upper-body, baseline, dan siluet seragam yang sama dengan set karakter tersebut. Terapkan canon warna bawahan abu-abu di atas walaupun referensi lama masih navy. Jangan membuat sprite runtime full-body.
6. Generasikan satu karakter per gambar dengan latar transparan. Jangan meminta model menghasilkan sekelompok karakter sekaligus untuk sprite produksi.
7. Bandingkan hasil baru berdampingan dengan referensi sebelum memasukkannya ke registry. Tolak hasil yang mengalami face drift walaupun gambarnya terlihat bagus.

Hal yang harus ditolak saat QA:

- bentuk rahang, mata, hidung, atau umur wajah berubah;
- warna atau model rambut bergeser;
- tinggi/bentuk tubuh berubah tanpa alasan cerita;
- logo, dasi, lengan, atau seragam berubah secara tidak disengaja;
- crop dan posisi mata sangat berbeda sehingga sprite “meloncat” saat berganti;
- tangan/jari cacat, elemen ganda, teks palsu, watermark, atau sisa background;
- gaya render karakter berubah menjadi lebih realistis atau lebih chibi daripada set sebelumnya.

### Template invariant untuk prompt gambar

Gunakan pola ini dan isi bagian dalam kurung; jangan hanya mengandalkan ingatan teks model gambar:

> Gunakan lembar model `[karakter]` dan sprite netral runtime terlampir sebagai referensi identitas yang wajib. Buat sprite visual-novel karakter yang sama persis, bukan redesign. Pertahankan seluruh ciri wajah, rambut, warna, proporsi, siluet/detail seragam, gaya anime, kamera, crop bust/upper-body, dan pencahayaan. Warna celana/rok wajib abu-abu netral medium sekitar `#70757C`; dasi tetap navy, sepatu dan ikat pinggang tetap hitam. Ubah hanya ekspresi menjadi `[emosi]` varian `[nomor]` dengan acting `[detail alis/mata/mulut/gestur]`. Satu karakter, latar transparan, tanpa teks, tanpa watermark, tanpa karakter tambahan, tanpa perubahan usia, rambut, tubuh, atau kostum. Jangan gunakan komposisi full-body. Komposisi dan anchor harus cocok untuk transisi langsung dengan sprite netral.

Varian suatu emosi harus berbeda pada acting kecil—misalnya arah pandang, bukaan senyum, kemiringan kepala, atau gestur—tetapi tetap jelas sebagai orang yang sama. Jangan membuat varian dengan mengubah bentuk wajah.

## Konvensi ekspresi dan aset runtime

Semua sprite karakter runtime memakai pola:

```text
assets/generated/characters/<character-key>/<emotion>_<NN>.png
```

Contoh:

```text
assets/generated/characters/lala/neutral_01.png
assets/generated/characters/lala/shy_01.png
assets/generated/characters/lala/shy_02.png
assets/generated/characters/vera/cheerful_01.png
assets/generated/characters/vera/cheerful_02.png
```

Aturan penamaan:

- gunakan vocabulary pada type `Emotion` di `src/story/types.ts`. Saat ini: `neutral`, `friendly`, `curious`, `cheerful`, `teasing`, `shy`, `flustered`, `confused`, `awkward`, `reserved`, `warm`, `surprised`, `calm`, `sleepy`, dan `annoyed`;
- bila cerita membutuhkan emosi baru seperti `sad` atau `worried`, tambahkan secara eksplisit ke type dan registry dalam perubahan yang sama; jangan menyelipkan string bebas;
- nomor selalu dua digit mulai dari `_01`;
- nomor menunjukkan variasi acting dalam emosi yang sama, bukan intensitas dan bukan urutan cerita;
- jangan membuat sinonim yang tidak perlu seperti `happy`, `joy`, dan `cheerful` untuk arti yang sama; pilih satu vocabulary dan gunakan konsisten;
- jangan menimpa `_01` ketika menambah varian. Tambahkan `_02`, `_03`, dan seterusnya;
- identitas aset di registry harus stabil. Mengganti file visual boleh dilakukan setelah QA, tetapi jangan mengubah makna key diam-diam.

Pemilihan varian harus ditetapkan per beat dialog atau dipilih sekali secara deterministik saat beat dimasuki. Jangan memilih ulang pada setiap React render karena sprite akan berkedip atau berubah saat state lain diperbarui.

Target konten adalah sedikitnya dua varian untuk emosi yang sering muncul. Tidak semua kombinasi karakter × emosi harus dibuat di awal; buat sesuai kebutuhan scene, lalu tambahkan variasi untuk emosi yang paling sering terulang.

Untuk node `choice`, portrait yang wajib tampil adalah **Wahyu di kiri** karena pemain sedang menentukan respons protagonis, bukan melihat kembali lawan bicara terakhir. Tulis Wahyu secara eksplisit pada `stage.actors` setiap choice agar varian mimiknya dapat diarahkan per beat; renderer juga mempertahankan Wahyu-kiri sebagai invariant/fallback. Choice memakai geometri `dialogue` yang sama dengan dialog Wahyu biasa, jadi jangan memindahkannya ke tengah atau kembali menampilkan pembicara sebelumnya. Portrait karakter lain baru boleh tampil pada tahap `reaction` setelah pemain memilih, sesuai siapa yang bereaksi terhadap jawaban tersebut.

Audio typewriter harus berhenti segera ketika halaman selesai diketik, ketika pemain mengetuk untuk membuka seluruh teks, ketika node/phase/screen berganti, saat mute, dan saat audio di-unload. Batalkan timer karakter lama secara sinkron sebelum menampilkan seluruh teks supaya tick yang tertunda tidak berbunyi kembali.

## Struktur aset

Struktur yang digunakan:

```text
assets/
├── generated/
│   ├── backgrounds/       # Background portrait yang digunakan game
│   ├── characters/        # Sprite transparan per character-key
│   └── ui/                # Ikon/visual UI produksi
├── t pose models/         # REFERENSI IDENTITAS; bukan aset runtime
└── rancangan ui wajib beda hanya referensi/
                            # REFERENSI UI; bukan aset runtime
tmp/
└── imagegen/              # Hasil antara/chroma; bukan aset runtime
```

Snapshot 32 aset runtime awal sebelum koreksi warna seragam disimpan secara recoverable di `tmp/uniform-navy-backup-20260814/`. Folder ini hanya menjadi pembanding/rollback bagi 30 sprite gameplay awal dan dua key art Home; sembilan varian ekspresi baru memang tidak mempunyai pasangan snapshot. Folder tersebut tidak boleh diimpor ke aplikasi atau dimasukkan ke artefak rilis.

### Referensi tidak boleh ikut dikirim

Folder berikut adalah bahan kerja pengguna dan **tidak boleh diimpor oleh kode runtime, dibundel ke aplikasi, atau ikut dalam artefak rilis**:

- `assets/t pose models/`;
- `assets/rancangan ui wajib beda hanya referensi/`;
- `tmp/`, termasuk `tmp/imagegen/`;
- folder bootstrap/sementara seperti `.expo-scaffold/` bila masih ada.

Sebelum build cloud atau release:

1. Pastikan tidak ada `require()` / `import` dari folder referensi.
2. Pastikan aturan ignore untuk proses build/upload mengecualikan folder di atas. Bila memakai EAS, verifikasi `.easignore`; jangan menganggap `.gitignore` otomatis cukup.
3. Cari nama folder referensi dari `App.tsx`, `src/`, `app.json`, dan registry aset; hasilnya harus nol.
4. Periksa bundle/artefak akhir. Jangan menghapus sumber milik pengguna tanpa izin; pindahkan keluar dari ruang build atau exclude secara eksplisit.

React Native/Metro memerlukan `require()` statis untuk aset lokal. Tambahkan file baru ke registry aset; jangan membentuk path `require` secara dinamis dari string cerita.

## Canon dan aturan konten cerita

Narasi menggunakan sudut pandang orang kedua (`kamu`) dan protagonis bernama Wahyu. Nama samaran wajib dipertahankan. Karena cerita terinspirasi kejadian nyata:

- jangan menambahkan nama asli, sekolah asli, lokasi rinci, akun, nomor kontak, atau fakta pengenal tanpa izin eksplisit;
- jangan mengarang kejadian besar, hubungan, pengakuan, konflik, atau akhir cerita;
- bila materi berhenti, berhenti di sana dan tandai chapter belum lengkap;
- karakter SMA harus selalu digambarkan secara pantas dan nonseksual;
- pernyataan terbaru penulis mengalahkan asumsi dari nama file atau teks pada lembar model;
- bila canon berubah, perbarui data cerita, registry karakter, save/migrasi bila perlu, dan README bersama-sama.

Setiap pergantian pembicara atau perubahan emosi penting sebaiknya menjadi beat dialog tersendiri. Jangan menyimpan tiga pembicara dalam satu blok teks bila hal itu mencegah mimik berganti sesuai dialog.

Pilihan cerita:

- gunakan ID stabil untuk chapter, scene/node, dan choice; save bergantung pada ID tersebut;
- teks pilihan dalam data tidak perlu diberi awalan `1.`, `2.`, dan seterusnya bila UI sudah menomori;
- choice yang benar langsung menuju node/beat berikutnya; jangan menyisipkan result card, toast, modal sukses, atau copy seperti “momen tersimpan”;
- choice salah menyimpan `feedback`/`reaction.text` sebagai fallback metadata authoring dan `reaction.beats` sebagai urutan narasi/dialog yang benar-benar dimainkan; setelah beat terakhir renderer membuka state statis **MOMEN INI BERAKHIR**;
- retry harus kembali ke keputusan yang relevan, bukan menghapus semua progress;
- state Game Over tidak berpindah sendiri: **COBA LAGI** menjalankan retry checkpoint dan **KEMBALI KE MENU** membuka daftar chapter; dialog reaksi authored terjadi sebelum state ini, tetapi tidak ada “Gagal Bro”, teks mentah `alasan`, countdown, atau auto-retry.

## Sumber dan cakupan Chapter 1 matang

Sumber authoring Chapter 1 adalah `planstories/chapter1.json`, dengan judul kerja `Chapter 1 - Day 1 Murid SMA`. File ini tetap milik penulis: boleh diedit manual, tidak boleh ditimpa oleh generator, formatter yang mengubah struktur, atau hasil graph runtime. Adapter `src/story/chapter1Plan.ts` membacanya secara read-only, meratakan grup adegan bersarang, menerima ID tampilan yang berulang, membersihkan format dasar, dan memberi `runtimeKey` unik berdasarkan urutan. Compiler `src/story/chapter1.ts` kemudian membentuk graph typed, stage, ekspresi, pilihan, reaksi gagal, progress, dan ending.

Snapshot plan matang saat dokumentasi ini diperbarui menghasilkan:

- 31 segmen adegan terurut;
- 21 node pilihan dengan 73 opsi: 21 benar dan 52 salah;
- 343 node runtime yang seluruhnya terjangkau;
- 464 beat reaksi gagal authored setelah normalisasi;
- alur lokasi `kelas → kantin → kelas → koridor → langit sore/keluar sekolah`.

ID adegan manual boleh berulang; identitas runtime tidak memakai ID tampilan itu secara langsung. Contohnya entry saat ini adalah `p01_scene_1_b01`, sedangkan ending tetap `c1_end`. Setiap jawaban benar selalu disisipkan sebagai ucapan/aksi Wahyu sebelum beat berikutnya. Setiap jawaban salah menyisipkan jawaban pemain bila belum ada, memainkan seluruh `nextDialogBeforeGameOver`, lalu masuk ke Game Over stabil. `alasan` tetap metadata authoring dan tidak dibacakan sebagai pesan gagal.

Peran `Guru`, `Penjual`, dan `Murid-murid` dapat mempunyai nameplate/dialog tanpa portrait; enam karakter visual tetap Wahyu, Rehan, Vera, Febri, Lala, dan Sera. Compiler memilih varian ekspresi secara deterministik dari speaker, teks, cue, urutan adegan, dan ordinal beat. Normalisasi/copyedit runtime tidak boleh ditulis balik ke JSON manual.

### Normalisasi typo yang sudah diputuskan

Normalisasi berikut memperbaiki bahasa tanpa mengubah kejadian:

| Draft asli/masalah | Bentuk canon |
| --- | --- |
| `dikelas`, `kekelas`, `dibangku`, `disebelah`, `diseberang` | `di kelas`, `ke kelas`, `di bangku`, `di sebelah`, `di seberang` |
| `nomer` | `nomor` |
| `raka nama aku wahyu` | `Namaku Wahyu` atau gaya lisan `Nama aku Wahyu` — **Raka bukan karakter baru** |
| Narasi menyebut Febri, tetapi dialog pengenalan menyebut `Veya` | gunakan **Febri** — **Veya bukan karakter baru** |
| nama orang huruf kecil | `Wahyu`, `Rehan`, `Vera`, `Febri`, `Lala`, `Sera` |
| `daritadi` | `dari tadi` |
| `malu malu` | `malu-malu` |
| `gapeduli` | `nggak peduli` |
| quote/tanda baca yang tidak tertutup di adegan 4 | tutup dan pisahkan per pembicara/beat |

Pertahankan slang yang memang menunjukkan suara remaja (`gue`, `lu`, `kok`, `btw`, dan sebagainya) bila konteksnya sengaja. Yang dinormalisasi adalah typo, keterbacaan, kapitalisasi nama, dan konsistensi karakter—bukan seluruh dialog menjadi bahasa baku.

## Arsitektur aplikasi

MVP memakai Expo + React Native + TypeScript tanpa Expo Router. `App.tsx` menjadi entry/root state aplikasi dan merangkai layar secara langsung. Root dibungkus `SafeAreaProvider`/`SafeAreaView` dari `react-native-safe-area-context` karena Android memakai edge-to-edge.

Pembagian tanggung jawab:

```text
App.tsx             # Root aplikasi dan koordinasi state/screen MVP
src/
├── assets.ts       # Registry require() statis untuk background dan sprite
├── theme.ts        # Token warna dan bayangan bersama
├── screens/        # HomeScreen, ChapterSelectScreen, StoryScreen, dan EndingScreen
├── components/     # Stage, background hidup, panel dialog/choice/fail-result, top bar, button
├── system/         # Lifecycle immersive status/navigation bar Android
├── preloadChapterAssets.ts # Gate cache gambar sebelum StoryScreen dirender
├── story/          # Adapter plan, compiler graph, tipe, validasi, dan traversal
└── storage/
    ├── types.ts    # Schema save dan settings
    └── save.ts     # Validasi serta adapter AsyncStorage
```

Pemisahan yang harus dijaga:

- outline/copy sumber Chapter 1 berada di `planstories/chapter1.json`; adapter dan graph hasil kompilasi berada di `src/story/`, bukan ditanam sebagai rangkaian `if` panjang dalam komponen;
- screens merangkai state dan layout;
- components bersifat presentasional bila memungkinkan;
- `src/assets.ts` menghubungkan key cerita ke `require()` statis;
- persistence tidak mengetahui detail UI;
- jangan menambah Expo Router ke MVP hanya untuk berpindah antara state visual novel.

`LivingBackground` menerjemahkan `stage.transition` dan `stage.cameraMotion` menjadi crossfade/soft-fade dan gerakan kamera lembut (`ambient_drift`, `look_around`, `drift_left`, `drift_right`, atau `push_in`). Arahan itu dekoratif: tidak boleh mengubah state cerita. Jika `reduceMotion` aktif, renderer menghentikan gerak dan memakai tampilan statis.

`StoryScreen` tidak boleh dipasang sebelum gerbang gambar Chapter 1 selesai. Gerbang ini sengaja mempunyai dua tahap. `preloadChapter1Assets` memuat seluruh registry background, key art, dan varian sprite melalui `Asset.loadAsync` lalu mempertahankan referensinya sebagai cache file/disk. Setelah itu `ChapterImageWarmup` memasang satu `Image` React Native tersembunyi pada satu waktu dan baru maju setelah menerima `onLoad` native untuk set pembuka/first-use. Set decode awal saat ini berisi 12 modul: lima background Chapter 1 (`classroomTeacherDesk`, `classroomMorning`, `schoolCafeteria`, `schoolCorridor`, `afternoonSky`) serta tujuh portrait first-use (`wahyu/neutral_01`, `lala/shy_01`, `rehan/curious_02`, `rehan/friendly_03`, `wahyu/neutral_02`, `wahyu/shy_01`, dan `vera/cheerful_01`). Cara ini membuktikan bitmap lokasi dan portrait awal sudah melewati decode Android tanpa mencoba menahan seluruh sprite resolusi tinggi dalam RAM sekaligus; ekspresi lain tetap decode-gated oleh `CharacterStage` saat pertama dipakai.

Pergantian mimik setelah scene dimulai dilindungi lagi di `CharacterStage`: portrait terakhir yang berhasil dimuat tetap terlihat ketika varian berikutnya milik **karakter yang sama** sedang decode, lalu portrait baru hanya dipromosikan setelah `onLoad`. Jika identitas aktor berubah, portrait pembicara lama langsung dilepas agar choice tidak pernah mem-flash lawan bicara sebelum Wahyu muncul; varian Wahyu untuk choice sudah dicakup warmup native. Kegagalan decode melakukan retry terbatas. Start, Continue, dan Replay harus melewati gerbang yang sama agar polygon serta teks tidak muncul sendirian ketika karakter belum siap. Jika tahap awal gagal, tetap berada di chapter select dan izinkan pemain mencoba kembali.

Autosave dipicu oleh perubahan progres cerita yang bermakna. Implementasi memakai `saveRef`, antrean `saveQueueRef`, dan guard sesi `saveSessionRef` agar hasil `setSave`/timestamp tidak membentuk loop, write cepat tidak saling mendahului, dan write dari sesi lama tidak mencemari permainan baru. Saat menu dibuka pada sesi aktif, Continue memakai reducer in-memory agar tidak mundur ke save disk yang belum selesai ditulis. Pertahankan invariant tersebut ketika mengubah hook di `App.tsx`.

Audio mempunyai dua konteks BGM yang wajib tetap terpisah. `menu_sky_before_homeroom_v1.mp3` dipakai sejak aplikasi dibuka dan terus dipakai tanpa restart ketika berpindah dari Home ke daftar chapter. `school_day_full_band_v3.mp3` hanya dipakai pada Story dan Ending. `GameAudioController` melakukan fade-out singkat, menghentikan dan mengembalikan track lama ke awal, baru kemudian memulai fade-in track tujuan; kedua loop tidak boleh berbunyi bersamaan. Hook audio juga pause ketika aplikasi masuk background dan melanjutkan konteks terakhir ketika aktif kembali. Mute berlaku untuk kedua BGM dan efek ketik. Di web, autoplay awal tetap tunduk pada kebijakan browser; tap pertama di Home mencoba memulai menu BGM lagi dalam user gesture.

Kedua komposisi dibuat lokal dan deterministik tanpa sample/download. Lagu menu `Sky Before Homeroom` adalah form utuh 52 bar/2:10 pada 96 BPM dengan pad analog lembut, strings, bass, brushed percussion, shaker, dan airy sustained lead—tanpa piano, bell, atau pluck. Lagu gameplay `Open Sky Rush` adalah form utuh 68 bar/2:11 pada 124 BPM dengan gitar, bass, drum, strings, dan sax. Jangan membuat durasi palsu dengan mengulang potongan pendek. Regenerasi lagu menu melalui `python scripts/generate_menu_bgm.py`; regenerasi lagu gameplay melalui `python scripts/generate_active_band_bgm.py`.

### Save dan settings

Persistence tersedia di `src/storage/save.ts` dan `src/storage/types.ts`, menggunakan AsyncStorage dengan key `@first-love/save/v1` dan schema version `1`.

Data save memuat:

- `currentChapter` dan `currentNode`;
- checkpoint `{ chapterId, nodeId }` atau `null`;
- daftar chapter selesai;
- jumlah pilihan salah dengan key stabil;
- settings `hapticsEnabled` dan `reduceMotion`;
- `updatedAt`.

API yang tersedia adalah `createDefaultSave`, `createChapterRestartSave`, `isGameSave`, `loadGameSave`, `saveGame`, dan `clearGameSave`. `createChapterRestartSave` adalah reset terarah untuk satu chapter: gunakan daftar node chapter untuk membuang `wrongAttempts` yang tepat tanpa menghapus settings atau data chapter lain. `clearGameSave` adalah reset global dan tidak boleh dipakai untuk tombol mulai ulang chapter. Load yang corrupt atau versinya tidak didukung mengembalikan `null`; write divalidasi lebih dulu. Bila schema berubah, naikkan versi dan buat strategi migrasi—jangan membuat save lama crash.

`hasChapterProgress` adalah sumber label CTA chapter. Fungsi ini menganggap chapter dapat dilanjutkan hanya bila chapter sudah selesai, memiliki checkpoint, `currentNode` sudah bukan entry, atau mempunyai wrong-attempt milik node chapter tersebut. Objek save yang hanya menyimpan settings/default entry tetap menghasilkan **MULAI**, bukan **LANJUTKAN**. Reset dari daftar chapter wajib memakai `createChapterRestartSave(..., { preserveActiveChapter: true })`, diantrekan setelah write lama agar reset menjadi write terakhir, lalu tetap berada pada `ChapterSelectScreen`.

ID canon yang dipakai story dan default storage saat ini adalah chapter `chapter_1` dengan entry `p01_scene_1_b01`. ID berikutnya dihasilkan deterministik dari `runtimeKey` plan dan suffix beat/choice/answer, sedangkan ending tetap `c1_end`. Jangan mengganti algoritme ID hanya untuk merapikan nama; save mengandalkannya. Jika ID terpaksa berubah setelah build dibagikan, naikkan schema atau buat migrasi/mapping eksplisit.

## Menambah chapter atau dialog

1. Untuk Chapter 1, edit hanya outline manual `planstories/chapter1.json`; baca `src/story/chapter1Plan.ts`, `src/story/chapter1.ts`, dan `ingame.md` sebelum mengubah struktur key.
2. Pertahankan JSON valid. `adegan` boleh mengandung grup array bersarang dan ID tampilan boleh berulang; urutan setelah flatten menentukan prefix `pNN`, jadi menyisipkan/memindahkan adegan mengubah ID save seluruh node sesudahnya.
3. Pisahkan pembicara dalam `dialog` memakai paragraf kosong dan prefix yang dikenali: `Wahyu/Kamu`, `Rehan`, `Vera`, `Febri`, `Lala`, `Sera`, `Guru`, `Penjual`, atau `Murid-murid`.
4. Isi setiap `pilihan` dengan teks, tepat satu `benar: true` per node pilihan, `alasan` untuk metadata gagal, serta `nextDialogBeforeGameOver` lengkap bagi opsi salah.
5. Jangan menomori copy runtime secara manual; compiler membersihkan prefix nomor pilihan, menormalisasi copy ringan, memecah narasi panjang yang diarahkan, dan menyisipkan jawaban Wahyu bila perlu.
6. Arah lokasi/background tetap dikompilasi di `src/story/chapter1.ts`; bila struktur lokasi plan berubah, perbarui mapping `visualForScene`, entry lokasi, motion, serta test checkpoint secara sadar.
7. Bila speaker visual membutuhkan emosi baru, buat varian konsisten, tambahkan type dan registry statis, lalu audit aset; peran eksternal tetap tanpa portrait kecuali desain sengaja berubah.
8. Jalankan validator graph, test seluruh jalur benar/salah, retry per lokasi, resume save, dan ending. Jangan hanya menguji happy path.
9. Jangan menulis hasil normalisasi compiler kembali ke plan secara otomatis; `planstories/chapter1.json` tetap sumber manual penulis.
10. Jangan melanjutkan kisah nyata melewati materi penulis. Placeholder teknis tidak otomatis menjadi canon.

Saat menambah dialog, pilih ekspresi berdasarkan subteks, bukan hanya kata emosi. Dua kalimat “ceria” yang berurutan sebaiknya dapat memakai `cheerful_01` lalu `cheerful_02`, tetapi pilihan itu harus stabil selama pemain berada pada beat tersebut.

Schema runtime memakai union berdasarkan `kind`: `narration`, `dialogue`, `choice`, dan `end`. Setiap node membawa `stage` dan `progress`. `stage` menentukan `backgroundId`, `locationId` semantik, daftar actor, posisi, varian ekspresi konkret, fokus/layer opsional, transisi, serta motion kamera. Reducer memindahkan choice benar langsung ke node `next`; `reaction` milik choice benar hanya metadata kompatibilitas dan tidak menghasilkan kartu sukses. Choice gagal mempunyai fallback `feedback`/`reaction.text` serta urutan `reaction.beats`; state `choice_result` memajukan beat itu dengan guard node/fase, baru menjadi Game Over manual sesudah beat terakhir.

Rancangan manual Chapter 1 tersedia di `planstories/chapter1.json`. File tersebut milik penulis dan boleh diubah sebagai outline; jangan menjalankan generator atau menimpanya dari graph runtime. Karena adapter mengimpor JSON itu langsung, perubahan valid akan masuk melalui compiler pada build/Metro berikutnya. Perubahan schema, lokasi, aturan copyedit, atau ekspresi tetap harus diintegrasikan secara sadar ke adapter/compiler, lalu diverifikasi dengan `npm run validate:story` dan `npm run test:story-flow`.

## Menambah aset karakter atau background

1. Cocokkan character-key dengan tabel canon.
2. Untuk sprite, ikuti proses referensi ganda dan QA konsistensi wajah di atas; terapkan celana/rok abu-abu canon walaupun T-pose lama menunjukkan navy.
3. Simpan hasil final transparan ke folder karakter dengan nama `<emotion>_<NN>.png`.
4. Samakan canvas, crop bust/upper-body, anchor mata, dan baseline dengan sprite karakter yang sudah ada. Optimalkan ukuran tanpa merusak alpha; jangan memakai framing full-body di layar story.
5. Tambahkan `require()` statis ke `src/assets.ts`.
6. Hubungkan key aset dari node cerita; jangan memasukkan path mentah ke copy dialog.
7. Uji perpindahan antar-varian di perangkat portrait untuk memastikan tidak ada lompatan ukuran/posisi.
8. Untuk background, gunakan ilustrasi sekolah bergaya anime dalam orientasi portrait, sisakan ruang aman untuk sprite/dialogue box, dan hindari teks/logo acak hasil generasi. Jangan menerapkan filter sepia, tekstur kertas, atau treatment nostalgia/hangat sebagai identitas visual utama.
9. Pastikan hanya aset final di `assets/generated/` yang dipakai runtime. File prompt, chroma, contact sheet, dan referensi tetap di luar bundle.

Jangan menambahkan aset audio, font, foto, atau materi pihak ketiga tanpa hak penggunaan yang jelas. Aset audio aktif saat ini dibuat sendiri secara deterministik; bila menambah atau menggantinya, gunakan karya buatan sendiri, generated yang boleh dipakai, atau berlisensi sesuai distribusi aplikasi.

## Menjalankan proyek (Expo SDK 54)

Versi target proyek adalah Expo SDK 54 dengan React Native + TypeScript. Jalankan perintah dari root proyek, bukan dari folder referensi aset atau folder scaffold sementara.

```bash
npm install
npm run start
```

Untuk development client Android yang sudah terpasang sebagai APK, gunakan cache bersih dari root proyek:

```bash
npm run start:dev -- --clear
```

Jika ponsel tidak satu jaringan dengan komputer, gunakan tunnel:

```bash
npm run start:dev -- --tunnel --clear
```

Tunggu Metro siap, tutup paksa aplikasi lama di ponsel, lalu buka development client **First Love** dari `dist/android-dev/first-love-dev-arm64-v0.1.0.apk` dan pilih server/QR Metro yang baru. APK ini memakai package `com.ryudev.firstlove`; seluruh APK development sebelum rename hanya artefak historis dan tidak boleh dipakai untuk QA. Development client tetap membutuhkan Metro aktif saat gameplay dijalankan; ia tidak membekukan `index.android.bundle` maupun PNG gameplay di dalam APK. SHA-256 APK terbaru: `449187c50ee6e3dab2b0179cf7267472949d87c59abb5763822113e0a3febce1`.

### Kapan APK perlu dibangun ulang

Build rename menyeluruh **First Love** sudah selesai pada 15 Agustus 2026. Development APK arm64 terbaru memakai nama aplikasi First Love, slug `first-love`, package `com.ryudev.firstlove`, dan scheme native baru. Setelah APK tersebut terpasang, revisi JS/TS atau aset berikutnya cukup dimuat melalui Metro dengan `npm run start:dev -- --clear` selama konfigurasi native tidak berubah lagi.

Build ulang development APK hanya bila salah satu hal berikut berubah:

- menambah, menghapus, atau mengganti versi package yang mempunyai kode native;
- mengubah plugin/config native di `app.json`, permission, package ID, SDK/React Native, `newArchEnabled`, ABI, atau konfigurasi Android;
- ingin melihat perubahan ikon/splash native yang tertanam saat instalasi;
- ingin menghasilkan APK preview/release mandiri atau offline yang menyertakan bundle dan aset final.

Perubahan pada `.ts`/`.tsx`, data cerita, styling/layout, preload logic JS, serta PNG/audio lokal yang sudah masuk registry statis tidak memerlukan reinstall development client. Jika tampilan lama masih muncul, masalahnya adalah koneksi atau cache Metro: hentikan Metro lama, jalankan perintah `--clear` di atas, lalu tutup paksa dan buka kembali aplikasi.

Target lain:

```bash
npm run android
npm run ios
npm run web
```

`ios` memerlukan macOS/Xcode. Untuk perangkat fisik yang kompatibel, jalankan `npm run start` lalu buka melalui Expo Go sesuai petunjuk QR. Jika cache development client Android bermasalah:

```bash
npm run start:dev -- --clear
```

Pemeriksaan sebelum handoff/release:

```bash
npm run typecheck
npm run validate:story
npm run test:story-flow
npm run test:save-restart
npm run audit:uniforms
npx expo-doctor
```

`validate:story` memeriksa graph Chapter 1 melalui `scripts/validate-story.ts` dan harus dijalankan setelah mengubah plan, compiler, node, atau choice. Script mencetak issue dan keluar nonzero bila graph invalid. `test:story-flow` menelusuri seluruh rute benar sampai ending dan seluruh 52 cabang gagal, termasuk urutan reaction beat, Game Over stabil, dan retry.

`audit:uniforms` memeriksa tepat 41 PNG runtime berformat RGBA dengan sudut transparan. Tiga puluh sprite gameplay awal dibandingkan dengan snapshot navy di `tmp/uniform-navy-backup-20260814/`: canvas dan alpha harus sama, 44% bagian atas harus identik, serta perubahan bawahan harus cukup luas dan tetap netral abu-abu. Sembilan varian baru tidak mempunyai snapshot; script memvalidasi nama yang diharapkan, canvas per karakter, RGBA, sudut transparan, keberadaan region bawahan abu-abu, dan membatasi pixel navy. Dua key art Home tetap termasuk set snapshot awal.

`npm run test:save-restart` memeriksa bahwa reset terarah mengembalikan Chapter 1 ke entry, membuang completion/checkpoint/attempt Chapter 1, tetapi mempertahankan settings dan progres chapter lain. Secara UI, jalur ini baru boleh dipanggil setelah warning dikonfirmasi dan tidak boleh menavigasi keluar dari daftar chapter.

Gunakan `npx expo install <package>` saat menambah dependency yang terkait React Native/Expo agar versinya cocok dengan SDK 54. Hindari Expo CLI global lama dan jangan menjalankan upgrade/fix paksa tanpa memeriksa kompatibilitas.

## Definition of done untuk satu scene

Satu scene baru belum selesai sampai:

- semua node dan target choice valid;
- jalur benar, seluruh jalur gagal, dan retry telah diuji;
- setiap speaker/beat mempunyai ekspresi yang sesuai;
- pilihan benar langsung melanjutkan beat cerita tanpa UI konfirmasi sukses, sedangkan pilihan salah memainkan semua reaction beat authored lalu berhenti pada **MOMEN INI BERAKHIR** dengan tombol retry dan kembali ke menu tanpa alasan mentah atau perpindahan otomatis;
- varian tidak berubah acak saat re-render;
- sprite lolos perbandingan identitas dengan model dan sprite netral;
- karakter tampil sebagai bust/upper-body dan background memiliki gaya sekolah anime yang konsisten;
- teks terbaca di layar kecil dan tidak tertutup safe area;
- resume dari save/checkpoint masuk ke node yang benar;
- tidak ada import dari folder referensi;
- copy telah dinormalisasi tanpa mengubah fakta cerita;
- perubahan canon dan status aset tercatat di README.

## Status saat ini — 16 Agustus 2026

Sudah tersedia di workspace saat panduan ini ditulis:

- bahan referensi T-pose untuk tujuh karakter;
- tujuh gambar referensi UI yang wajib diperlakukan hanya sebagai referensi;
- enam background runtime terdaftar: dua aset sekolah awal serta empat latar Chapter 1 matang (`classroom-teacher-desk-anime-day-v1.png`, `school-cafeteria-anime-day-v1.png`, `school-corridor-anime-day-v1.png`, dan `afternoon-sky-anime-v1.png`);
- ikon aplikasi generated;
- registry background/sprite statis di `src/assets.ts`;
- dua key art opening full-body konsisten (`home/wahyu_full.png` dan `home/lala_full.png`) dipulihkan dari key art lama yang disetujui, lalu direcolor deterministik hanya pada celana/rok; keduanya mempunyai tubuh dan sepatu utuh, sementara wajah, rambut, kemeja, pose, alpha, dasi navy, sepatu hitam, serta kaus kaki navy Lala tetap identik dengan sumber;
- 39 sprite transparan untuk Wahyu, Rehan, Vera, Lala, Febri, dan Sera: 30 sprite awal hasil recolor ter-mask plus sembilan varian baru (`wahyu/warm_01`, `rehan/sleepy_01`, `febri/cheerful_01`, `febri/teasing_01`, `febri/surprised_01`, `lala/annoyed_01`, `lala/warm_01`, `sera/friendly_01`, dan `sera/teasing_01`);
- total 41 aset karakter runtime mengikuti canon bawahan abu-abu: 39 sprite gameplay dan dua key art Home. Snapshot navy berisi 32 aset awal untuk audit/rollback lokal; sembilan varian baru diaudit tanpa pasangan backup;
- persistence save/settings tervalidasi di `src/storage/`;
- aplikasi Expo SDK 54 dengan entry `App.tsx` dan alur `Home → Daftar Chapter → Story`; tombol Mulai/Lanjutkan pada home membuka `ChapterSelectScreen`, dan tombol kembali dari story juga menuju daftar chapter;
- kartu Chapter 1 memakai thumbnail 16:9 yang mengisi frame, tombol utama **MULAI** bila tidak ada progres nyata dan **LANJUTKAN** bila `hasChapterProgress` mendeteksi progres. Ikon restart bundar di kanan header membuka warning **MULAI ULANG CHAPTER 1?**; **YA, HAPUS** mengembalikan pointer ke `p01_scene_1_b01`, membuang checkpoint/completion/wrong-attempt Chapter 1, mempertahankan settings/data chapter lain, dan tetap berada di daftar chapter;
- Home memakai `homeSprites.wahyu` dan `homeSprites.lala`, dua key-art transparan khusus full-body dengan komposisi opening yang disetujui: Wahyu di kiri dan terpotong alami oleh tepi layar, sedangkan Lala berada di kanan pada tinggi visual yang seimbang. Kaki dan sepatu tetap lengkap; bagian bawah keduanya sengaja diteruskan ke belakang CTA foreground, sehingga tombol menutupi kaki secara alami tanpa membuat karakter seolah berdiri di atas tombol. Render satu `Image` per karakter pada rasio native dengan `resizeMethod="scale"` dan `fadeDuration={0}`; jangan mengembalikan `scaleX`/`scaleY`, rotasi runtime, salinan outline tint, atau panel `castHalo`. Footer status `CERITA BARU`/progres tetap dihapus;
- state UI telah diselaraskan dengan struktur rancangan: home dengan duo karakter/logo/tombol tunggal; chapter berupa satu kartu sinopsis; narasi upper-middle; dialogue cream dengan name tab; choice berupa tiga-empat bar biru; dan Game Over statis **MOMEN INI BERAKHIR** dengan dua tombol aksi;
- `CharacterStage` menampilkan polygon enam sisi dan sprite dalam viewport bust/upper-body yang diukur dari referensi 390x844: polygon sekitar 80% lebar, bust sekitar 48-50% lebar, Wahyu di kiri, lawan bicara di kanan, serta seam bawah menempel tipis pada panel. Choice menggunakan presentasi/geometri dialog yang sama dan tetap menampilkan Wahyu di kiri;
- background tetap hidup melalui transisi dan gerakan kamera ringan yang menghormati `reduceMotion`; `LivingBackground` mempertahankan `sceneKey` yang stabil selama background/motion/transisi tidak berubah agar animasi tidak restart atau berkedip pada setiap pergantian baris dialog;
- dialog/narasi memakai typewriter per karakter tanpa scroll; teks panjang dipaginasi, tap layar mengungkap halaman seketika lalu berpindah halaman/beat pada tap berikutnya; timer karakter lama kini diinvalidasi sinkron agar tick audio tidak hidup lagi setelah reveal/selesai;
- dialog/narasi memakai pengukuran wrapping aktual melalui `onTextLayout`: maksimal empat baris dialog dan lima baris narasi pada panel tinggi; pusat panel narasi berada sekitar 42% dari atas viewport, dan hasil QA 360x640, 360x800, serta 390x844 tidak menunjukkan teks terpotong;
- Wahyu ditempatkan di kiri bersama name-tab/tail kiri, lawan bicara di kanan, dan seluruh choice menampilkan Wahyu di kiri dengan ukuran/anchor yang sama seperti dialog biasa;
- `TopBar` tetap mounted sepanjang fase `reading`, dibungkus `memo`, dan tidak bergantung pada readiness portrait; body header memakai warna solid tanpa gradient/elevation/shadow kotak, tombol kembali dipisahkan dari body/progress bar dengan margin yang jelas, dan visual tombol statis dipisah dari hit target. Pergantian dialog, ekspresi, atau choice tidak boleh membuat header menghilang satu frame. Readiness portrait memakai signature visual aktor, bukan ID node, sehingga beat berurutan yang memakai aset sama juga tidak mengedipkan panel/portrait;
- fullscreen Android memakai status bar hidden dan navigation bar hidden/overlay-swipe, dengan runtime guard saat aplikasi aktif kembali;
- sebelum chapter ditampilkan, seluruh file gambar Chapter 1 masuk cache disk, set pembuka melewati decode native `Image.onLoad` secara berurutan, dan audio melewati preload; pergantian ekspresi mempertahankan portrait lama hanya untuk karakter yang sama sampai source baru `onLoad`, sedangkan pergantian identitas langsung melepas pembicara lama dan mengandalkan warmup/gate portrait tujuan;
- audio runtime memakai `expo-audio` dan efek ketik orisinal `typing_tick.wav`; Home serta daftar chapter memakai BGM menu `active/menu_sky_before_homeroom_v1.mp3` (`Sky Before Homeroom`, 52 bar/2:10, 96 BPM, tanpa piano/pluck), sedangkan Story serta Ending memakai `active/school_day_full_band_v3.mp3` (`Open Sky Rush`, 68 bar/2:11, 124 BPM); perpindahan memakai fade-to-silence lalu fade-in tanpa loop bertumpuk, dan lifecycle aplikasi pause/resume track sesuai konteks terakhir;
- aktor non-pembicara disembunyikan pada dialogue; seluruh 21 choice Chapter 1 menampilkan Wahyu di kiri dan tidak mewarisi pembicara terakhir; narasi dan Game Over akhir tidak menampilkan karakter acak, sedangkan reaction beat menampilkan speaker visual aktif;
- pilihan benar diproses reducer sebagai satu transaksi dan masuk ke node jawaban Wahyu tanpa success state/card; pilihan salah memainkan `reaction.beats` secara berurutan dengan typewriter dan ekspresi normal, lalu membuka fail overlay statis tanpa merender `feedback`/`alasan` mentah;
- fail overlay akhir hanya menampilkan **MOMEN INI BERAKHIR**, **COBA LAGI**, dan **KEMBALI KE MENU**. Tidak ada fase “Gagal Bro”, alasan mentah, timeout, countdown, atau retry otomatis. **COBA LAGI** memanggil retry checkpoint, sedangkan **KEMBALI KE MENU** membuka daftar chapter. Checkpoint menggunakan `stage.locationId ?? backgroundId`, sehingga shot meja guru dan kelas utama tetap satu checkpoint, sementara kelas, kantin, koridor, dan keluar sekolah menjadi titik lokasi terpisah;
- model data cerita di `src/story/types.ts`;
- outline Chapter 1 matang di `planstories/chapter1.json`, adapter read-only di `src/story/chapter1Plan.ts`, dan compiler graph di `src/story/chapter1.ts`: 31 segmen, 343 node runtime, 21 choice-node, dan 73 opsi (21 benar + 52 gagal);
- engine traversal/retry/restore di `src/story/engine.ts` dan validator graph di `src/story/validate.ts`;
- validasi langsung graph menghasilkan 343/343 node terjangkau tanpa issue; `npm run test:story-flow` melewati 21 jawaban benar, 52 alur gagal/retry, dan 464 reaction beat authored hingga status completed;
- setelah compiler plan, perluasan graph, checkpoint semantik, dan state reaction terbaru, `npm run typecheck`, `npm run validate:story`, serta `npm run test:story-flow` lulus;
- `npx expo-doctor` terbaru lulus 17/17 pemeriksaan setelah penambahan `expo-navigation-bar`;
- `npm run test:save-restart` lulus dan memverifikasi reset chapter tidak menjadi reset profil global; warning UI dan invariant tetap berada di daftar chapter menjadi bagian QA interaksi;
- smoke test browser headless sebelum perluasan cerita telah memverifikasi landing, reset modal, thumbnail, narasi, geometri dialog/choice, Game Over manual, dan viewport kecil. Setelah compiler Chapter 1 matang, locator serta smoke pilihan gagal harus diperbarui agar mengetuk seluruh reaction beat sebelum menunggu Game Over; hasil lama tidak boleh dianggap bukti QA untuk graph 343 node;
- seluruh native shell sebelum rename kini hanya menjadi artefak historis. Branding menyeluruh **First Love** memakai slug `first-love`, package Android/iOS `com.ryudev.firstlove`, nama package npm `first-love`, dan key save `@first-love/save/v1`;
- development APK arm64 First Love berhasil dibangun bersih di VPS dalam 7m38s dan tersimpan di `dist/android-dev/first-love-dev-arm64-v0.1.0.apk`. `aapt` memverifikasi package `com.ryudev.firstlove`, ZIP integrity bersih, ukuran 65.252.286 byte, dan SHA-256 `449187c50ee6e3dab2b0179cf7267472949d87c59abb5763822113e0a3febce1`; log lengkap ada di `dist/android-dev/vps-build-20260815-005437-first-love.log`;
- `.gitignore` mengecualikan dependency, cache Expo/native, build/APK, export web, QA artifacts, temp, secret, IDE state, serta folder referensi; source, `planstories/`, dan seluruh aset runtime `assets/generated/` tetap dapat dipush;
- paket deployment preview web, Nginx vhost, helper SSH key-only, dan helper password-interaktif tersedia di `deploy/`, `scripts/deploy-web-preview.ps1`, serta `scripts/deploy-web-preview-password.ps1`;
- development client Android arm64 sebelumnya berhasil dibangun di VPS pada 13 Agustus 2026, tetapi hash/build itu kini hanya arsip historis dan bukan binary QA terbaru;
- VPS build memakai SSH key-only dengan Node 22.23.2, OpenJDK 17, Android Platform/Build Tools 36, NDK 27.1.12297006, serta CMake 3.22.1; toolchain dipertahankan agar build berikutnya dapat memanfaatkan cache Gradle/SDK.

Status varian ekspresi: konvensi runtime memakai nomor `_01`, `_02`, dan `_03`. Selain set awal, Chapter 1 matang menambah `wahyu/warm_01`, `rehan/sleepy_01`, `febri/cheerful_01`, `febri/teasing_01`, `febri/surprised_01`, `lala/annoyed_01`, `lala/warm_01`, `sera/friendly_01`, dan `sera/teasing_01`. Compiler memilih ekspresi secara deterministik berdasarkan subteks/cue dan merotasi varian acting yang tersedia; wajah, rambut, seragam, baseline, serta canvas tetap dikunci ke anchor masing-masing.

### Pekerjaan yang masih perlu diteruskan

- konfirmasi eksplisit pemetaan `Yeonala/Yeo → Lala`;
- ulangi QA native di perangkat fisik memakai development APK **First Love** terbaru dan Metro `--clear` untuk fullscreen sistem, preload cold-start, semua choice, fail/retry, kembali ke chapter, continue, dan ending; setelah build rename ini, build berikutnya hanya dibutuhkan bila ada perubahan native atau ketika membuat artefak preview/release mandiri;
- tambahkan UI settings bila fitur itu dilanjutkan; schema sudah menyimpan `reduceMotion` dan `hapticsEnabled`, tetapi belum ada layar pengaturan dan haptics belum dipanggil;
- tampilkan statistik `wrongAttempts` di UI bila nanti dibutuhkan; gameplay sudah menambah counter per ID pilihan gagal, tetapi belum menampilkannya;
- tambah varian lanjutan hanya ketika frekuensi beat menunjukkan sprite tertentu terlalu berulang; Febri dan Sera kini sudah mempunyai varian fokus dasar untuk Chapter 1 matang;
- ulangi QA side-by-side ketika menambah/mengganti sprite untuk mendeteksi face drift, warna seragam, transparansi, crop bust/upper-body, dan perubahan anchor pada ukuran layar berbeda;
- tambah background/ilustrasi hanya ketika dibutuhkan scene;
- verifikasi reference folders benar-benar dikecualikan dari source upload dan artefak release;
- uji Android/perangkat fisik pada beberapa skala font, khususnya status/navigation bar OEM, retry, dan resume;
- sebelum release berikutnya, ambil screenshot dari APK baru untuk membandingkan geometri polygon/bust/dialog/choice terbaru side-by-side dengan referensi, lalu ulangi `expo-doctor` dan build Android dari snapshot final;
- lanjutkan cerita melewati akhir 31 segmen plan hanya setelah penulis memberi materi berikutnya;
- dengarkan serta verifikasi loop menu dan gameplay di perangkat nyata, termasuk transisi Home/Chapter ↔ Story/Ending, mute, dan background/resume; jika aransemen direvisi, render keseluruhan form melalui script generator masing-masing, bukan memperpanjang potongan pendek;

Saat pekerjaan di atas berubah, perbarui status dengan bukti yang nyata. Jangan menandai fitur selesai hanya karena folder, type, atau placeholder sudah ada.
