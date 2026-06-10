# Architektura (Architecture)

Aplikacja Policy Checker dzieli się na backend oparty o framework Django i bibliotekę DRF oraz frontend wykorzystujący React i Vite. Backend zarządza stanem polityk, systemem ewaluacji i możliwością prowadzenia działań audytowych. Frontend to operacyjny kokpit służący do wprowadzania wniosków (request intake), zarządzania panelem opinii (review), obsługiwanym cyklem życia polityk oraz widokiem w inspektorze logów audytu.

## Kształt Backendu (Backend Shape)

- Aplikacja `apps.purchase_requests` jest odpowiedzialna za wersje robocze wniosków, procedury przesyłania, przejścia w obrębie panelu opinii (review) oraz tworzy endpointy służące do działań nad wnioskiem.
- Aplikacja `apps.policies` zajmuje się politykami, procesem wersjonowania i cyklem życia: szkicami, przekazywaniem polityk do weryfikacji, publikowaniem i archiwizowaniem.
- Aplikacja `apps.rules` zarządza definicjami zapisanych reguł w systemie i odpowiada za endpoint "piaskownicy reguł" (rule playground).
- Aplikacja `apps.rules_engine` zbudowana jest w czystym języku Python - pozbawiona zaleceń od ORM. Przyjmuje ona listę obciążeń generowanych przez reguły ze stałymi danymi wejściowymi i decyduje poprzez deterministyczne rezultaty.
- Aplikacja `apps.evaluations` zachowuje w sobie historię dokonywanych ewaluacji, dopasowania reguł oraz migawki z działań na danych wejściowych i wynikowych.
- Aplikacja `apps.audit` zapamiętuje zbiór modyfikowalnych logów służących dla mechanizmów powtarzalności rekonstrukcji działania.
- Aplikacja `apps.dashboard` analizuje widzialne na poziomie ekranu agregaty w tym na przykład te definiujące najczęściej odpalane reguły.
- Aplikacja `apps.users` przechowuje role użytkowników i zajmuje się zarządzaniem wszelkiego rodzajami praw do poszczególnych obiektów.

Warstwa API (Views) pozostaje zwężona (thin). Podejmowane decyzje przy użyciu procedur Workflow ubrane są w modułach pomocniczych (services), chociaż sam silnik reguł może podlegać przetestowaniu w pełni niezależnym trybie omijając zasoby z Django.

## Przepływ Wniosku (Request Flow)

1. Użytkownik zapisuje roboczą treść swojego wniosku (draft).
2. Proces przesyłania weryfikuje czy niezbędne i wymagane pola we wniosku zostały zapisane prawidłowo.
3. Backend z wykorzystaniem danych otrzymanych przez wniosek zapisuje po stronie backendu i otrzymanych dokumentów parametry potrzebne do podjęcia decyzji.
4. Funkcje polityk uwzględnionych i aktywowanych do egzekucji polegają opinii wykonywanej przez procedurę umieszczoną w `apps.rules_engine`.
5. Powstały proces decyzyjny podąża wraz ze wsparciem metodyki ewaluacyjnej `PolicyEvaluation`, przechowując kopie danych wejściowych i procedur operacyjnych po powiązanych ścieżkach dopasowania do reguł decyzyjnych.
6. Status wypracowany dla konkretnego wniosku jest przydzielony poprzez deterministyczną decyzję przypisaną w obrębie ewaluacji i reguł.
7. Procedury z wykorzystaniem logów audytowych raportują zaistniałą operację po uwzględnieniu zdarzeń pod postacią zebranych metadanych.
8. Braki ze zgromadzonymi logami dają możliwość przydzielenia dodatkowych dokumentów w trybie ponownego zaopiniowania zgłoszenia (resubmit).

## Cykl Życia Polityk (Policy Lifecycle Flow)

