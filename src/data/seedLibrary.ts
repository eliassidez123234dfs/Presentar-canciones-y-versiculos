import { BackgroundPreset, ProjectionStyle, WorshipItem } from '../types/worship';

export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  {
    id: 'sunrise-golden',
    name: 'Amanecer Dorado',
    kind: 'image',
    value: '/src/assets/images/worship_sunrise_golden_1797969666826.jpg',
    defaultScrim: 0.42,
  },
  {
    id: 'midnight-sky',
    name: 'Cielo Nocturno',
    kind: 'image',
    value: '/src/assets/images/worship_midnight_sky_1797969666348.jpg',
    defaultScrim: 0.34,
  },
  {
    id: 'amber-light',
    name: 'Luz de Santuario',
    kind: 'image',
    value: '/src/assets/images/worship_amber_light_1797969670892.jpg',
    defaultScrim: 0.36,
  },
  {
    id: 'calm-water',
    name: 'Aguas de Reposo',
    kind: 'image',
    value: '/src/assets/images/worship_calm_water_1797969667373.jpg',
    defaultScrim: 0.46,
  },
  {
    id: 'solid-obsidian',
    name: 'Negro Mate',
    kind: 'solid',
    value: '#0A0D12',
    defaultScrim: 0,
  },
  {
    id: 'solid-navy',
    name: 'Azul Profundo',
    kind: 'solid',
    value: '#0F1C2E',
    defaultScrim: 0,
  },
];

export const DEFAULT_PROJECTION_STYLE: ProjectionStyle = {
  backgroundId: 'sunrise-golden',
  scrimOpacity: 0.42,
  fontFamily: 'sans',
  fontSizeScale: 1,
  fontWeight: 700,
  textColor: '#FBFBFD',
  lineHeight: 1.28,
  letterSpacing: 0,
  autoFit: true,
  autoOverflowSplit: true,
  textAreaWidthPct: 86,
  lockSizeAndWidth: true,
  textAlign: 'center',
  verticalAlign: 'center',
  showChords: false,
  chordColor: '#F5C463',
  showReference: true,
  textShadow: true,
};

export const DEMO_JAMMED_SONG_TEXT =
  'Con gozo canto hoy a Ti Señor porque Tu fidelidad nunca me falló en medio de la prueba Tu mano me sostuvo y Tu paz llenó mi corazón de esperanza. Coro: Santo eres Tú mi Dios eterno y digno de alabanza por los siglos de los siglos toda la tierra te adorará con voz de júbilo. Verso 2: Cuando las sombras cubran el camino recordaré que Tú vas delante de mí abriendo sendas en el desierto y guiando mis pasos hacia Tu luz.';

