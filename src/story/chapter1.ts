import type {
  CharacterDefinition,
  CharacterEmotionVariants,
  CharacterId,
  StageActor,
  StageDirection,
  StagePosition,
  StoryChapter,
  StoryNode,
  StoryProgress,
} from './types';

export const chapter1NodeIds = [
  'c1_s1_narration',
  'c1_s1_rehan_01',
  'c1_s1_choice',
  'c1_s2_narration',
  'c1_s2_rehan_01',
  'c1_s2_wahyu_01',
  'c1_s2_rehan_02',
  'c1_s2_rehan_03',
  'c1_s2_choice',
  'c1_s3_narration',
  'c1_s3_vera_01',
  'c1_s3_wahyu_01',
  'c1_s3_vera_02',
  'c1_s3_vera_03',
  'c1_s3_choice',
  'c1_s4_wahyu_01',
  'c1_s4_vera_01',
  'c1_s4_wahyu_02',
  'c1_s4_vera_02',
  'c1_s4_vera_03',
  'c1_s4_choice',
  'c1_s5_narration',
  'c1_s5_vera_01',
  'c1_s5_lala_01',
  'c1_s5_lala_02',
  'c1_s5_vera_02',
  'c1_s5_choice',
  'c1_end',
] as const;

export type Chapter1NodeId = (typeof chapter1NodeIds)[number];

export const CHAPTER_1_ENTRY_NODE_ID: Chapter1NodeId = 'c1_s1_narration';

const cast = {
  wahyu: {
    id: 'wahyu',
    displayName: 'Wahyu',
    modelId: 'yuu',
    modelNames: ['Yuu'],
    referenceAsset: 'assets/t pose models/yuu as wahyu mc.png',
  },
  rehan: {
    id: 'rehan',
    displayName: 'Rehan',
    modelId: 'galang',
    modelNames: ['Galang'],
    referenceAsset: 'assets/t pose models/galang as rehan.png',
  },
  vera: {
    id: 'vera',
    displayName: 'Vera',
    modelId: 'ayu_yuna',
    modelNames: ['Ayu', 'Yuna'],
    referenceAsset: 'assets/t pose models/ayu as vera.png',
  },
  febri: {
    id: 'febri',
    displayName: 'Febri',
    modelId: 'yusna',
    modelNames: ['Yusna'],
    referenceAsset: 'assets/t pose models/yusna as febri.png',
  },
  lala: {
    id: 'lala',
    displayName: 'Lala',
    modelId: 'yeonala_yeo',
    modelNames: ['Yeonala', 'Yeo'],
    referenceAsset: 'assets/t pose models/yeonala as yeo.png',
  },
  sera: {
    id: 'sera',
    displayName: 'Sera',
    modelId: 'sekar',
    modelNames: ['Sekar'],
    referenceAsset: 'assets/t pose models/sekar as sera.png',
  },
} as const satisfies Readonly<Record<CharacterId, CharacterDefinition>>;

function actor<Id extends CharacterId>(
  characterId: Id,
  position: StagePosition,
  emotionVariant: CharacterEmotionVariants[Id],
  focus = false,
  layer = 0,
): StageActor {
  return { characterId, position, emotionVariant, focus, layer } as StageActor;
}

function classroom(
  actors: readonly StageActor[],
  transition: StageDirection['transition'] = 'crossfade',
  cameraMotion: StageDirection['cameraMotion'] = 'still',
): StageDirection {
  return { backgroundId: 'classroom_morning', actors, transition, cameraMotion };
}

const sceneLabels = {
  1: 'Bangku Nomor Dua dari Belakang',
  2: 'Kenalan Pertama',
  3: 'Empat Nama Baru',
  4: 'Tatapan dari Bangku Depan',
  5: 'Pandangan yang Bertemu',
} as const;

function progress(
  sceneIndex: 1 | 2 | 3 | 4 | 5,
  beatIndex: number,
  beatCount: number,
): StoryProgress {
  return {
    chapterIndex: 1,
    chapterCount: 1,
    sceneIndex,
    sceneCount: 5,
    beatIndex,
    beatCount,
    sceneLabel: sceneLabels[sceneIndex],
  };
}

