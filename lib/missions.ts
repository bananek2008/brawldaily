export type Category = 'daily' | 'weekly' | 'monthly' | 'seasonal' | 'unlimited'
export type Difficulty = 'easy' | 'normal' | 'hard' | 'expert' | 'legendary'
export type Capability = 'platform' | 'api' | 'manual'

export const CATEGORY_LABEL: Record<Category, string> = {
  daily: 'Codzienne',
  weekly: 'Tygodniowe',
  monthly: 'Miesięczne',
  seasonal: 'Sezonowe',
  unlimited: 'Bezterminowe',
}

export const DIFFICULTY: Record<Difficulty, { label: string; color: string }> = {
  easy: { label: 'Łatwa', color: '#35C879' },
  normal: { label: 'Normalna', color: '#4B9DFF' },
  hard: { label: 'Trudna', color: '#A875F5' },
  expert: { label: 'Ekspert', color: '#FF9B42' },
  legendary: { label: 'Legendarna', color: '#F05266' },
}

export const CAPABILITY_LABEL: Record<Capability, { label: string; hint: string }> = {
  platform: {
    label: 'Platformowa (automatyczna)',
    hint: 'Postęp liczony z aktywności w BrawlDaily po stronie serwera.',
  },
  api: {
    label: 'Dane z Brawl Stars',
    hint: 'Postęp jest synchronizowany z połączonego konta Brawl Stars. Jeśli konto nie jest połączone, misja wyświetli osobny komunikat i przycisk połączenia.',
  },
  manual: {
    label: 'Ręczna weryfikacja',
    hint: 'Wymaga przeglądu przez moderatora. Brak automatycznego progresu.',
  },
}

const DIFFS: Difficulty[] = ['easy', 'normal', 'hard', 'expert', 'legendary']

export const REWARD_MATRIX: Record<Category, Record<Difficulty, [number, number]>> = {
  daily: { easy: [5, 10], normal: [10, 18], hard: [18, 30], expert: [30, 45], legendary: [45, 60] },
  weekly: { easy: [20, 35], normal: [35, 60], hard: [60, 90], expert: [90, 130], legendary: [130, 180] },
  monthly: { easy: [60, 100], normal: [100, 160], hard: [160, 250], expert: [250, 350], legendary: [350, 500] },
  seasonal: { easy: [25, 80], normal: [80, 200], hard: [200, 400], expert: [400, 700], legendary: [700, 1000] },
  unlimited: { easy: [5, 20], normal: [20, 50], hard: [50, 100], expert: [100, 180], legendary: [180, 300] },
}

export type Mission = {
  id: string
  code: string
  category: Category
  title: string
  description: string
  instruction: string
  titleEn: string
  descriptionEn: string
  instructionEn: string
  target: number
  unit: string
  difficulty: Difficulty
  bc: number
  capability: Capability
}

function reward(cat: Category, diff: Difficulty, t: number) {
  const [min, max] = REWARD_MATRIX[cat][diff]
  return Math.round(min + (max - min) * t)
}

type Single = {
  title: string
  en: string
  description: string
  descriptionEn: string
  how: string
  howEn: string
  target: number
  unit: string
  difficulty: Difficulty
  capability: Capability
}

const SYNC_PL = 'Po grze wejdź w Start i naciśnij „Synchronizuj konto”, aby odświeżyć dane.'
const SYNC_EN = 'After playing, open Home and press “Sync account” to refresh your data.'

function fromSingles(cat: Category, prefix: string, list: Single[]): Mission[] {
  return list.map((x, i) => {
    const code = `${prefix}-${String(i + 1).padStart(2, '0')}`
    return {
      id: code.toLowerCase(),
      code,
      category: cat,
      title: x.title,
      description: x.description,
      instruction: x.how,
      titleEn: x.en,
      descriptionEn: x.descriptionEn,
      instructionEn: x.howEn,
      target: x.target,
      unit: x.unit,
      difficulty: x.difficulty,
      bc: reward(cat, x.difficulty, 0.5),
      capability: x.capability,
    }
  })
}

type Group = {
  title: (n: number) => string
  titleEn: (n: number) => string
  description: (n: number) => string
  descriptionEn: (n: number) => string
  how: string
  howEn: string
  unit: string
  capability: Capability
  thresholds: number[]
}

