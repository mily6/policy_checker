# Rules Engine (Silnik Reguł)

Czysta paczka (package) w Pythonie zarezerwowana do deterministycznej logiki ewaluacji reguł.

Świadomie nie została zainstalowana jako "aplikacja" (app) w Django. Silnik powinien przyjmować zwykłe wejściowe struktury danych i definicje reguł, a następnie zwracać objaśnienia podjętych decyzji bez bezpośredniego sięgania do bazy danych.

## Obsługiwane Operatory

- `equals`
- `not_equals`
- `greater_than`
- `greater_or_equal`
- `less_than`
- `less_or_equal`
- `contains`
- `not_contains`
- `is_empty`
- `is_not_empty`
- `in`
- `not_in`

## Obsługiwane Efekty (Effects)

- `APPROVE`
- `REQUIRE_REVIEW`
- `REJECT`
- `REQUIRE_FIELD`
- `ADD_RISK_POINTS`
- `ADD_REASON_CODE`

Priorytety decyzji są deterministyczne:

`REJECTED > MISSING_INFORMATION > REQUIRES_REVIEW > APPROVED`.