1. Posiadacz uprawnienia własności do polityk decyzyjnych generuje nowe modyfikacje wersji szkicu, chociaż same polityki weryfikowane mogą również otrzymać nową roboczą treść wersji (draft version).
2. Wytworzone nowe wersje robocze definiowane regułami dają możliwość wprowadzenia zmian, odtworzeń lub usunięcia ich o ile proces modyfikacyjny zlokalizowany pozostaje jako forma szkicowa w stanie `DRAFT`.
3. Posiadacz nowej procedury roboczej jest zmuszony wyeksportować i zgłosić daną wersję do ostatecznej oceny panelu opinii.
4. Przedmiot wsparty zatwierdzeniem opiniowanym dostaje opcje modyfikacji poprzez przycisk powalający dokonać finalnego potwierdzenia do publicznej świadomości (publish) ewentualnie odrzucając na stan procedur zapisów jako dane w trybie audytowym (archive).
5. Opublikowanie wersji do finalnego wymogu zrzuca stare, przestarzałe dokumenty odrzucając te procedury od bieżących ustaleń na podstawie wewnątrz modyfikowanej polityki.
6. Starsze, lub porzucone przedmioty definiowanych reguł są odseparowane celem stworzenia procedury zorientowanej audytowo (audit history).

## Kształt Frontendu (Frontend Shape)

- Moduły przypisane procedurom ulokowanym w strukturze plików z grupy `src/api/*` generują funkcje wsparte typowanymi klientami procedur wymaganym logowaniu w asyście wspartym obroną zapobiegawczą systemowi wymaganym do zabezpieczenia kluczem opartym na architekturze procedur uwierzytelniania CSRF.
- Metoda strukturalna i kompilująca ulokowana pod procesem w pliku `src/App.tsx` odtwarza mechanizmy z powiązaniem interfejsów panelu kokpitowego (dashboard), procedur wprowadzonych na linii zapisu wdrożonych opinii w procesie aplikacji zgłoszeniowym (request intake i queue), jak chociaż zorientowanych na definicje wprowadzonych testowych placów zabaw z grupy oceny generowanych decyzji do poszczególnych zgłoszeń audytowych.
- Procedury testujące środowiska działające wraz z aplikacjami wspartymi procesem środowiska Playwright pozwalają wyłonić faktycznie testowe realne możliwości operacyjnych zadań postawionych przy procesie wygenerowanym za asystą wygenerowanych działań dla Django pod współpracą na wprost frontowego wdrożenia wraz ze środowiskiem generowanym do procesów za asystą metod e2e (End-to-End verification).

## Granice Danych (Data Boundaries)

- Rezerwuary pod przypięte zdarzenia ewaluacyjne po opinii generowanego działania na zapleczu nie podlegają kasowaniu ani zamienianiu do poszczególnych rekordów.
- Rejestry logów działających za powiązaniem po uwzględnieniu dopasowania opinii przechowują definicje w innej ramie decyzyjnej za opcjonalnym zbiorem wspartym systemem ewaluacyjnym, żeby podarować czyste zorientowanie i agregowanie logów na panelu kontrolnym dla lepszej możliwości poinformowania o zapadniętej opinii.
- Przepływy opinii do definiowanych testowo regulaminów pod pojęciem procedur poddawanych kontroli klonowane były po nowszych ścieżkach wymuszanych poprzez system do ominięcia powiązanych modyfikacji nadpisywanych logik z wdrążonym regulaminem o ostatecznym uprawnieniu wdrożonym do głównej kontroli pod uprawnienie wygenerowane z góry procesami definicji pod wpływem operacyjnym na opublikowanych procedurach.
- Zdarzenia działające według systemu wsparte o system w postaci raportu definiują przypisane dokumenty wsparte po zapotrzebowaniach zgrupowanych metadanych aby zmniejszyć presję na podpinaniu się z powiązaniami pod definicyjną mapę w systemach pod powiązaniem zaprezentowanej wiedzy po mapach wyjściowych.