function fromGroups(cat: Category, prefix: string, groups: Group[]): Mission[] {
  const out: Mission[] = []
  let idx = 0
  for (const g of groups) {
    g.thresholds.forEach((n, i) => {
      idx += 1
      const frac = g.thresholds.length === 1 ? 0 : i / (g.thresholds.length - 1)
      const diff = DIFFS[Math.min(4, Math.floor(frac * 4.999))]
      const code = `${prefix}-${String(idx).padStart(2, '0')}`
      out.push({
        id: code.toLowerCase(),
        code,
        category: cat,
        title: g.title(n),
        description: g.description(n),
        instruction: g.how,
        titleEn: g.titleEn(n),
        descriptionEn: g.descriptionEn(n),
        instructionEn: g.howEn,
        target: n,
        unit: g.unit,
        difficulty: diff,
        bc: reward(cat, diff, frac),
        capability: g.capability,
      })
    })
  }
  return out
}

const daily = fromSingles('daily', 'D', [
  {
    title: 'Rozegraj 3 bitwy',
    en: 'Play 3 battles',
    description: 'Zagraj dziś 3 bitwy w Brawl Stars, w dowolnym trybie.',
    descriptionEn: 'Play 3 battles in Brawl Stars today, in any mode.',
    how: `Zagraj 3 bitwy w grze. ${SYNC_PL} Liczą się bitwy od północy czasu polskiego.`,
    howEn: `Play 3 battles in the game. ${SYNC_EN} Battles count from midnight Polish time.`,
    target: 3,
    unit: 'bitwy',
    difficulty: 'easy',
    capability: 'api',
  },
  {
    title: 'Zdobądź 20 trofeów',
    en: 'Earn 20 trophies',
    description: 'Zwiększ dziś swoje trofea o 20 w porównaniu z początkiem dnia.',
    descriptionEn: 'Raise your trophies by 20 compared with the start of the day.',
    how: `Wygrywaj bitwy. Przegrane odejmują trofea, więc liczy się wynik netto. ${SYNC_PL}`,
    howEn: `Win battles. Losses subtract trophies, so the net result counts. ${SYNC_EN}`,
    target: 20,
    unit: 'trofeów',
    difficulty: 'normal',
    capability: 'api',
  },
  {
    title: 'Trzy bitwy jednym zadymiarzem',
    en: 'Three battles with one brawler',
    description: 'Rozegraj dziś 3 bitwy tym samym zadymiarzem. Możesz wybrać dowolnego.',
    descriptionEn: 'Play 3 battles today with the same brawler. You can pick any brawler.',
    how: `Wybierz jednego zadymiarza i zagraj nim 3 razy. ${SYNC_PL}`,
    howEn: `Pick one brawler and play 3 battles with it. ${SYNC_EN}`,
    target: 3,
    unit: 'bitwy',
    difficulty: 'normal',
    capability: 'api',
  },
  {
    title: 'Trzy bitwy w jednym trybie',
    en: 'Three battles in one mode',
    description: 'Rozegraj dziś 3 bitwy w tym samym trybie gry. Możesz wybrać dowolny tryb.',
    descriptionEn: 'Play 3 battles today in the same game mode. You can pick any mode.',
    how: `Wybierz jeden tryb i zagraj w nim 3 razy. ${SYNC_PL}`,
    howEn: `Pick one mode and play it 3 times. ${SYNC_EN}`,
    target: 3,
    unit: 'bitwy',
    difficulty: 'normal',
    capability: 'api',
  },
  {
    title: 'Wygraj 3 bitwy',
    en: 'Win 3 battles',
    description: 'Zdobądź dziś 3 zwycięstwa w trybach 3 na 3, solo lub duo.',
    descriptionEn: 'Get 3 wins today in 3v3, solo or duo modes.',
    how: `Wygraj 3 bitwy w grze. ${SYNC_PL}`,
    howEn: `Win 3 battles in the game. ${SYNC_EN}`,
    target: 3,
    unit: 'zwycięstwa',
    difficulty: 'hard',
    capability: 'api',
  },
  {
    title: 'Odbierz 2 inne nagrody',
    en: 'Claim 2 other rewards',
    description: 'Odbierz dziś nagrodę za 2 inne misje. Ta misja nie liczy samej siebie.',
    descriptionEn: 'Claim the reward for 2 other missions today. This mission does not count itself.',
    how: 'Ukończ dowolne 2 inne misje (dzienne lub z innej kategorii) i odbierz za nie nagrody, a potem wróć tutaj.',
    howEn: 'Complete any 2 other missions (daily or from another category), claim their rewards, then come back here.',
    target: 2,
    unit: 'nagrody',
    difficulty: 'easy',
    capability: 'platform',
  },
  {
    title: 'Dzienny bonus',
    en: 'Daily bonus',
    description: 'Zarejestruj dzienny bonus w BrawlDaily.',
    descriptionEn: 'Register your daily bonus in BrawlDaily.',
    how: 'Na ekranie Start naciśnij „Wejdź po dzienny bonus”, a następnie wróć tutaj i odbierz nagrodę.',
    howEn: 'On the Home screen press “Claim daily bonus”, then come back here and claim the reward.',
    target: 1,
    unit: 'bonus',
    difficulty: 'easy',
    capability: 'platform',
  },
  {
    title: 'Maraton: 10 bitew',
    en: 'Marathon: 10 battles',
    description: 'Rozegraj dziś łącznie 10 bitew, w dowolnych trybach.',
    descriptionEn: 'Play 10 battles in total today, in any modes.',
    how: `Zagraj 10 bitew i synchronizuj konto w trakcie gry – gra zapamiętuje tylko ostatnie ok. 25 bitew. ${SYNC_PL}`,
    howEn: `Play 10 battles and sync during your session – the game only keeps your last ~25 battles. ${SYNC_EN}`,
    target: 10,
    unit: 'bitew',
    difficulty: 'hard',
    capability: 'api',
  },
])

