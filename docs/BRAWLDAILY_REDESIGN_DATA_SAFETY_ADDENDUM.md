# BrawlDaily — obowiązkowy aneks bezpieczeństwa redesignu

> Ten aneks ma wyższy priorytet niż redesign, estetyka, refaktoryzacja i szybkość wdrożenia. W razie konfliktu należy zachować dane oraz dotychczasowe działanie produktu.

## 1. Zakaz utraty danych

BrawlDaily ma istniejących użytkowników i rzeczywiste dane produkcyjne. Bezwzględnie nie wolno:
- usuwać, czyścić, resetować ani nadpisywać rekordów użytkowników lub danych produkcyjnych;
- wykonywać `DROP`, `TRUNCATE`, masowego `DELETE`, resetu bazy ani seedowania danych demonstracyjnych na produkcji;
- zmieniać identyfikatorów użytkowników, kluczy głównych, relacji, identyfikatorów zewnętrznych ani mapowania kont bez kompatybilnego, zatwierdzonego planu;
- zmieniać schematu, typów kolumn, enumów, bucketów, kolekcji lub kluczy storage w sposób mogący unieważnić istniejące dane;
- zastępować rzeczywistych danych mockami, fixture'ami lub wartościami domyślnymi;
- zmieniać sald BrawlCoins, zakupów, nagród, postępu, osiągnięć, ekwipunku ani historii transakcji;
- usuwać kont nieaktywnych, osieroconych lub pozornie zduplikowanych.

## 2. Audyt przed zmianami

Najpierw odczytaj rzeczywisty kod i konfigurację. Ustal:
- bazę danych, backend i usługi przechowujące dane;
- tabele/kolekcje, klucze, relacje, indeksy i constraints;
- miejsca przechowywania kont, profili, sesji, walut, zakupów, postępu, misji, osiągnięć, znajomych, klubów, rankingów i ustawień;
- logowanie, autoryzację, role, uprawnienia i RLS (jeśli występuje);
- endpointy, server actions, webhooki, zadania cykliczne i integracje zapisujące/odczytujące dane;
- istniejące migracje, backupy, staging i procedury odtwarzania.

Nie zakładaj technologii ani schematu. Nie ujawniaj sekretów, tokenów, haseł ani danych osobowych w logach, raportach, promptach lub commitach.

## 3. Backup i migracje

Przed jakąkolwiek zmianą backendu, schematu, migracji lub przepływu zapisu potwierdź istnienie aktualnego, możliwego do odtworzenia backupu. Jeśli nie możesz go wykonać lub zweryfikować, zatrzymaj ryzykowny zakres.

Zmiany schematu są dopuszczalne tylko wtedy, gdy są niezbędne i nie da się ich wykonać w UI:
1. Preferuj migracje addytywne — najpierw dodawaj, nie usuwaj.
2. Zachowaj kompatybilność starego i nowego formatu danych.
3. Przetestuj migrację na kopii reprezentatywnych danych.
4. Porównaj liczbę rekordów, relacje, wartości krytyczne i integralność przed/po.
5. Zapewnij idempotencję, transakcje, obsługę błędów i bezpieczne ponowienie.
6. Przygotuj i zweryfikuj plan rollbacku. Rollback kodu nie cofa automatycznie zmian w bazie.
7. Nie uruchamiaj migracji produkcyjnych ani poleceń administracyjnych bez wyraźnej autoryzacji właściciela projektu.

## 4. UI first — zachowaj istniejące kontrakty

Preferuj zmiany w komponentach prezentacyjnych, CSS, layoutach i tokenach. Zachowaj endpointy, kontrakty API, nazwy i typy pól, semantykę odpowiedzi, kody błędów, walidację, server actions, hooks, event handlers, query keys, cache/invalidation, realtime, middleware, RLS, CSRF, rate limiting i kontrole uprawnień. Nie przenoś sekretów do kodu klienta ani nie osłabiaj zabezpieczeń.

Nie usuwaj ani nie obchodź mechanizmów biznesowych tylko dlatego, że utrudniają redesign. Lista danych do ochrony obejmuje wszystkie istniejące dane, w szczególności konta, profile, sesje, powiązania kont, BrawlCoins i ledger, zakupy, nagrody, ekwipunek, misje, postęp, osiągnięcia, znajomych, zaproszenia, blokady, kluby, członkostwa, rankingi, statystyki, Wrapped, ulubione, zgłoszenia i ustawienia. Rzeczywisty schemat projektu jest źródłem prawdy.

## 5. Testy blokujące wydanie

Przed uznaniem redesignu za ukończony porównaj trasy, funkcje i kluczowe ścieżki przed/po. Przetestuj:
- rejestrację, logowanie, wylogowanie, odświeżanie sesji i dostęp do istniejących kont;
- odczyt/zapis profilu i ustawień;
- przyznawanie i wydawanie waluty, zakupy, nagrody, misje, osiągnięcia i ekwipunek;
- znajomych, kluby, rankingi i pozostałe istniejące funkcje;
- uprawnienia i izolację danych pomiędzy użytkownikami;
- podwójne zapisy, częściowe zapisy i obsługę błędów;
- testy, lint, typecheck i build dostępne w projekcie.

Każdy regres danych, logowania, autoryzacji lub logiki biznesowej blokuje wydanie. Nie oznaczaj testu jako zaliczonego, jeśli go nie wykonano. Nie deklaruj bezpieczeństwa danych bez dowodów.

## 6. Bezpieczny workflow

Pracuj na osobnej gałęzi i przez Pull Request. Wprowadzaj małe, logiczne zmiany. Nie łącz redesignu z niepowiązanym refaktoringiem backendu. Nie wdrażaj na produkcję, nie uruchamiaj automatycznego deployu i nie zmieniaj konfiguracji produkcyjnej bez autoryzacji. Jeśli nie rozumiesz skutków zmiany dla danych, kont, autoryzacji lub logiki biznesowej — zatrzymaj się, przeanalizuj zależności i zaproponuj bezpieczniejszą alternatywę.

## Priorytety

1. Integralność i poufność danych użytkowników.
2. Ciągłość działania kont, logowania i funkcji biznesowych.
3. Bezpieczeństwo i kompatybilność istniejącej architektury.
4. Dopiero potem redesign UI/UX i refaktoryzacja.
