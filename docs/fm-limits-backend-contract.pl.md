# Limity FM — notatka integracyjna dla BE

Stan implementacji: **25.11.2026**. Story 15146864.

## 1. Status kontraktu

To jest **propozycja FE do uzgodnienia z BE**. Ekran „Limity FM” wysyła już
żądanie `GET /api/v1/customers/{customerId}/fm-limits`. Dopóki usługa go nie
obsługuje, odpowiada na nie symulator po stronie FE
([simulatedApi.ts](../src/dev/api/simulatedApi.ts)) danymi przykładowymi. Gdy
usługa będzie gotowa, usuwamy linię `fm-limits` z `SIMULATED_PATHS` w
[baseApi.ts](../src/api/baseApi.ts). Eksport .xlsx idzie już do usługi. Adresy, nazwy pól
i kody poniżej są założeniami FE. Zmiana któregokolwiek z nich to po stronie FE
zmiana w jednym pliku (`fmLimits.api.ts` albo `fmLimits.adapter.ts`).

Typy odpowiedzi są w
[fmLimits.types.ts](../src/features/customers/customerLimits/fmLimits.types.ts),
a dane przykładowe w
[fmLimits.fixture.ts](../src/dev/fmLimits/fmLimits.fixture.ts).

## 2. Jak FE pobiera i pokazuje dane

1. Po wejściu na zakładkę „Limity FM” FE wysyła **jedno żądanie** i dostaje
   wszystkie typy limitów klienta.
2. Chipsy (Wszystko, Settlement, Pre - settlement, Money Market) filtrują
   **lokalnie**, po polu `limitType`. Kliknięcie chipsa nie wysyła żądania.
   Wybór nie trafia do adresu URL.
3. FE pokazuje grupy i limity **w kolejności z odpowiedzi**. Nie sortuje, nie
   grupuje i nie stronicuje. Kolejność jest częścią kontraktu.
4. Każda grupa to osobna sekcja. Sekcje są na starcie zwinięte. Zwinięta sekcja
   pokazuje nazwę, „Pokaż wykres” i dwie sumy; tabela pojawia się po rozwinięciu.
5. Sumy nad tabelą („Limit przyznany”, „Limit wykorzystany”) FE bierze
   z odpowiedzi. FE ich nie liczy, bo limity w grupie mogą być w innej walucie
   niż suma.
6. „Odśwież” powtarza to samo żądanie.
7. „Pobierz (xlsx)” wysyła osobne żądanie i **nie przekazuje wybranych
   chipsów**: plik zawsze zawiera wszystkie typy limitów.

## 3. Proponowane żądania

| Operacja      | Żądanie                                               | Uwagi                                        |
| ------------- | ----------------------------------------------------- | -------------------------------------------- |
| Limity FM     | `GET /api/v1/customers/{customerId}/fm-limits`        | Bez parametrów. Zwraca wszystkie typy.       |
| Eksport .xlsx | `GET /api/v1/customers/{customerId}/fm-limits/export` | Nagłówek `Accept-Language`. Bez typu limitu. |

Eksport działa jak eksport listy klientów: odpowiedź to plik, a jego nazwę FE
bierze z `Content-Disposition` (domyślnie `fm-limits.xlsx`). Układ arkusza,
w tym kolumnę odróżniającą limit lokalny od globalnego, buduje BE.

## 4. Proponowana odpowiedź

Płaska lista sześciu grup, w kolejności wyświetlania. Przykład skrócony do
dwóch grup i dwóch limitów w każdej:

```json
{
  "asOf": "2026-06-12",
  "groups": [
    {
      "limitType": "SETTLEMENT",
      "scope": "LOCAL",
      "grantedTotal": 10650000.0,
      "utilizedTotal": 6070500.0,
      "totalCurrency": "PLN",
      "limits": [
        { "name": "Today", "currency": "EUR", "granted": 250000.0, "utilized": 142500.0 },
        { "name": "Tomorrow", "currency": "EUR", "granted": 500000.0, "utilized": 285000.0 }
      ]
    },
    {
      "limitType": "SETTLEMENT",
      "scope": "GLOBAL",
      "grantedTotal": 17040000.0,
      "utilizedTotal": 6986400.0,
      "totalCurrency": "PLN",
      "limits": [
        { "name": "Today", "currency": "EUR", "granted": 400000.0, "utilized": 164000.0 },
        { "name": "Tomorrow", "currency": "EUR", "granted": 800000.0, "utilized": 328000.0 }
      ]
    }
  ]
}
```