const weekly = fromSingles('weekly', 'W', [
  {
    title: 'Zdobądź 150 trofeów',
    en: 'Earn 150 trophies',
    description: 'Zwiększ swoje trofea o 150 w ciągu tygodnia (od poniedziałku).',
    descriptionEn: 'Raise your trophies by 150 during the week (from Monday).',
    how: `Wygrywaj bitwy przez cały tydzień. ${SYNC_PL}`,
    howEn: `Win battles throughout the week. ${SYNC_EN}`,
    target: 150,
    unit: 'trofeów',
    difficulty: 'normal',
    capability: 'api',
  },
  {
    title: 'Rozegraj 40 bitew',
    en: 'Play 40 battles',
    description: 'Rozegraj w tym tygodniu 40 bitew, w dowolnych trybach.',
    descriptionEn: 'Play 40 battles this week, in any modes.',
    how: `Synchronizuj konto po każdej sesji – gra przechowuje tylko ostatnie ok. 25 bitew. ${SYNC_PL}`,
    howEn: `Sync after every session – the game only keeps your last ~25 battles. ${SYNC_EN}`,
    target: 40,
    unit: 'bitew',
    difficulty: 'normal',
    capability: 'api',
  },
  {
    title: 'Trzech różnych zadymiarzy',
    en: 'Three different brawlers',
    description: 'Zagraj w tym tygodniu co najmniej 3 różnymi zadymiarzami.',
    descriptionEn: 'Play at least 3 different brawlers this week.',
    how: `Wypróbuj trzech zadymiarzy w bitwach. ${SYNC_PL}`,
    howEn: `Try three different brawlers in battles. ${SYNC_EN}`,
    target: 3,
    unit: 'zadymiarzy',
    difficulty: 'hard',
    capability: 'api',
  },
  {
    title: 'Nowy rekord trofeów',
    en: 'New trophy record',
    description: 'Pobij swój rekord trofeów (najwyższą liczbę trofeów w historii konta).',
    descriptionEn: 'Beat your trophy record (the highest trophy count your account has ever had).',
    how: `Zdobywaj trofea, aż przekroczysz swój dotychczasowy rekord. ${SYNC_PL}`,
    howEn: `Keep earning trophies until you pass your previous record. ${SYNC_EN}`,
    target: 1,
    unit: 'rekord',
    difficulty: 'expert',
    capability: 'api',
  },
  {
    title: 'Pięć misji dziennych',
    en: 'Five daily missions',
    description: 'Odbierz w tym tygodniu nagrody za 5 misji dziennych.',
    descriptionEn: 'Claim rewards for 5 daily missions this week.',
    how: 'Kończ misje dzienne w różne dni i odbieraj za nie nagrody.',
    howEn: 'Complete daily missions on different days and claim their rewards.',
    target: 5,
    unit: 'misji',
    difficulty: 'easy',
    capability: 'platform',
  },
  {
    title: 'Dziesięć odebranych misji',
    en: 'Ten claimed missions',
    description: 'Odbierz w tym tygodniu nagrody za 10 dowolnych misji.',
    descriptionEn: 'Claim rewards for any 10 missions this week.',
    how: 'Odbieraj nagrody za misje dzienne i tygodniowe, aż zbierzesz 10.',
    howEn: 'Claim rewards for daily and weekly missions until you reach 10.',
    target: 10,
    unit: 'misji',
    difficulty: 'normal',
    capability: 'platform',
  },
  {
    title: 'Zbierz 150 BC',
    en: 'Collect 150 BC',
    description: 'Zdobądź w tym tygodniu 150 BC z misji i osiągnięć.',
    descriptionEn: 'Earn 150 BC from missions and achievements this week.',
    how: 'Odbieraj nagrody za misje i osiągnięcia. Korekty administratora nie są liczone.',
    howEn: 'Claim rewards for missions and achievements. Administrator adjustments do not count.',
    target: 150,
    unit: 'BC',
    difficulty: 'hard',
    capability: 'platform',
  },
  {
    title: 'Wygraj 15 bitew',
    en: 'Win 15 battles',
    description: 'Zdobądź w tym tygodniu 15 zwycięstw w trybach 3 na 3, solo lub duo.',
    descriptionEn: 'Get 15 wins this week in 3v3, solo or duo modes.',
    how: `Wygrywaj bitwy przez cały tydzień. ${SYNC_PL}`,
    howEn: `Win battles throughout the week. ${SYNC_EN}`,
    target: 15,
    unit: 'zwycięstw',
    difficulty: 'hard',
    capability: 'api',
  },
  {
    title: 'Pięć dni aktywności',
    en: 'Five active days',
    description: 'Wejdź do BrawlDaily w 5 różnych dni tego tygodnia.',
    descriptionEn: 'Visit BrawlDaily on 5 different days this week.',
    how: 'Zaloguj się w BrawlDaily w 5 różnych dni, nie musi być pod rząd.',
    howEn: 'Sign in to BrawlDaily on 5 different days; they do not have to be consecutive.',
    target: 5,
    unit: 'dni',
    difficulty: 'easy',
    capability: 'platform',
  },
  {
    title: 'Odblokuj osiągnięcie',
    en: 'Unlock an achievement',
    description: 'Odblokuj w tym tygodniu co najmniej 1 osiągnięcie BrawlDaily.',
    descriptionEn: 'Unlock at least 1 BrawlDaily achievement this week.',
    how: 'Wejdź w zakładkę Osiągnięcia i sprawdź, które warunki możesz spełnić.',
    howEn: 'Open the Achievements tab and see which conditions you can meet.',
    target: 1,
    unit: 'osiągnięcie',
    difficulty: 'normal',
    capability: 'platform',
  },
  {
    title: 'Siedem dni z rzędu',
    en: 'Seven days in a row',
    description: 'Utrzymaj serię aktywności przez 7 dni z rzędu.',
    descriptionEn: 'Keep your activity streak going for 7 days in a row.',
    how: 'Wchodź do BrawlDaily każdego dnia, bez przerw.',
    howEn: 'Open BrawlDaily every day without skipping.',
    target: 7,
    unit: 'dni',
    difficulty: 'expert',
    capability: 'platform',
  },
  {
    title: 'Mistrz jednego zadymiarza',
    en: 'One-brawler master',
    description: 'Rozegraj w tym tygodniu 20 bitew tym samym zadymiarzem.',
    descriptionEn: 'Play 20 battles this week with the same brawler.',
    how: `Wybierz ulubionego zadymiarza i graj nim cały tydzień. ${SYNC_PL}`,
    howEn: `Pick your favourite brawler and play it all week. ${SYNC_EN}`,
    target: 20,
    unit: 'bitew',
    difficulty: 'hard',
    capability: 'api',
  },
])

