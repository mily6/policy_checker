# Skrypt Demonstracyjny (Demo Script)

Wykorzystaj ten przepływ, aby zaprezentować wersję MVP w procesie weryfikacji rekrutacyjnej.

## Przygotowanie (Setup)

1. Uruchom backend oraz frontend.
2. Uruchom `python manage.py migrate` oraz `python manage.py seed_demo` w folderze `backend/`, jeśli baza danych jest pusta.
3. Otwórz `http://localhost:5173/`.
4. Zaloguj się jako demonstracyjny administrator (demo admin) z hasłem `PolicyChecker123!`.

## Przebieg Prezentacji (Demo Flow)

1. Pokaż panel główny (dashboard).
2. Wskaż metryki operacyjne, filtry kolejki, najczęściej uruchamiane reguły i przełącznik ról (role switcher).
3. Utwórz wniosek dla usługi SaaS, która przetwarza dane osobowe, ale nie posiada umowy powierzenia przetwarzania danych (DPA).
4. Prześlij wniosek do ewaluacji (Submit it for evaluation).
5. Pokaż status `NEEDS_INFORMATION`, decyzję `MISSING_INFORMATION`, dopasowane reguły, brakujące pola, zrzut danych wejściowych i historię ewaluacji.
6. Prześlij załącznik (DPA) w panelu aktywności.
7. Ponownie prześlij dokumentację (Resubmit evidence).
8. Pokaż nowy wpis w historii ewaluacji i zaktualizowaną ścieżkę z decyzją `IN_REVIEW`.
9. Wprowadź ręczną decyzję recenzenta (manual reviewer decision) i pokaż historię ręcznych nadpisań (manual override history).
10. Otwórz panel roboczy polityk (policy workbench).
11. Utwórz nową politykę, utwórz jej szkic, dodaj lub edytuj regułę, wyślij do recenzji, a następnie opublikuj lub zarchiwizuj ją logując się jako approver/admin.
12. Uruchom piaskownicę reguł (rule playground) na przykładowych danych i pokaż wynik deterministycznie dopasowanej reguły.
13. Otwórz log audytów i zademonstruj niezmienne zdarzenia dla przesyłania wniosków, ewaluacji, komentarzy, załączników oraz akcji na politykach.

## Sugerowane Zrzuty Ekranu (Suggested Screenshots)

- Dashboard z metrykami operacyjnymi i najczęściej używanymi regułami.
- Formularz tworzenia wniosku z podglądem struktury danych dla API (payload preview).
- Ekran wniosku ze statusem "missing-information" pokazujący dopasowane reguły.
- Moduł przesyłania dokumentów i karta ponownej ewaluacji (resubmit card).
- Historia ewaluacji ze starymi i nowymi decyzjami.
- Kontrolki cyklu życia polityk (policy workbench lifecycle controls).
- Wynik działania piaskownicy reguł (rule playground).
- Lista zdarzeń z logów audytowych.

## Argumenty do omówienia (Talking Points)

- Deterministyczne reguły zapobiegają niejasnym decyzjom (opaque decisioning).
- Zrzuty (snapshots) ewaluacji pozwalają na odtworzenie historycznych decyzji.
- Szkicowanie nowych wersji (draft) zapobiega przypadkowej mutacji opublikowanego wcześniej zachowania.
- RBAC skutecznie rozdziela możliwości wnioskowania, recenzowania, tworzenia polityk i audytu.
- Scenariusze E2E pokrywają kompletną pętlę postępowania w przypadku brakujących dokumentów komunikując się z rzeczywistymi usługami backendowymi.