| Pole                         | Typ               | Znaczenie                                                                    |
| ---------------------------- | ----------------- | ---------------------------------------------------------------------------- |
| `asOf`                       | data lub `null`   | Dzień, na który obowiązują limity (`RRRR-MM-DD`). Pokazywany jako „Stan na”. |
| `groups[]`                   | lista             | Grupy w kolejności wyświetlania.                                             |
| `groups[].limitType`         | kod               | `SETTLEMENT`, `PRE_SETTLEMENT` albo `MONEY_MARKET`. Po nim filtrują chipsy.  |
| `groups[].scope`             | kod               | `LOCAL` albo `GLOBAL`.                                                       |
| `groups[].grantedTotal`      | liczba lub `null` | Suma „Limit przyznany” nad tabelą.                                           |
| `groups[].utilizedTotal`     | liczba lub `null` | Suma „Limit wykorzystany” nad tabelą.                                        |
| `groups[].totalCurrency`     | kod waluty        | Waluta obu sum.                                                              |
| `groups[].limits[]`          | lista             | Limity w kolejności wyświetlania.                                            |
| `groups[].limits[].name`     | tekst             | Kolumna „Nazwa limitu”, np. `Today`, `>SPOT`, `1M`. Pokazywana bez zmian.    |
| `groups[].limits[].currency` | kod waluty        | Kolumna „Waluta”.                                                            |
| `groups[].limits[].granted`  | liczba lub `null` | Kolumna „Limit przyznany”.                                                   |
| `groups[].limits[].utilized` | liczba lub `null` | Kolumna „Limit wykorzystany”.                                                |

Oczekiwana kolejność grup: Settlement lokalny, Settlement globalny,
Pre-settlement lokalny, Pre-settlement globalny, Money Market lokalny, Money
Market globalny. Oczekiwana kolejność limitów: `Today`, `Tomorrow`, `SPOT`,
`>SPOT` dla Settlement oraz `1M`, `3M`, `6M`, `1Y`, `2Y`, `3Y`, `5Y`, `7Y`,
`10Y`, `>10Y` dla Pre-settlement i Money Market.

Nazwy sekcji („Settlement · Lokalny”) FE składa z tłumaczeń kodów `limitType`
i `scope`. Kod bez tłumaczenia FE pokaże tak, jak przyszedł. Wartość `null`
w kwocie FE pokaże jako „–”.

## 5. Dlaczego płaska lista

Ekran pokazuje zakresy na przemian: Settlement lokalny, Settlement globalny,
Pre-settlement lokalny i tak dalej. Przy dwóch osobnych listach (`local`
i `global`) FE musiałby je przeplatać i sam pilnować kolejności. Przy jednej
liście FE tylko ją wyświetla, a kolejność zostaje w jednym miejscu, po stronie
BE. Jeśli BE woli inny kształt, zmienia się tylko adapter FE.

## 6. Pytania do uzgodnienia

1. Czy sumy nad tabelą przyjdą z BE i w jakiej walucie?
2. Czy `asOf` to data danych? Co przychodzi, gdy dane z danego dnia nie
   dotarły: ostatnie znane wartości, pusta grupa czy brak grupy?
3. Czy kwoty przychodzą jako liczby dziesiętne w jednostce głównej, jak
   założono tutaj? Propozycja dla Facilities używa jednostek mniejszych
   (`…Minor`); warto ustalić jeden sposób dla obu ekranów.
4. Czy nazwy limitów są stałe i takie same w każdym języku?
5. Co dostaje klient bez limitów FM: pustą listę `groups` czy błąd?
6. Czy kody `limitType` i `scope` mogą zostać w proponowanej postaci?
