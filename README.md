# Policy Checker

Recruitment MVP do deterministycznego, wersjonowanego i audytowalnego sprawdzania polityk dla wniosków zakupowych i oprogramowania (vendor requests).

## Co prezentuje projekt

- Deterministyczna ewaluacja polityk z wyjaśnialnymi dopasowaniami reguł oraz zrzutami (snapshots) danych wejściowych i wyników.
- Wersjonowane polityki i reguły z cyklem życia: szkic (draft), recenzja, publikacja i archiwizacja.
- RBAC dla wnioskodawców (requesters), recenzentów (reviewers), właścicieli polityk (policy owners), osób zatwierdzających polityki (policy approvers), audytorów i administratorów.
- Ręczna recenzja, ponowne przesyłanie brakujących dowodów, komentarze, załączniki oraz historia nadpisywania (override history).
- Metryki operacyjne na dashboardzie, w tym najczęściej uruchamiane reguły i trendy brakujących informacji.
- Rzeczywisty przepływ E2E w przeglądarce oparty o Django i Vite.

## Szczegółowy Stos Technologiczny i Architektura (Tech Stack & Architecture)

Projekt został zaprojektowany z naciskiem na niezawodność, bezpieczeństwo i łatwość audytowania, co jest kluczowe w systemach decyzyjnych klasy Enterprise.

### Backend (Logika i API)
- **Python & Django**: Wybrane ze względu na szybkość wytwarzania oprogramowania (rapid development), dojrzały ORM (mapowanie obiektowo-relacyjne) oraz wbudowane mechanizmy bezpieczeństwa.
- **Django REST Framework (DRF)**: Służy do szybkiego budowania API. Zapewnia solidną warstwę serializacji danych i obsługę zapytań HTTP.
- **Autoryzacja oparta na sesjach (Session Auth) + CSRF**: Zamiast popularnych tokenów JWT, system opiera się na bezpieczniejszych ciasteczkach sesyjnych (HttpOnly) i tokenach Anti-CSRF. Zapobiega to atakom typu XSS i kradzieży tokenów, co jest standardem bezpieczeństwa gdy frontend i backend działają w tej samej domenie.
- **Własny Silnik Reguł (Rules Engine)**: Logika decyzyjna została napisana w "czystym" Pythonie, bez zależności od bazy danych i ORM. Dzięki temu jest **deterministyczna** (dla tych samych danych zawsze zwróci ten sam wynik), ekstremalnie szybka i łatwa do testowania jednostkowego.
- **drf-spectacular (OpenAPI / Swagger)**: Służy do automatycznego generowania żywej dokumentacji API (`/api/docs/`). Stanowi tzw. *Single Source of Truth* dla programistów frontendu i ułatwia testowanie endpointów prosto z przeglądarki.

### Baza Danych i Przechowywanie Danych
- **PostgreSQL 16 (w Dockerze)**: Wydajna relacyjna baza danych. Wybrana, ponieważ natywnie, szybko i bezbłędnie obsługuje pola typu `JSONField`.
- **JSONFields**: W projekcie intensywnie wykorzystywane są zrzuty danych w formacie JSON (tworzenie *snapshotów*). Wnioski, reguły i wyniki ewaluacji są zapisywane w JSON-ie w momencie podejmowania decyzji, co gwarantuje pełną **niezmienność i audytowalność** – nawet jeśli ktoś później usunie lub zmieni politykę, historia wygenerowanej decyzji pozostanie nienaruszona.

### Frontend (Warstwa Wizualna)
- **React**: Użyty do budowy responsywnego, deklaratywnego interfejsu (Single Page Application).
- **TypeScript**: Narzuca ścisłe typowanie danych w kodzie frontendu. Dzięki temu odzwierciedla kontrakty API (np. interfejsy wniosków i polityk), co drastycznie redukuje ilość błędów na etapie kompilacji, zanim kod trafi do przeglądarki.
- **Vite**: Ekstremalnie szybki bundler, który zastąpił starszego Webpacka. Zapewnia natychmiastowe odświeżanie kodu (HMR) w czasie pracy (Dev) i błyskawiczną kompilację do wersji produkcyjnej (Build).

