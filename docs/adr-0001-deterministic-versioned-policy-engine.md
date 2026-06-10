# ADR 0001: Deterministyczny, Wersjonowany Silnik Polityk

## Status

Zaakceptowano (Accepted).

## Kontekst

Wersja MVP aplikacji rekrutacyjnej musi prezentować niezawodne decyzje oparte o polityki dla wniosków zakupowych i vendor requests. Decyzje muszą być w pełni wyjaśnialne, powtarzalne i podlegające pod audyt. Twórcy polityk potrzebują także rozwijać i modyfikować reguły w taki sposób, aby nie zmieniać historycznych, już podjętych decyzji.

## Decyzja

Zastosowanie deterministycznego silnika reguł popartego wersjonowanymi rekordami polityk i reguł.

- Reguły przechowywane są jako zbiory warunków i efektów w formacie JSON i przypinane do wersji polityki (`PolicyVersion`).
- Jedynie włączone reguły (enabled rules) pochodzące z opublikowanych wersji polityk (published policy versions) brane są pod uwagę w procesie decyzyjnym podczas składania wniosku.
- Silnik reguł napisano w czystym języku Python; odbiera on gotowe parametry wejściowe z regułami i dokonuje ewaluacji.
- Każde przesłanie wniosku tworzy nowy obiekt `PolicyEvaluation` ze zrzutami (snapshot) danych wejściowych i wyjściowych, powiązaniami z używanymi wersjami polityk i dokładnymi dopasowaniami reguł.
- Wersje robocze polityk (Draft) to jedyne wersje, które można modyfikować. Publikacja danej wersji ustanawia ją bieżącą oraz automatycznie archiwizuje poprzednie opublikowane wersje.

## Konsekwencje

- Ewaluacje historyczne można zrekonstruować w dowolnym momencie bez ponownego uruchamiania mutowalnych definicji polityk.
- Działanie reguł może być testowane jednostkowo bez uruchamiania środowiska Django czy bazy danych.
- API jest w stanie dokładnie określić, które reguły zostały, a które nie zostały dopasowane, co jest niezwykle ważne dla recenzentów i audytorów.
- Aby zmienić działanie opublikowanych polityk, autorzy muszą utworzyć nową wersję roboczą (draft version).
- Zapisywanie modyfikacji reguł wymaga wykonania walidacji na etapie operacji "write", aby zabezpieczyć payload JSON i zachować jego wykonywalność.

## Alternatywy Zbadane w Procesie Projektowania

- Sztywno zaprogramowane (hard-coded) serwisy Django dla każdej polityki: Z początku to prostsze podejście, ale niesie ryzyko nieśledzonych wersji i utraty możliwości edycji z poziomu UI.
- Decyzje oparte na Modelach Językowych (LLM-based policy decisions): Bardziej elastyczne, lecz niedostatecznie deterministyczne z perspektywy wymogów dla audytu i samej aplikacji rekrutacyjnej.
- Zależności od zewnętrznego silnika reguł (External rules engine): Potężne, niemniej jednak znacznie cięższe niż niezbędne wymogi dla wersji MVP, a także mniej przezroczyste w procesie tworzenia testów.