const monthly = fromGroups('monthly', 'M', [
  {
    title: (n) => `Przyrost trofeów: ${n}`,
    titleEn: (n) => `Trophy gain: ${n}`,
    description: (n) => `Zdobądź ${n} trofeów w ciągu miesiąca.`,
    descriptionEn: (n) => `Earn ${n} trophies during the month.`,
    how: SYNC_PL,
    howEn: SYNC_EN,
    unit: 'trofeów',
    capability: 'api',
    thresholds: [250, 500, 900, 1500, 2500],
  },
  {
    title: (n) => `Bitwy w miesiącu: ${n}`,
    titleEn: (n) => `Battles this month: ${n}`,
    description: (n) => `Rozegraj ${n} bitew w ciągu miesiąca.`,
    descriptionEn: (n) => `Play ${n} battles during the month.`,
    how: `Synchronizuj konto regularnie – gra przechowuje tylko ostatnie ok. 25 bitew. ${SYNC_PL}`,
    howEn: `Sync regularly – the game only keeps your last ~25 battles. ${SYNC_EN}`,
    unit: 'bitew',
    capability: 'api',
    thresholds: [50, 100, 200, 350, 600],
  },
  {
    title: (n) => `Aktywne dni: ${n}`,
    titleEn: (n) => `Active days: ${n}`,
    description: (n) => `Wejdź do BrawlDaily w ${n} różnych dni miesiąca.`,
    descriptionEn: (n) => `Visit BrawlDaily on ${n} different days of the month.`,
    how: 'Loguj się w BrawlDaily w różne dni, nie musi być pod rząd.',
    howEn: 'Sign in to BrawlDaily on different days; they do not have to be consecutive.',
    unit: 'dni',
    capability: 'platform',
    thresholds: [5, 10, 15, 22, 28],
  },
  {
    title: (n) => `Odebrane misje: ${n}`,
    titleEn: (n) => `Claimed missions: ${n}`,
    description: (n) => `Odbierz w ciągu miesiąca nagrody za ${n} misji.`,
    descriptionEn: (n) => `Claim rewards for ${n} missions during the month.`,
    how: 'Kończ misje dzienne i tygodniowe i odbieraj za nie nagrody.',
    howEn: 'Complete daily and weekly missions and claim their rewards.',
    unit: 'misji',
    capability: 'platform',
    thresholds: [10, 25, 50, 80, 120],
  },
  {
    title: (n) => `Doświadczenie +${n} XP`,
    titleEn: (n) => `Experience +${n} XP`,
    description: (n) => `Zdobądź ${n} punktów doświadczenia (XP) w grze w ciągu miesiąca.`,
    descriptionEn: (n) => `Earn ${n} experience points (XP) in the game during the month.`,
    how: `Graj w Brawl Stars – każda bitwa daje XP. ${SYNC_PL}`,
    howEn: `Play Brawl Stars – every battle gives XP. ${SYNC_EN}`,
    unit: 'XP',
    capability: 'api',
    thresholds: [100, 300, 600, 1000, 1800],
  },
])