export const SEED_LIBRARY: WorshipItem[] = [
  {
    id: 'song-101',
    kind: 'song',
    number: '101',
    title: 'Sublime Gracia',
    reference: 'Himno 101 · Sol Mayor',
    author: 'John Newton',
    copyright: 'Dominio público',
    musicalKey: 'G',
    adaptSettings: {
      mode: '2-lines',
      maxCharsPerLine: 36,
      ignoreOriginalBreaks: false,
    },
    rawText: `[Verso 1]
[G]Sublime gracia [C]del Se[G]ñor
Que a un infeliz sal[D]vó
[G]Fui ciego mas hoy [C]miro [G]yo
Perdido [D]y Él me ha[G]lló.

[Verso 2]
[G]Su gracia me en[C]señó a te[G]mer
Mis dudas ahuyen[D]tó
[G]¡Oh cuán precioso [C]fue a mi [G]ser
Cuando Él [D]me transfor[G]mó!

[Verso 3]
[G]En los peligros [C]o aflic[G]ción
Que yo he tenido a[D]quí
[G]Su gracia siempre [C]me li[G]bró
Y me guia[D]rá fe[G]liz.

[Verso 4]
[G]Y cuando en Sión por [C]siglos [G]mil
Brillando esté cual [D]sol
[G]Yo cantaré por [C]siempre a[G]llí
Su amor [D]que me sal[G]vó.`,
    updatedAt: 1734000000001,
  },
  {
    id: 'song-102',
    kind: 'song',
    number: '102',
    title: 'Santo, Santo, Santo',
    reference: 'Himno 102 · Re Mayor',
    author: 'Reginald Heber',
    copyright: 'Dominio público',
    musicalKey: 'D',
    adaptSettings: {
      mode: '2-lines',
      maxCharsPerLine: 38,
      ignoreOriginalBreaks: false,
    },
    rawText: `[Verso 1]
[D]Santo, [Bm]Santo, [A]Santo, [D]Señor Omni[G]po[D]tente
Siempre el labio mío lo[A]ores Te da[D]rá
[D]Santo, [Bm]Santo, [A]Santo, [D]Te adoro reve[G]ren[D]te
[Bm]Dios en tres per[F#m]sonas, ben[G]dita [A]Trini[D]dad.

[Verso 2]
[D]Santo, [Bm]Santo, [A]Santo, [D]en numeroso [G]co[D]ro
Santos escogidos Te a[A]doran sin ce[D]sar
[D]De alegría llenos [D]y sus coronas [G]de o[D]ro
[Bm]Rinden ante el [F#m]trono y el [G]crista[A]lino [D]mar.`,
    updatedAt: 1734000000002,
  },
  {
    id: 'song-103',
    kind: 'song',
    number: '103',
    title: 'Castillo Fuerte es Nuestro Dios',
    reference: 'Himno 103 · Do Mayor',
    author: 'Martín Lutero',
    copyright: 'Dominio público',
    musicalKey: 'C',
    adaptSettings: {
      mode: '3-lines',
      maxCharsPerLine: 40,
      ignoreOriginalBreaks: false,
    },
    rawText: `[Verso 1]
[C]Castillo fuerte es [G]nuestro [C]Dios
Defensa y buen es[F]cu[G]do
[C]Con Su poder nos [G]libra[C]rá
En todo trance a[F]gu[G]do
[Am]Con furia y con a[F]fán
A[C]cósanos Sa[G]tán
[C]Su astucia y gran po[F]der
Nos [G]quiere aquí ven[C]cer.

[Verso 2]
[C]Nuestro valor es [G]nada a[C]quí
Con él todo es per[F]di[G]do
[C]Mas por nosotros [G]pugna[C]rá
De Dios el Esco[F]gi[G]do
[Am]¿Sabéis quién es? Je[F]sús
El [C]que venció en la [G]cruz
[C]Señor de Saba[F]oth
Y [G]sólo Él es [C]Dios.`,
    updatedAt: 1734000000003,
  },
  {
    id: 'song-104',
    kind: 'song',
    number: '104',
    title: 'En el Monte Calvario',
    reference: 'Himno 104 · Sib Mayor',
    author: 'George Bennard',
    copyright: 'Dominio público',
    musicalKey: 'Bb',
    adaptSettings: {
      mode: '2-lines',
      maxCharsPerLine: 36,
      ignoreOriginalBreaks: false,
    },
    rawText: `[Verso 1]
En el monte Calvario estaba una cruz
Emblema de afrenta y dolor
Mas yo amo esa cruz do murió mi Jesús
Por salvar al más vil pecador.

[Coro]
¡Oh, yo siempre amaré esa cruz!
En sus triunfos mi gloria será
Y algún día en vez de una cruz
Mi corona Jesús me dará.

[Verso 2]
Aunque el mundo desprecie la cruz de Jesús
Para mí tiene suma atracción
Pues en ella llevó el Cordero de Dios
De mi alma la condenación.`,
    updatedAt: 1734000000004,
  },
  {
    id: 'song-105',
    kind: 'song',
    number: '105',
    title: 'Ejemplo: Letra Pegada (1 Renglón)',
    reference: 'Prueba de auto-adaptador',
    author: 'Canción de muestra',
    copyright: 'Uso libre',
    musicalKey: 'A',
    adaptSettings: {
      mode: '2-lines',
      maxCharsPerLine: 36,
      ignoreOriginalBreaks: true,
    },
    rawText: DEMO_JAMMED_SONG_TEXT,
    updatedAt: 1734000000005,
  },
  {
    id: 'verse-sal23',
    kind: 'verse',
    number: '001',
    title: 'Salmos 23:1-4',
    reference: 'Salmos 23:1-4 · RVR1909',
    author: 'Rey David',
    copyright: 'Dominio público',
    musicalKey: '',
    adaptSettings: {
      mode: '2-lines',
      maxCharsPerLine: 40,
      ignoreOriginalBreaks: true,
    },
    styleOverride: {
      backgroundId: 'calm-water',
      fontFamily: 'serif',
    },
    rawText:
      'Jehová es mi pastor; nada me faltará. En lugares de delicados pastos me hará yacer: junto a aguas de reposo me pastoreará. Confortará mi alma; guiaráme por sendas de justicia por amor de su nombre. Aunque ande en valle de sombra de muerte, no temeré mal alguno; porque tú estarás conmigo: tu vara y tu cayado me infundirán aliento.',
    updatedAt: 1734000000006,
  },
  {
    id: 'verse-jua316',
    kind: 'verse',
    number: '002',
    title: 'Juan 3:16',
    reference: 'Juan 3:16 · RVR1909',
    author: 'Evangelio de Juan',
    copyright: 'Dominio público',
    musicalKey: '',
    adaptSettings: {
      mode: '3-lines',
      maxCharsPerLine: 38,
      ignoreOriginalBreaks: true,
    },
    styleOverride: {
      backgroundId: 'midnight-sky',
      fontFamily: 'serif',
    },
    rawText:
      'Porque de tal manera amó Dios al mundo, que ha dado a su Hijo unigénito, para que todo aquel que en él cree, no se pierda, mas tenga vida eterna.',
    updatedAt: 1734000000007,
  },
  {
    id: 'verse-fil413',
    kind: 'verse',
    number: '003',
    title: 'Filipenses 4:13',
    reference: 'Filipenses 4:13 · RVR1909',
    author: 'Apóstol Pablo',
    copyright: 'Dominio público',
    musicalKey: '',
    adaptSettings: {
      mode: '2-lines',
      maxCharsPerLine: 36,
      ignoreOriginalBreaks: true,
    },
    styleOverride: {
      backgroundId: 'amber-light',
      fontFamily: 'serif',
    },
    rawText: 'Todo lo puedo en Cristo que me fortalece.',
    updatedAt: 1734000000008,
  },
  {
    id: 'verse-isa4110',
    kind: 'verse',
    number: '004',
    title: 'Isaías 41:10',
    reference: 'Isaías 41:10 · RVR1909',
    author: 'Profeta Isaías',
    copyright: 'Dominio público',
    musicalKey: '',
    adaptSettings: {
      mode: '2-lines',
      maxCharsPerLine: 40,
      ignoreOriginalBreaks: true,
    },
    styleOverride: {
      backgroundId: 'sunrise-golden',
      fontFamily: 'serif',
    },
    rawText:
      'No temas, que yo soy contigo; no desmayes, que yo soy tu Dios que te esfuerzo: siempre te ayudaré, siempre te sustentaré con la diestra de mi justicia.',
    updatedAt: 1734000000009,
  },
  {
    id: 'verse-jos19',
    kind: 'verse',
    number: '005',
    title: 'Josué 1:9',
    reference: 'Josué 1:9 · RVR1909',
    author: 'Libro de Josué',
    copyright: 'Dominio público',
    musicalKey: '',
    adaptSettings: {
      mode: '2-lines',
      maxCharsPerLine: 40,
      ignoreOriginalBreaks: true,
    },
    styleOverride: {
      backgroundId: 'midnight-sky',
      fontFamily: 'serif',
    },
    rawText:
      'Mira que te mando que te esfuerces y seas valiente: no temas ni desmayes, porque Jehová tu Dios será contigo en donde quiera que estuvieres.',
    updatedAt: 1734000000010,
  },
  {
    id: 'verse-rom828',
    kind: 'verse',
    number: '006',
    title: 'Romanos 8:28',
    reference: 'Romanos 8:28 · RVR1909',
    author: 'Apóstol Pablo',
    copyright: 'Dominio público',
    musicalKey: '',
    adaptSettings: {
      mode: '2-lines',
      maxCharsPerLine: 40,
      ignoreOriginalBreaks: true,
    },
    styleOverride: {
      backgroundId: 'calm-water',
      fontFamily: 'serif',
    },
    rawText:
      'Y sabemos que a los que a Dios aman, todas las cosas les ayudan a bien, es a saber, a los que conforme al propósito son llamados.',
    updatedAt: 1734000000011,
  },
  {
    id: 'verse-jer2911',
    kind: 'verse',
    number: '007',
    title: 'Jeremías 29:11',
    reference: 'Jeremías 29:11 · RVR1909',
    author: 'Profeta Jeremías',
    copyright: 'Dominio público',
    musicalKey: '',
    adaptSettings: {
      mode: '2-lines',
      maxCharsPerLine: 38,
      ignoreOriginalBreaks: true,
    },
    styleOverride: {
      backgroundId: 'amber-light',
      fontFamily: 'serif',
    },
    rawText:
      'Porque yo sé los pensamientos que tengo acerca de vosotros, dice Jehová, pensamientos de paz, y no de mal, para daros el fin que esperáis.',
    updatedAt: 1734000000012,
  },
];
