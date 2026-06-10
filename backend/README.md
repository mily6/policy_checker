# Architektura Backendu

Backend jest podzielony na aplikacje Django wg logiki biznesowej. Widoki API (views) powinny pozostać wąskie ("thin"); reguły biznesowe i procesy powinny znajdować się w serwisach (services) lub w czystych modułach Pythona, co ułatwia ich testowanie.

## Aplikacje (Apps)

- `apps.system` obsługuje operacyjne endpointy, takie jak healthcheck (sprawdzanie stanu aplikacji).
- `apps.users` odpowiada za użytkowników, role i logikę domenową powiązaną z uprawnieniami (RBAC).
- `apps.purchase_requests` odpowiada za wnioski zakupowe.
- `apps.policies` zajmuje się politykami i ich wersjami.
- `apps.rules` zarządza zapisanymi definicjami reguł.
- `apps.evaluations` zawiera historię ewaluacji i zrzuty (snapshots) decyzji.
- `apps.comments` odpowiada za komentarze do wniosków.
- `apps.attachments` zarządza załącznikami do wniosków.
- `apps.overrides` posiada ręczne nadpisywanie decyzji systemowych.
- `apps.audit` odpowiada za zdarzenia audytowe (audit events).
- `apps.dashboard` zarządza endpointami dotyczącymi metryk operacyjnych.
- `apps.rules_engine` to czysta paczka w Pythonie przeznaczona do deterministycznego wykonywania reguł.

## Konfiguracja Routingów API

- Adresy URL projektu są zdefiniowane w pliku `config.urls`.
- Adresy API są pogrupowane w `config.api_urls`.
- Poziom tras (routes) zdefiniowanych dla pojedynczej aplikacji powinien być dostępny przez jej plik `urls.py`, gdy aplikacja zaczyna wystawiać nowe endpointy.

## Dane Demonstracyjne

Uruchom idempotentną komendę zasilającą bazę (seed) zaraz po nałożeniu migracji:

```bash
python manage.py seed_demo
```

Komenda tworzy demonstracyjne role, użytkowników, opublikowane wersje polityk oraz reguły na podstawie wymagań rekrutacyjnych. Wszyscy demonstracyjni użytkownicy otrzymują hasło
`PolicyChecker123!`, o ile nie dostarczysz flagi `--password`.