const seasonalLadder = fromGroups('seasonal', 'S', [
  {
    title: (n) => `BC w sezonie: ${n}`,
    titleEn: (n) => `BC this season: ${n}`,
    description: (n) => `Zdobądź ${n} BC z misji i osiągnięć w tym sezonie (kwartale).`,
    descriptionEn: (n) => `Earn ${n} BC from missions and achievements this season (quarter).`,
    how: 'Odbieraj nagrody za misje i osiągnięcia. Korekty administratora nie są liczone.',
    howEn: 'Claim rewards for missions and achievements. Administrator adjustments do not count.',
    unit: 'BC',
    capability: 'platform',
    thresholds: [100, 150, 250, 350, 500, 700, 1000, 1500, 2000],
  },
  {
    title: (n) => `Misje w sezonie: ${n}`,
    titleEn: (n) => `Missions this season: ${n}`,
    description: (n) => `Odbierz w tym sezonie nagrody za ${n} misji.`,
    descriptionEn: (n) => `Claim rewards for ${n} missions this season.`,
    how: 'Kończ misje i odbieraj za nie nagrody.',
    howEn: 'Complete missions and claim their rewards.',
    unit: 'misji',
    capability: 'platform',
    thresholds: [5, 8, 15, 25, 40, 60, 90, 130, 200],
  },
  {
    title: (n) => `Regularność: ${n} dni`,
    titleEn: (n) => `Consistency: ${n} days`,
    description: (n) => `Wejdź do BrawlDaily w ${n} różnych dni tego sezonu.`,
    descriptionEn: (n) => `Visit BrawlDaily on ${n} different days this season.`,
    how: 'Loguj się w BrawlDaily w różne dni, nie musi być pod rząd.',
    howEn: 'Sign in to BrawlDaily on different days; they do not have to be consecutive.',
    unit: 'dni',
    capability: 'platform',
    thresholds: [3, 5, 7, 12, 15, 22, 30, 40, 50],
  },
  {
    title: (n) => `Trofea w sezonie: ${n}`,
    titleEn: (n) => `Trophies this season: ${n}`,
    description: (n) => `Zdobądź ${n} trofeów w tym sezonie (kwartale).`,
    descriptionEn: (n) => `Earn ${n} trophies this season (quarter).`,
    how: SYNC_PL,
    howEn: SYNC_EN,
    unit: 'trofeów',
    capability: 'api',
    thresholds: [100, 150, 300, 500, 700, 1000, 1500, 2200, 3000],
  },
  {
    title: (n) => `Osiągnięcia w sezonie: ${n}`,
    titleEn: (n) => `Achievements this season: ${n}`,
    description: (n) => `Odblokuj ${n} osiągnięć w tym sezonie.`,
    descriptionEn: (n) => `Unlock ${n} achievements this season.`,
    how: 'Sprawdzaj zakładkę Osiągnięcia i spełniaj kolejne warunki.',
    howEn: 'Keep an eye on the Achievements tab and meet new conditions.',
    unit: 'osiągnięć',
    capability: 'platform',
    thresholds: [1, 2, 3, 4, 6, 8, 10, 12, 15],
  },
]).filter((_, index) => [0, 2, 5, 7, 8].includes(index % 9))
// Keep stable mission IDs, but interleave difficulty tiers across the five objectives.
const seasonal = Array.from({ length: 5 }, (_, step) =>
  Array.from({ length: 5 }, (_, group) => seasonalLadder[group * 5 + step]),
).flat()

