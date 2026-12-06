export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'

export const RARITY_LABEL: Record<Rarity, string> = {
  common: 'Pospolite',
  uncommon: 'Niepospolite',
  rare: 'Rzadkie',
  epic: 'Epickie',
  legendary: 'Legendarne',
}

export type Achievement = {
  id: string
  family: string
  name: string
  condition: string
  rarity: Rarity
  bc: number
  needsApi: boolean
  hidden: boolean
}

type Family = {
  id: string
  label: string
  needsApi?: boolean
  hidden?: boolean
  items: [string, string][]
}

const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary']

function ladder(base: string, cond: (n: number) => string, nums: number[]): [string, string][] {
  return nums.map((n, i) => [`${base} ${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'][i]}`, cond(n)])
}

const FAMILIES: Family[] = [
  {
    id: 'onboarding',
    label: 'Konto i start',
    items: [
      ['Witaj w BrawlDaily', 'Załóż konto w BrawlDaily.'],
      ['Potwierdzony e-mail', 'Potwierdź adres e-mail.'],
      ['Pierwszy avatar', 'Ustaw własny avatar zgodny z zasadami.'],
      ['Twoje imię', 'Ustaw nazwę wyświetlaną.'],
      ['Pierwszy krok', 'Ukończ swoją pierwszą misję.'],
      ['Dostosowanie', 'Zmień motyw lub rozmiar tekstu w ustawieniach.'],
      ['Strażnik prywatności', 'Przejrzyj i zapisz ustawienia prywatności.'],
      ['Pierwsza nagroda', 'Odbierz pierwszą nagrodę BC.'],
      ['Ulubieniec', 'Dodaj pierwszy element do ulubionych.'],
    ],
  },
  {
    id: 'linking',
    label: 'Połączenie i bezpieczeństwo',
    needsApi: true,
    items: [
      ['Znaleziony', 'Połącz tag gracza i potwierdź, że konto zostało znalezione.'],
      ['Połączony', 'Utrzymaj połączenie konta przez 7 dni.'],
      ['Zweryfikowany', 'Przejdź weryfikację własności (gdy metoda jest dostępna).'],
      ['Czujny', 'Włącz uwierzytelnianie dwuskładnikowe.'],
      ['Higiena sesji', 'Wyloguj nieużywane sesje.'],
      ['Świeże dane', 'Zsynchronizuj konto 10 razy.'],
      ['Ostrożny', 'Odłącz i ponownie połącz konto świadomie.'],
      ['Bezpieczna głowa', 'Zmień hasło po sesji bezpieczeństwa.'],
    ],
  },
  {
    id: 'stats',
    label: 'Kamienie milowe statystyk',
    needsApi: true,
    items: [
      ...ladder('Trofea łącznie', (n) => `Osiągnij ${n} trofeów łącznie.`, [1000, 5000, 10000, 20000, 35000, 50000, 75000, 100000]),
      ...ladder('Rekord konta', (n) => `Pobij ${n} rekordów osobistych w dostępnych statystykach.`, [1, 3, 5, 10, 20, 35, 50]),
    ],
  },
  {
    id: 'streaks',
    label: 'Serie aktywności',
    items: [
      ...ladder('Seria dzienna', (n) => `Utrzymaj ${n}-dniowy streak.`, [3, 7, 14, 30, 60, 100]),
      ...ladder('Seria tygodniowa', (n) => `Ukończ komplet misji tygodniowych ${n} tygodni z rzędu.`, [2, 4, 8, 12, 26, 52]),
    ],
  },
  {
    id: 'missions',
    label: 'Misje ukończone',
    items: [
      ...ladder('Łowca misji', (n) => `Ukończ ${n} misji.`, [5, 25, 50, 100, 250, 500, 1000, 2000]),
      ...ladder('Mistrz cyklu', (n) => `Ukończ ${n} misji tygodniowych lub miesięcznych.`, [5, 20, 50, 100]),
    ],
  },
  {
    id: 'bc',
    label: 'BrawlCoins zdobyte',
    items: ladder('Skarbnik', (n) => `Zdobądź łącznie ${n} BC z aktywności (bez korekt administratora).`, [100, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000]),
  },
  {
    id: 'ranking',
    label: 'Rankingi',
    items: [
      ['Na liście', 'Pojaw się w dowolnym rankingu BrawlDaily.'],
      ['Top 1000', 'Zakończ okres w pierwszej tysiątce rankingu.'],
      ['Top 100', 'Zakończ okres w pierwszej setce rankingu.'],
      ['Top 10', 'Zakończ okres w pierwszej dziesiątce rankingu.'],
      ['Awans ligowy', 'Awansuj do wyższej ligi platformowej.'],
      ['Weekendowy wojownik', 'Zdobądź punkty w rankingu tygodniowym.'],
      ['Miesięczny maraton', 'Zdobądź punkty w rankingu miesięcznym.'],
      ['Sezonowy uczestnik', 'Uczestnicz w sezonie BrawlDaily.'],
      ['Sezonowy finisz', 'Ukończ sezon BrawlDaily z wynikiem w rankingu.'],
      ['Stałość', 'Zakończ 3 okresy rankingowe z rzędu.'],
    ],
  },
  {
    id: 'community',
    label: 'Znajomi i społeczność',
    items: [
      ['Pierwszy znajomy', 'Zaakceptuj pierwsze zaproszenie do znajomych.'],
      ['Mała paczka', 'Miej 3 znajomych w BrawlDaily.'],
      ['Ekipa', 'Miej 10 znajomych w BrawlDaily.'],
      ['Obserwator', 'Zaobserwuj publiczny profil.'],
      ['Porównanie', 'Porównaj swój profil z innym użytkownikiem za jego zgodą.'],
      ['Dobry duch', 'Otrzymaj 10 pozytywnych reakcji na publiczne osiągnięcia.'],
      ['Zgłaszający', 'Poprawnie zgłoś naruszenie zasad.'],
      ['Przyjazny profil', 'Udostępnij swój publiczny profil.'],
    ],
  },
  {
    id: 'explorer',
    label: 'Eksploracja katalogów',
    needsApi: true,
    items: [
      ['Pierwszy zadymiarz', 'Otwórz profil zadymiarza po jego udostępnieniu w katalogu.'],
      ['Kolekcjoner wiedzy', 'Przejrzyj 10 profili zadymiarzy.'],
      ['Mapowy odkrywca', 'Otwórz 5 potwierdzonych map.'],
      ['Wszechstronny', 'Dodaj do ulubionych element z 3 różnych katalogów.'],
      ['Skórkolog', 'Przejrzyj 10 pozycji katalogu skórek.'],
    ],
  },
  {
    id: 'seasonal',
    label: 'Wydarzenia sezonowe BrawlDaily',
    items: [
      ['Start sezonu', 'Ukończ misję w pierwszym tygodniu sezonu BrawlDaily.'],
      ['Połowa drogi', 'Osiągnij połowę celu sezonowego.'],
      ['Finisz sezonu', 'Ukończ wszystkie cele sezonowe.'],
      ['Sezonowy kolekcjoner', 'Odblokuj 5 kosmetyków sezonowych.'],
      ['Weteran sezonów', 'Weź udział w 3 sezonach.'],
      ['Sezonowy streak', 'Utrzymaj streak przez cały sezon.'],
      ['Wielka seria', 'Ukończ 100 misji w jednym sezonie.'],
      ['Liga sezonu', 'Osiągnij wyższą ligę w sezonie.'],
      ['Pamiątka', 'Odbierz pamiątkę po zakończonym sezonie.'],
    ],
  },
  {
    id: 'secret',
    label: 'Ukryte',
    hidden: true,
    items: [
      ['Nocny marek', 'Odbierz dzienną nagrodę tuż po resecie.'],
      ['Cierpliwość', 'Wróć do BrawlDaily po 30 dniach przerwy.'],
      ['Detektyw', 'Znajdź skrót ukryty w interfejsie.'],
      ['Czytelnik regulaminu', 'Otwórz regulamin i politykę prywatności.'],
      ['Pierwsza rocznica', 'Bądź z BrawlDaily przez rok.'],
    ],
  },
]

export const ACHIEVEMENTS: Achievement[] = FAMILIES.flatMap((f) =>
  f.items.map(([name, condition], i) => {
    const rarity = RARITIES[Math.min(4, Math.floor((i / Math.max(1, f.items.length - 1)) * 4.999))]
    const rarityIdx = RARITIES.indexOf(rarity)
    return {
      id: `${f.id}-${i + 1}`,
      family: f.label,
      name: f.hidden ? name : name,
      condition,
      rarity,
      bc: [5, 15, 30, 60, 120][rarityIdx],
      needsApi: !!f.needsApi,
      hidden: !!f.hidden,
    }
  }),
)

export const ACHIEVEMENT_FAMILIES = FAMILIES.map((f) => f.label)
