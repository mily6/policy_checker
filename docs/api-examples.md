# Przykłady API

Przykłady zakładają, że backend działa pod adresem `http://localhost:8000`, a użytkownik jest uwierzytelniony w sesji Django. Pełny schemat i definicje znajdziesz w dokumentacji Swaggera pod adresem `/api/docs/`.

## Logowanie (Login)

```bash
curl -i -X POST http://localhost:8000/api/auth/login/ \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"PolicyChecker123!"}'
```

## Tworzenie Szkicu Wniosku (Create A Draft Request)

```bash
curl -X POST http://localhost:8000/api/requests/ \
  -H 'Content-Type: application/json' \
  -d '{
    "title": "Acme Analytics renewal",
    "description": "Annual analytics platform subscription.",
    "type": "NEW_SOFTWARE",
    "category": "SAAS",
    "annual_cost": 8000,
    "currency": "EUR",
    "department": "Marketing",
    "vendor_name": "Acme Analytics",
    "vendor_country": "US",
    "vendor_risk": "MEDIUM",
    "processes_personal_data": true,
    "data_categories": ["customer emails", "usage logs"],
    "data_classification": "PERSONAL_DATA",
    "has_dpa": false,
    "personal_data_transfer_outside_eea": true,
    "security_questionnaire_required": false,
    "urgency": "NORMAL",
    "justification": "Needed for reporting continuity."
  }'
```

## Przesyłanie Wniosku do Ewaluacji (Submit A Request For Evaluation)

```bash
curl -X POST http://localhost:8000/api/requests/<request-id>/submit/
```

Odpowiedź zawiera status wniosku, decyzję i szczegóły najnowszej ewaluacji. Pełna historia jest dostępna pod adresem:

```bash
curl http://localhost:8000/api/requests/<request-id>/evaluations/
```

## Recenzowanie Wniosku (Review A Request)

```bash
curl -X POST http://localhost:8000/api/requests/<request-id>/review/ \
  -H 'Content-Type: application/json' \
  -d '{
    "action": "APPROVE",
    "reason": "Reviewer approved after validating evidence.",
    "comment": "Evidence is sufficient.",
    "visibility": "PUBLIC"
  }'
```

## Tworzenie Polityki i Wersji Szkicowej (Create A Policy And Draft Version)

```bash
curl -X POST http://localhost:8000/api/policies/ \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Vendor risk exceptions",
    "description": "Routes risky vendors for review.",
    "domain": "VENDOR_RISK"
  }'
```

```bash
curl -X POST http://localhost:8000/api/policies/<policy-id>/create_version/ \
  -H 'Content-Type: application/json' \
  -d '{"change_summary":"Adjust review threshold.","clone_from_current":true}'
```

## Tworzenie Reguły w Wersji Szkicowej (Create A Rule On A Draft Version)

```bash
curl -X POST http://localhost:8000/api/rules/ \
  -H 'Content-Type: application/json' \
  -d '{
    "policy_version_id": <draft-version-id>,
    "name": "High vendor risk requires review",
    "description": "Routes high-risk vendors to Procurement.",
    "severity": "WARNING",
    "condition_joiner": "ALL",
    "condition": {
      "conditions": [
        {"field":"vendor_risk","operator":"equals","value":"HIGH"}
      ]
    },
    "effect": [
      {"type":"REQUIRE_REVIEW","approver":"PROCUREMENT_MANAGER"}
    ],
    "reason": "High-risk vendors require Procurement review.",
    "enabled": true,
    "priority": 50
  }'
```

## Cykl Życia Wersji Polityki (Policy Version Lifecycle)

```bash
curl -X POST http://localhost:8000/api/policy-versions/<version-id>/submit_for_review/
curl -X POST http://localhost:8000/api/policy-versions/<version-id>/publish/
curl -X POST http://localhost:8000/api/policy-versions/<version-id>/archive/
```

## Piaskownica Reguł (Rule Playground)

```bash
curl -X POST http://localhost:8000/api/rules/test/ \
  -H 'Content-Type: application/json' \
  -d '{
    "policy_version_id": null,
    "input_data": {
      "category": "SAAS",
      "annual_cost": 8000,
      "currency": "EUR",
      "vendor_country": "US",
      "processes_personal_data": true,
      "has_dpa": false,
      "personal_data_transfer_outside_eea": true,
      "urgency": "NORMAL"
    }
  }'
```

## Dashboard i Audyt (Dashboard And Audit)

```bash
curl http://localhost:8000/api/dashboard/summary/
curl 'http://localhost:8000/api/audit/events/?ordering=-occurred_at'
```