const unlimited = fromGroups('unlimited', 'U', [
  {
    title: (n) => `Trofea w karierze: ${n}`,
    titleEn: (n) => `Career trophies: ${n}`,
    description: (n) => `Osiągnij ${n} trofeów łącznie na połączonym koncie.`,
    descriptionEn: (n) => `Reach ${n} trophies in total on your linked account.`,
    how: SYNC_PL,
    howEn: SYNC_EN,
    unit: 'trofeów',
    capability: 'api',
    thresholds: [1000, 5000, 10000, 20000, 35000, 50000, 70000, 90000, 120000],
  },
  {
    title: (n) => `Zwycięstwa w karierze: ${n}`,
    titleEn: (n) => `Career wins: ${n}`,
    description: (n) => `Osiągnij ${n} zwycięstw łącznie (3 na 3, solo i duo) na połączonym koncie.`,
    descriptionEn: (n) => `Reach ${n} wins in total (3v3, solo and duo) on your linked account.`,
    how: SYNC_PL,
    howEn: SYNC_EN,
    unit: 'zwycięstw',
    capability: 'api',
    thresholds: [10, 50, 100, 250, 500, 1000, 2500, 5000, 10000],
  },
  {
    title: (n) => `Seria: ${n} dni`,
    titleEn: (n) => `Streak: ${n} days`,
    description: (n) => `Utrzymaj serię aktywności przez ${n} dni z rzędu.`,
    descriptionEn: (n) => `Keep your activity streak going for ${n} days in a row.`,
    how: 'Wchodź do BrawlDaily codziennie, bez przerw.',
    howEn: 'Open BrawlDaily every day without skipping.',
    unit: 'dni',
    capability: 'platform',
    thresholds: [3, 7, 14, 21, 30, 60, 100, 200, 365],
  },
  {
    title: (n) => `Znajomi: ${n}`,
    titleEn: (n) => `Friends: ${n}`,
    description: (n) => `Miej ${n} zaakceptowanych znajomych w BrawlDaily.`,
    descriptionEn: (n) => `Have ${n} accepted friends in BrawlDaily.`,
    how: 'Dodaj znajomych po dokładnej nazwie użytkownika w zakładce Znajomi.',
    howEn: 'Add friends by their exact username in the Friends tab.',
    unit: 'znajomych',
    capability: 'platform',
    thresholds: [1, 3, 5, 10, 15, 20, 30, 40, 50],
  },
  {
    title: (n) => `Misje w karierze: ${n}`,
    titleEn: (n) => `Career missions: ${n}`,
    description: (n) => `Odbierz łącznie nagrody za ${n} misji w BrawlDaily.`,
    descriptionEn: (n) => `Claim rewards for ${n} missions in BrawlDaily in total.`,
    how: 'Kończ misje i odbieraj za nie nagrody.',
    howEn: 'Complete missions and claim their rewards.',
    unit: 'misji',
    capability: 'platform',
    thresholds: [10, 50, 100, 250, 500, 1000, 2000, 3500, 5000],
  },
])

export const MISSIONS: Mission[] = [...daily, ...weekly, ...monthly, ...seasonal, ...unlimited]

export function getMission(id: string) {
  return MISSIONS.find((m) => m.id === id)
}

export function missionsByCategory(c: Category) {
  return MISSIONS.filter((m) => m.category === c)
}