const nodes = {
  c1_s1_narration: {
    id: 'c1_s1_narration',
    kind: 'narration',
    text:
      'Setelah dua tahun belajar dari rumah karena pandemi COVID-19, akhirnya kamu kembali ke sekolah untuk memulai tahun ajaran baru. Di hari pertama ini kamu gugup; tidak ada satu pun wajah yang kamu kenal di kelas baru. Kamu memilih bangku nomor dua dari belakang dan duduk sendirian. Tak lama kemudian, seorang anak laki-laki datang menghampiri.',
    next: 'c1_s1_rehan_01',
    stage: classroom([], 'soft_fade', 'look_around'),
    progress: progress(1, 1, 3),
  },
  c1_s1_rehan_01: {
    id: 'c1_s1_rehan_01',
    kind: 'dialogue',
    speakerId: 'rehan',
    text: 'Eh, bangku di sebelahmu kosong, nih? Boleh duduk sini?',
    next: 'c1_s1_choice',
    stage: classroom([actor('rehan', 'center', 'curious_02', true)]),
    progress: progress(1, 2, 3),
  },
  c1_s1_choice: {
    id: 'c1_s1_choice',
    kind: 'choice',
    prompt: 'Apa jawabanmu untuk Rehan?',
    choices: [
      {
        id: 's1_allow',
        text: 'Kosong kok, Mas. Duduk saja.',
        outcome: 'correct',
        next: 'c1_s2_narration',
        reaction: {
          text: 'Rehan tersenyum lega lalu menarik kursi di sebelahmu.',
          stage: classroom([actor('rehan', 'center', 'friendly_03', true)]),
        },
      },
      {
        id: 's1_sarcastic',
        text: "Balas sinis: 'Lu siapa sih?'",
        outcome: 'fail',
        feedback: 'Kamu memberi kesan sombong. Gagal bro.',
        reaction: {
          text: 'Senyum Rehan langsung menghilang. Suasana jadi canggung.',
          stage: classroom([actor('rehan', 'center', 'awkward_02', true)]),
        },
      },
      {
        id: 's1_alone',
        text: 'Gue pengin duduk sendiri.',
        outcome: 'fail',
        feedback: 'Introvert kelas kakap. Gagal bro.',
        reaction: {
          text: 'Rehan mengangguk kecil dan mencari bangku lain.',
          stage: classroom([actor('rehan', 'right', 'awkward_01', true)]),
        },
      },
    ],
    stage: classroom([actor('wahyu', 'left', 'neutral_02', true)]),
    progress: progress(1, 3, 3),
  },

  c1_s2_narration: {
    id: 'c1_s2_narration',
    kind: 'narration',
    text: 'Setelah kamu mempersilakannya duduk, dia menoleh dan mulai mengajakmu bicara.',
    next: 'c1_s2_rehan_01',
    stage: classroom([actor('rehan', 'center', 'friendly_03')]),
    progress: progress(2, 1, 6),
  },
  c1_s2_rehan_01: {
    id: 'c1_s2_rehan_01',
    kind: 'dialogue',
    speakerId: 'rehan',
    text: 'Eh, kenalin, namaku Rehan. Siapa namamu? Boleh kenalan, nggak?',
    next: 'c1_s2_wahyu_01',
    stage: classroom([actor('rehan', 'center', 'friendly_01', true)]),
    progress: progress(2, 2, 6),
  },
  c1_s2_wahyu_01: {
    id: 'c1_s2_wahyu_01',
    kind: 'dialogue',
    speakerId: 'wahyu',
    text: 'Oh iyaa, salam kenal, Rehan. Nama aku Wahyu.',
    next: 'c1_s2_rehan_02',
    stage: classroom([actor('wahyu', 'center', 'neutral_02', true)]),
    progress: progress(2, 3, 6),
  },
  c1_s2_rehan_02: {
    id: 'c1_s2_rehan_02',
    kind: 'dialogue',
    speakerId: 'rehan',
    text: 'Okeyy, salam kenal ya, Wahyu.',
    next: 'c1_s2_rehan_03',
    stage: classroom([actor('rehan', 'center', 'friendly_03', true)]),
    progress: progress(2, 4, 6),
  },
  c1_s2_rehan_03: {
    id: 'c1_s2_rehan_03',
    kind: 'dialogue',
    speakerId: 'rehan',
    text: 'Btw, kamu kok duduk sendiri? Udah kenal sama teman-teman sekelas, nggak?',
    next: 'c1_s2_choice',
    stage: classroom([actor('rehan', 'center', 'curious_01', true)]),
    progress: progress(2, 5, 6),
  },
  c1_s2_choice: {
    id: 'c1_s2_choice',
    kind: 'choice',
    prompt: 'Kamu menjawab...',
    choices: [
      {
        id: 's2_honest',
        text: 'Iya, aku belum ada kenalan dan teman di sini.',
        outcome: 'correct',
        next: 'c1_s3_narration',
        reaction: {
          text: 'Rehan mengangguk ramah, seolah bilang kamu tidak perlu sendirian lagi.',
          stage: classroom([actor('rehan', 'center', 'friendly_01', true)]),
        },
      },
      {
        id: 's2_headset',
        text: 'Langsung cuek dan pasang headset.',
        outcome: 'fail',
        feedback: 'Kamu dianggap sombong. Gagal bro.',
        reaction: {
          text: 'Rehan terdiam, lalu pelan-pelan memalingkan wajah.',
          stage: classroom([actor('rehan', 'right', 'awkward_01', true)]),
        },
      },
      {
        id: 's2_harsh',
        text: "Balas ketus: 'Biarin aja napa, gue suka sendiri.'",
        outcome: 'fail',
        feedback: 'Wah, kamu malah makin dicap sok keras. Gagal bro.',
        reaction: {
          text: 'Rehan mengangkat alis. Obrolan pertama kalian berhenti di situ.',
          stage: classroom([actor('rehan', 'center', 'curious_02', true)]),
        },
      },
    ],
    stage: classroom([actor('wahyu', 'left', 'neutral_02', true)]),
    progress: progress(2, 6, 6),
  },

  c1_s3_narration: {
    id: 'c1_s3_narration',
    kind: 'narration',
    text: 'Ternyata Rehan anak yang ramah dan baik. Tak lama kemudian, empat anak perempuan datang dan memilih bangku di depan serta di sampingmu. Salah satu dari mereka bernama Vera; bersamanya ada Febri, Lala, dan Sera.',
    next: 'c1_s3_vera_01',
    stage: classroom(
      [
        actor('vera', 'far_left', 'cheerful_01'),
        actor('febri', 'left', 'friendly_01'),
        actor('lala', 'right', 'neutral_01'),
        actor('sera', 'far_right', 'neutral_01'),
      ],
      'soft_fade',
      'drift_left',
    ),
    progress: progress(3, 1, 6),
  },
  c1_s3_vera_01: {
    id: 'c1_s3_vera_01',
    kind: 'dialogue',
    speakerId: 'vera',
    text: 'Ooh, jadi nama kamu Wahyu, ya?',
    next: 'c1_s3_wahyu_01',
    stage: classroom([actor('vera', 'center', 'cheerful_03', true)]),
    progress: progress(3, 2, 6),
  },
  c1_s3_wahyu_01: {
    id: 'c1_s3_wahyu_01',
    kind: 'dialogue',
    speakerId: 'wahyu',
    text: 'Iyaa, Wahyu.',
    next: 'c1_s3_vera_02',
    stage: classroom([actor('wahyu', 'center', 'neutral_01', true)]),
    progress: progress(3, 3, 6),
  },
  c1_s3_vera_02: {
    id: 'c1_s3_vera_02',
    kind: 'dialogue',
    speakerId: 'vera',
    text: 'Eh iya, Wahyu, kenalin yang di sebelahku ini namanya Febri.',
    next: 'c1_s3_vera_03',
    stage: classroom([
      actor('vera', 'left', 'cheerful_01', true, 1),
      actor('febri', 'right', 'friendly_01'),
    ]),
    progress: progress(3, 4, 6),
  },
  c1_s3_vera_03: {
    id: 'c1_s3_vera_03',
    kind: 'dialogue',
    speakerId: 'vera',
    text: 'Yang di seberang kamu itu Lala, dan yang di samping Lala itu Sera.',
    next: 'c1_s3_choice',
    stage: classroom([
      actor('vera', 'far_left', 'cheerful_02', true, 1),
      actor('lala', 'center', 'neutral_02'),
      actor('sera', 'far_right', 'neutral_01'),
    ]),
    progress: progress(3, 5, 6),
  },
  c1_s3_choice: {
    id: 'c1_s3_choice',
    kind: 'choice',
    prompt: 'Bagaimana kamu menanggapi perkenalan mereka?',
    choices: [
      {
        id: 's3_compliment_lala',
        text: 'Yang namanya Lala cantik juga, ya.',
        outcome: 'fail',
        feedback: 'Kamu terlalu pede, Lala ilfeel. Gagal bro.',
        reaction: {
          text: 'Lala berkedip kaget lalu mengalihkan pandangan.',
          stage: classroom([actor('lala', 'center', 'shy_03', true)]),
        },
      },
      {
        id: 's3_memorize',
        text: 'Okee, bakal gue hafalin.',
        outcome: 'fail',
        feedback: 'Kamu terlalu kaku, mereka malah menganggapmu aneh. Gagal bro.',
        reaction: {
          text: 'Vera tersenyum tipis. Jawabanmu terdengar seperti sedang menghafal ujian.',
          stage: classroom([actor('vera', 'center', 'awkward_02', true)]),
        },
      },
      {
        id: 's3_dont_care',
        text: 'Oh, nggak peduli sih sebenarnya.',
        outcome: 'fail',
        feedback: 'Gitu banget sih, bro? Gagal bro.',
        reaction: {
          text: 'Keempatnya mendadak diam. Hangatnya perkenalan tadi lenyap.',
          stage: classroom([
            actor('vera', 'left', 'awkward_01', true),
            actor('lala', 'right', 'neutral_02'),
          ]),
        },
      },
      {
        id: 's3_ask_history',
        text: 'Kalian udah saling kenal, ya?',
        outcome: 'correct',
        next: 'c1_s4_wahyu_01',
        reaction: {
          text: 'Pertanyaanmu membuat Vera langsung bersemangat menjelaskan.',
          stage: classroom([actor('vera', 'center', 'cheerful_03', true)]),
        },
      },
    ],
    stage: classroom([actor('wahyu', 'left', 'neutral_01', true)]),
    progress: progress(3, 6, 6),
  },

  c1_s4_wahyu_01: {
    id: 'c1_s4_wahyu_01',
    kind: 'dialogue',
    speakerId: 'wahyu',
    text: 'Kalian udah saling kenal, ya? Padahal kan baru hari pertama masuk sekolah.',
    next: 'c1_s4_vera_01',
    stage: classroom([actor('wahyu', 'center', 'neutral_02', true)]),
    progress: progress(4, 1, 6),
  },
  c1_s4_vera_01: {
    id: 'c1_s4_vera_01',
    kind: 'dialogue',
    speakerId: 'vera',
    text: 'Iya nih, kita udah kenal dari lama kok—sejak ketemu di gerbang tadi sih, lebih tepatnya. Haha!',
    next: 'c1_s4_wahyu_02',
    stage: classroom([actor('vera', 'center', 'cheerful_03', true)]),
    progress: progress(4, 2, 6),
  },
  c1_s4_wahyu_02: {
    id: 'c1_s4_wahyu_02',
    kind: 'dialogue',
    speakerId: 'wahyu',
    text: 'Oh gitu, ya. Aku kira kalian udah kenal karena satu sekolah dulunya.',
    next: 'c1_s4_vera_02',
    stage: classroom([actor('wahyu', 'center', 'confused_01', true)]),
    progress: progress(4, 3, 6),
  },
  c1_s4_vera_02: {
    id: 'c1_s4_vera_02',
    kind: 'dialogue',
    speakerId: 'vera',
    text: 'Enggak kok, kita beda sekolah dulunya.',
    next: 'c1_s4_vera_03',
    stage: classroom([actor('vera', 'center', 'cheerful_01', true)]),
    progress: progress(4, 4, 6),
  },
  c1_s4_vera_03: {
    id: 'c1_s4_vera_03',
    kind: 'dialogue',
    speakerId: 'vera',
    text: 'Ehhh, Lala kenapa mandangin Wahyu terus dari tadi?',
    next: 'c1_s4_choice',
    stage: classroom([
      actor('vera', 'left', 'teasing_03', true, 1),
      actor('lala', 'right', 'neutral_02'),
    ]),
    progress: progress(4, 5, 6),
  },
  c1_s4_choice: {
    id: 'c1_s4_choice',
    kind: 'choice',
    prompt: 'Vera membuat suasana mendadak hening. Kamu akan...',
    choices: [
      {
        id: 's4_look_back',
        text: '(Lihat balik ke Lala)',
        outcome: 'correct',
        next: 'c1_s5_narration',
        reaction: {
          text: 'Kamu memberanikan diri menoleh. Lala masih melihat ke arahmu.',
          stage: classroom([actor('lala', 'center', 'shy_03', true)]),
        },
      },
      {
        id: 's4_debt_joke',
        text: 'Kenapa lihat-lihat? Ada utang, kah?',
        outcome: 'fail',
        feedback: 'Wkwk, gagal bro.',
        reaction: {
          text: 'Lala langsung membuang muka. Candaanmu mendarat dengan canggung.',
          stage: classroom([actor('lala', 'center', 'neutral_02', true)]),
        },
      },
      {
        id: 's4_ignore',
        text: '(Diam saja)',
        outcome: 'fail',
        feedback: 'Jiwa-jiwa nggak pedulian. Gagal bro.',
        reaction: {
          text: 'Momen itu lewat begitu saja tanpa jawaban.',
          stage: classroom([actor('wahyu', 'center', 'confused_02', true)]),
        },
      },
      {
        id: 's4_ask_lala',
        text: 'Ada apa, Lala?',
        outcome: 'fail',
        feedback: 'Lala jadi malu dan buang muka. Gagal bro.',
        reaction: {
          text: 'Ditanya langsung begitu, Lala salah tingkah dan buru-buru menoleh ke depan.',
          stage: classroom([actor('lala', 'center', 'flustered_02', true)]),
        },
      },
    ],
    stage: classroom([actor('wahyu', 'left', 'shy_01', true)]),
    progress: progress(4, 6, 6),
  },

  c1_s5_narration: {
    id: 'c1_s5_narration',
    kind: 'narration',
    text: 'Kamu melihat ke arah Lala dan, tanpa sengaja, pandangan kalian bertemu. Lala langsung menunduk dan memalingkan wajah. Kamu pun melakukan hal yang sama. Vera, yang melihat kalian saling tatap lalu sama-sama salah tingkah, segera angkat bicara.',
    next: 'c1_s5_vera_01',
    stage: classroom([
      actor('wahyu', 'left', 'shy_02', true, 1),
      actor('lala', 'right', 'shy_03', true, 1),
    ], 'soft_fade', 'push_in'),
    progress: progress(5, 1, 7),
  },
  c1_s5_vera_01: {
    id: 'c1_s5_vera_01',
    kind: 'dialogue',
    speakerId: 'vera',
    text: 'Loh, kenapa, La? Ohh, jangan-jangan kamu suka Wahyu yaa? Hihiii...',
    next: 'c1_s5_lala_01',
    stage: classroom([
      actor('vera', 'left', 'teasing_03', true, 1),
      actor('lala', 'right', 'shy_03'),
    ]),
    progress: progress(5, 2, 7),
  },
  c1_s5_lala_01: {
    id: 'c1_s5_lala_01',
    kind: 'dialogue',
    speakerId: 'lala',
    text: 'HAH? ENGGAK!',
    next: 'c1_s5_lala_02',
    stage: classroom([actor('lala', 'center', 'flustered_01', true)]),
    progress: progress(5, 3, 7),
  },
  c1_s5_lala_02: {
    id: 'c1_s5_lala_02',
    kind: 'dialogue',
    speakerId: 'lala',
    text: 'Aku cuma... ehm... nggak tahu deh.',
    next: 'c1_s5_vera_02',
    stage: classroom([actor('lala', 'center', 'shy_03', true)]),
    progress: progress(5, 4, 7),
  },
  c1_s5_vera_02: {
    id: 'c1_s5_vera_02',
    kind: 'dialogue',
    speakerId: 'vera',
    text: 'Lucu banget sih kalian. Baru kenal udah saling tatap gitu, mana malu-malu lagi.',
    next: 'c1_s5_choice',
    stage: classroom([
      actor('vera', 'left', 'teasing_02', true, 1),
      actor('lala', 'right', 'shy_02'),
    ]),
    progress: progress(5, 5, 7),
  },
  c1_s5_choice: {
    id: 'c1_s5_choice',
    kind: 'choice',
    prompt: 'Pipimu mulai terasa hangat. Apa yang kamu lakukan?',
    choices: [
      {
        id: 's5_confused_face',
        text: '(Pasang muka bingung)',
        outcome: 'fail',
        feedback: 'Muka bingungmu malah bikin Lala makin malu. Gagal bro.',
        reaction: {
          text: 'Kebingunganmu membuat Lala makin salah tingkah.',
          stage: classroom([
            actor('wahyu', 'left', 'confused_01', true),
            actor('lala', 'right', 'flustered_01'),
          ]),
        },
      },
      {
        id: 's5_open_book',
        text: 'Diam saja lalu buka buku.',
        outcome: 'correct',
        next: 'c1_end',
        reaction: {
          text: 'Kamu menahan senyum, membuka buku, dan pura-pura sibuk membaca.',
          stage: classroom([actor('wahyu', 'center', 'shy_02', true)]),
        },
      },
      {
        id: 's5_ask_crush',
        text: 'Lala, kamu suka aku yaa?',
        outcome: 'fail',
        feedback: 'Eitss, belum waktunya nanyain begitu, bro. Gagal bro.',
        reaction: {
          text: 'Lala membeku, lalu buru-buru menyembunyikan wajahnya.',
          stage: classroom([actor('lala', 'center', 'flustered_01', true)]),
        },
      },
    ],
    stage: classroom([actor('wahyu', 'left', 'shy_01', true)]),
    progress: progress(5, 6, 7),
  },
  c1_end: {
    id: 'c1_end',
    kind: 'end',
    title: 'Hari Pertama',
    text: 'Di balik halaman buku yang bahkan belum kamu baca, tatapan singkat itu terus terbayang. Kisah Wahyu dan Lala baru saja dimulai.',
    stage: classroom(
      [
        actor('wahyu', 'left', 'shy_01'),
        actor('lala', 'right', 'shy_01'),
      ],
      'soft_fade',
    ),
    progress: progress(5, 7, 7),
  },
} as const satisfies Record<Chapter1NodeId, StoryNode<Chapter1NodeId>>;

export const chapter1 = {
  id: 'chapter_1',
  title: 'Chapter 1 — Day 1 Murid SMA',
  subtitle: 'Hari pertama, bangku baru, dan satu tatapan yang tertinggal.',
  entryNodeId: CHAPTER_1_ENTRY_NODE_ID,
  cast,
  nodes,
} as const satisfies StoryChapter<Chapter1NodeId>;

export const chapter1Stats = {
  sceneCount: 5,
  nodeCount: chapter1NodeIds.length,
  choiceNodeCount: 5,
  choiceCount: 17,
} as const;