### Testowanie i Jakość Kodu (Testing & QA)
Podejście do testowania w projekcie opiera się na popularnej "piramidzie testów" oraz ciągłej analizie statycznej.

- **Backend - `pytest` + `pytest-django`**: Zestaw testów izolowanych (korzystających z czyszczonej w locie, testowej bazy danych). Wykorzystuje *fixtures* do szybkiego tworzenia ról i użytkowników, testując całe ścieżki i uprawnienia (RBAC) bez włączania serwera.
- **Frontend - `vitest` + `React Testing Library`**: Testy integracyjne UI opierające się na zachowaniu, a nie na implementacji (klikają i wpisują tekst tak, jak zrobiłby to człowiek). Bardzo szybkie dzięki mockowaniu funkcji `fetch` – nie wymagają włączonego backendu, by sprawdzić wszystkie walidacje formularzy.
- **Testy E2E (End-to-End) - `Playwright`**: Testy odpalające prawdziwą przeglądarkę przeciwko żywemu serwerowi Django i Vite. Upewniają się, że cała sieć naczyń połączonych działa poprawnie (tzw. happy path i error handling).
- **Analiza statyczna (Linters)**: 
  - **`ruff`**: Ultraszybki linter do Pythona napisany w języku Rust, kontrolujący dobre praktyki i formatowanie.
  - **`eslint`**: Analizator kodu wychwytujący potencjalne usterki i "martwy kod" w React/TS.

### Infrastruktura
- **Docker & Docker Compose**: Gwarantuje, że projekt uruchomi się w 10 sekund i będzie działał identycznie na komputerze każdego programisty, niezależnie od tego czy używa Windowsa, Maca czy Linuxa. Orkiestruje jednoczesne działanie kontenerów bazy danych, API oraz frontendu.

## Lokalne Środowisko Programistyczne (Local Development)

Backend:

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements-dev.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Docker:

```bash
docker compose up --build
```

**Inicjalizacja bazy danych w Dockerze:**
Otwórz nowy terminal (gdy docker działa) i uruchom poniższe komendy, aby wgrać migracje i stworzyć konta testowe:

```bash
docker compose exec backend python manage.py migrate
docker compose exec backend python manage.py seed_demo
```

## Przydatne adresy URL

- Backend healthcheck: `http://localhost:8000/api/health/`
- Dokumentacja Swagger: `http://localhost:8000/api/docs/`
- Frontend: `http://localhost:5173/`
- Schemat OpenAPI: `cd backend && python manage.py spectacular --file /tmp/opencode/policy-checker-openapi.yml --validate`

## Dokumentacja

- Architektura: [`docs/architecture.md`](docs/architecture.md)
- Rejestr decyzji projektowych: [`docs/adr-0001-deterministic-versioned-policy-engine.md`](docs/adr-0001-deterministic-versioned-policy-engine.md)
- Skrypt demonstracyjny (Demo script): [`docs/demo-script.md`](docs/demo-script.md)
- Przykłady użycia API: [`docs/api-examples.md`](docs/api-examples.md)

## Użytkownicy demonstracyjni

Po wykonaniu `python manage.py seed_demo`, dostępne są następujące konta testowe:

- `requester@example.com`
- `reviewer@example.com`
- `policy-owner@example.com`
- `policy-approver@example.com`
- `auditor@example.com`
- `admin@example.com`

Domyślne hasło: `PolicyChecker123!`.

## Bramki Jakości (Quality Gates)

Backend:

```bash
cd backend
pytest
ruff check .
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py spectacular --file /tmp/opencode/policy-checker-openapi.yml --validate
```

Frontend:

```bash
cd frontend
npm run test
npm run test:e2e
npm run lint
npm run build
```