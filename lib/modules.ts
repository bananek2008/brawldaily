export type Blocker = 'db' | 'auth' | 'api' | 'source' | 'assets'

export const BLOCKER_LABEL: Record<Blocker, string> = {
  db: 'Baza danych (nie podłączona)',
  auth: 'Logowanie i konta (nie skonfigurowane)',
  api: 'Połączenie z danymi Brawl Stars (brak)',
  source: 'Potwierdzone, zatwierdzone źródło treści (brak)',
  assets: 'Legalne materiały graficzne z licencją (brak)',
}

export type ModuleDef = {
  title: string
  summary: string
  blockers: Blocker[]
  plan: string[]
}

export const MODULES: Record<string, ModuleDef> = {
  wallet: {
    title: 'BrawlCoins',
    summary: 'BrawlCoins to punkty BrawlDaily, niezależne od waluty Brawl Stars. Nie mają wartości pieniężnej i nie da się ich przenieść do gry.',
    blockers: ['db', 'auth'],
    plan: [
      'Księga transakcji tylko do dopisywania (append-only), korekty jako nowe wpisy',
      'Atomowy odbiór nagrody z kluczem idempotencji i limitami',
      'Historia z powodem, źródłem i saldem przed/po',
    ],
  },
  rankings: {
    title: 'Rankingi',
    summary: 'Rankingi BrawlDaily, nie rankingi gry. Punktacja liczona wyłącznie z aktywności zdobytej, bez korekt administratora i kont testowych.',
    blockers: ['db', 'auth'],
    plan: [
      'Globalny, znajomych, tygodniowy, miesięczny, sezonowy i dożywotni',
      'Remisy: wynik, czas osiągnięcia, następnie deterministyczny podział',
      'Ligi platformowe o własnych nazwach, snapshoty historyczne i metodologia',
      'Ukryty profil nie ujawnia żadnych danych',
    ],
  },
  friends: {
    title: 'Znajomi',
    summary: 'Znajomi BrawlDaily są niezależni od znajomych w grze.',
    blockers: ['db', 'auth'],
    plan: [
      'Szukanie po dokładnej nazwie użytkownika, zaproszenia, akceptacja, blokowanie, zgłoszenia',
      'Prywatność per pole: wszyscy / znajomi / tylko ja',
      'Brak wiadomości prywatnych bez pełnej moderacji',
    ],
  },
  brawlers: {
    title: 'Zadymiarze',
    summary: 'Katalog zadymiarzy.',
    blockers: ['api', 'assets'],
    plan: [
      'Nazwa, rzadkość i klasa tylko jeśli potwierdzone, z datą źródła',
      'Bez wymyślonych statystyk i bez grafik bez licencji',
    ],
  },
  skins: {
    title: 'Skórki',
    summary: 'Katalog skórek wymaga legalnego źródła nazw i grafik. Bez wymyślonych cen i rotacji.',
    blockers: ['source', 'assets'],
    plan: ['Nazwa, powiązany zadymiarz, atrybucja i licencja'],
  },
  maps: {
    title: 'Mapy',
    summary: 'Mapy i rotacje tylko jeśli źródło je potwierdza.',
    blockers: ['source', 'assets'],
    plan: ['Mapa powiązana z trybem, bez przewidywania rotacji'],
  },
  clubs: {
    title: 'Kluby',
    summary: 'Dane klubów.',
    blockers: ['api'],
    plan: ['Wyszukiwarka klubu i jego profil'],
  },
  analytics: {
    title: 'Statystyki',
    summary: 'Wykresy historii powstają z regularnych snapshotów zebranych za zgodą użytkownika. Interpolacja nie jest przedstawiana jako pomiar.',
    blockers: ['api', 'db', 'auth'],
    plan: [
      'Historia trofeów, delta, rekord i trend z podanym zakresem danych',
      'Porównanie kont tylko dla publicznych pól i za zgodą',
      'Każdy wykres z legendą i alternatywą tekstową',
    ],
  },
  wrapped: {
    title: 'BrawlDaily Wrapped',
    summary: 'Podsumowanie tygodnia, miesiąca lub roku liczone z realnych snapshotów i aktywności w serwisie.',
    blockers: ['api', 'db', 'auth'],
    plan: ['Pokazuje okres i brakujące dane; bez zgadywania zwycięstw czy czasu gry'],
  },
  favorites: {
    title: 'Ulubione',
    summary: 'Zapisuj elementy katalogów, do których chcesz wracać.',
    blockers: ['db', 'auth'],
    plan: ['Ulubione zapisane na koncie, synchronizowane między urządzeniami'],
  },
  reports: {
    title: 'Zgłoszenia',
    summary: 'Zgłaszanie naruszeń i odwołania od decyzji moderacji.',
    blockers: ['db', 'auth'],
    plan: ['Kolejka moderacji, audyt, odwołania'],
  },
  faq: {
    title: 'FAQ',
    summary: 'BrawlCoins to punkty BrawlDaily bez wartości pieniężnej. Tag gracza jest identyfikatorem, nie dowodem własności konta.',
    blockers: [],
    plan: [
      'Czy BC mają wartość? Nie. To wyłącznie punkty BrawlDaily.',
      'Czy podam hasło do gry? Nigdy. BrawlDaily nigdy o nie nie prosi.',
      'Dlaczego konto jest „niepotwierdzone”? Bez wiarygodnej metody weryfikacji własności nie nadajemy odznaki.',
    ],
  },
  help: {
    title: 'Pomoc',
    summary: 'Pomoc i kontakt zostaną udostępnione razem z backendem zgłoszeń.',
    blockers: ['db'],
    plan: ['Formularz zgłoszeń i baza wiedzy'],
  },
}
