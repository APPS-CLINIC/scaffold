# Biblioteka wykresów — przegląd (story 15299974, część 1)

Stan na 30.11.2026. Wersje, licencje, daty wydań i wsparcie React 19 pochodzą z publicznego
rejestru npm. Funkcje oznaczone jako wbudowane sprawdziłem w dokumentacji i w definicjach typów
paczek. Wszystko, co oznaczone ❔, trzeba potwierdzić w spike'u. Dostępność w rejestrze firmowym
sprawdza komenda z sekcji [Sprawdzenie rejestru firmowego](#sprawdzenie-rejestru-firmowego).

## Czego wymaga wykres

Biblioteka musi obsłużyć cały opis z ticketu, chociaż PoC części 1 obejmuje tylko dane dzienne.

- Wykres kombinowany na wspólnej osi: słupki skumulowane (wykorzystany → dostępny → przekroczony,
  liczone od 0; przekroczony zaczyna się od poziomu limitu przyznanego) oraz linie (limit przyznany,
  w danych miesięcznych i rocznych także maksymalne wykorzystanie).
- Trzy ujęcia: dane dzienne, miesięczne i roczne, przełączane chipsami. Na raz widać jedno ujęcie.
- Serie włączane i wyłączane checkboxami przy legendzie. Bez zaznaczonych serii zostaje pusta
  siatka i osie.
- Popup po kliknięciu słupka (nie po najechaniu): pokazuje tylko zaznaczone serie z kwotą i walutą,
  zamyka się przyciskiem „x”, otwarty jest najwyżej jeden.
- Scroll w poziomie powyżej 60 kolumn. W danych dziennych zakres dochodzi do 365 dni.
- Etykiety osi X po polsku i angielsku: `DD Mmm RRRR`, `Mmm RRRR`, `RRRR`.
- Eksport wykresu do PNG robi front. Plik xlsx generuje backend.
- Waluta zawsze ta z umowy danego limitu, bez przewalutowania.
- Wygląd zgodny z Figmą (kolory, linia kreskowana i kropkowana, szerokość słupków), ustawiany
  konfiguracją, a nie plikami nadpisującymi CSS biblioteki.

## Kryteria spoza funkcji

- Licencja, którą bank może używać (najlepiej MIT albo Apache-2.0).
- Wsparcie produkcyjne: regularne wydania i łatanie podatności, projekt nie jest porzucony.
- Dostępność w firmowym rejestrze npm.
- Zgodność z obecnym stosem (React 19, IWA na PrimeReact) i ilość własnego kodu do utrzymania.
- Możliwość testowania w jsdom (Vitest i Testing Library).

## Funkcje z ticketu

✅ wbudowane · 🔧 własny kod · ⚠️ częściowo · ❌ brak · ❔ do sprawdzenia

| Biblioteka                    | Słupki skumulowane + linia                        | Serie z checkboxów   | Popup na klik                             | Scroll > 60 kolumn                                             | PNG                                                      | Oś X PL/EN            | Styl konfiguracją |
| ----------------------------- | ------------------------------------------------- | -------------------- | ----------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------- | --------------------- | ----------------- |
| PrimeReact `Chart` (Chart.js) | ✅                                                | ✅ `hidden`          | 🔧 `onClick` + własny popup               | 🔧 kontener z przewijaniem, oś Y przewija się razem z wykresem | ✅ `toBase64Image()`                                     | ✅ `ticks.callback`   | ✅                |
| Recharts                      | ✅ `ComposedChart`                                | ✅ `hide`            | ✅ `trigger="click"`, przycisk „x” własny | 🔧 kontener z przewijaniem albo `Brush`                        | 🔧 SVG → canvas                                          | ✅ `tickFormatter`    | ✅                |
| visx (Airbnb)                 | 🔧 `BarStack` + `LinePath`                        | 🔧                   | 🔧                                        | 🔧 (oś Y może stać w miejscu)                                  | 🔧 SVG → canvas                                          | ✅                    | ✅                |
| Apache ECharts                | ✅                                                | ✅ `legend.selected` | ✅ `triggerOn: 'click'`                   | ✅ `dataZoom`, oś Y stoi w miejscu                             | ✅ `getDataURL()`                                        | ✅ wbudowany `langPL` | ✅                |
| Highcharts                    | ✅                                                | ✅                   | ✅ `point.events.click`                   | ✅ `scrollablePlotArea`                                        | ✅ lokalnie (wyłączyć zapasowy serwer eksportu dostawcy) | ✅                    | ✅                |
| ApexCharts                    | ✅                                                | ✅                   | ✅ `dataPointSelection`                   | ⚠️ tylko zoom i przesuwanie                                    | ✅                                                       | ✅                    | ✅                |
| Nivo                          | ❌ jeden typ na wykres, linia jako własna warstwa | ✅                   | ✅ `onClick`                              | 🔧                                                             | 🔧                                                       | ✅                    | ✅                |
| AG Charts Community           | ✅                                                | ✅                   | ✅ `nodeClick`                            | ⚠️ zoom i nawigator tylko w płatnej wersji Enterprise          | ❔                                                       | ✅                    | ✅                |
| D3 (bez nakładki)             | 🔧                                                | 🔧                   | 🔧                                        | 🔧                                                             | 🔧                                                       | 🔧                    | 🔧                |

## Nakładanie warstw

Nasz przypadek to jeden stos trzech słupków i jedna lub dwie linie na tej samej osi Y. Każda
biblioteka z wbudowanym wykresem kombinowanym robi to natywnie: nie trzeba rysować kilku wykresów
od zera i nakładać ich na siebie. Tabela pokazuje, jak daleko można pójść dalej.

| Biblioteka          | Słupki, linie i obszary na jednej osi | Kilka osobnych stosów | Linie i pasy odniesienia (np. poziom limitu) | Własna warstwa rysowana   | Kolejność warstw      | Druga oś Y   |
| ------------------- | ------------------------------------- | --------------------- | -------------------------------------------- | ------------------------- | --------------------- | ------------ |
| Chart.js            | ✅ typ ustawiany per seria            | ✅ `stack`            | ✅ wtyczka `chartjs-plugin-annotation` (MIT) | ✅ wtyczki (canvas)       | ✅ `order`            | ✅           |
| Recharts            | ✅ `ComposedChart`                    | ✅ `stackId`          | ✅ `ReferenceLine`, `ReferenceArea`          | ✅ `Customized`, `shape`  | ✅ `zIndex`           | ✅ `yAxisId` |
| visx                | 🔧 dowolne, składane z prymitywów     | 🔧                    | 🔧                                           | ✅ to podstawa biblioteki | ✅ kolejność w SVG    | 🔧           |
| ECharts             | ✅                                    | ✅ `stack`            | ✅ `markLine`, `markArea`                    | ✅ seria `custom`         | ✅ `z`, `zlevel`      | ✅           |
| Highcharts          | ✅                                    | ✅ `stack`            | ✅ `plotLines`, `plotBands`                  | ✅ `renderer`             | ✅ `zIndex`           | ✅           |
| ApexCharts          | ✅                                    | ✅ `group`            | ✅ `annotations`                             | ❔                        | ❔                    | ✅           |
| Nivo                | ❌ jeden typ na wykres                | ❌                    | ⚠️                                           | ✅ `layers`               | ✅ kolejność `layers` | ❌           |
| AG Charts Community | ✅                                    | ✅ `stackGroup`       | ✅ `crossLines`                              | ❔                        | ❔                    | ✅           |
| D3 (bez nakładki)   | 🔧                                    | 🔧                    | 🔧                                           | 🔧                        | 🔧                    | 🔧           |

## Licencja, utrzymanie i dopasowanie do projektu

| Biblioteka                    | Licencja                                             | Ostatnie wydanie              | React 19 | Render       | Testy w jsdom                                | Własny kod | Ocena                                                                           |
| ----------------------------- | ---------------------------------------------------- | ----------------------------- | -------- | ------------ | -------------------------------------------- | ---------- | ------------------------------------------------------------------------------- |
| PrimeReact `Chart` (Chart.js) | MIT                                                  | `chart.js` 4.6.2 · 23.11.2026 | ✅       | canvas       | ⚠️ testujemy konfigurację i mapowanie danych | mało       | ✅ Pasuje do stosu: `primereact/chart` już jest, trzeba dodać tylko `chart.js`. |
| Recharts                      | MIT                                                  | 3.11.3 · 29.11.2026           | ✅       | SVG          | ✅                                           | średnio    | ✅ Rezerwa: deklaratywny, łatwy w testach, bez wbudowanego PNG i scrolla.       |
| visx                          | MIT                                                  | 4.0.0 · 11.06.2026            | ✅       | SVG          | ✅                                           | dużo       | ⚠️ Pełna kontrola, ale osie, scroll, popup i PNG piszemy i utrzymujemy sami.    |
| Apache ECharts                | Apache-2.0                                           | 6.1.0 · 19.05.2026            | ✅       | canvas / SVG | ❔                                           | mało       | ✅ Najwięcej gotowych funkcji; duża paczka, rozmiar do zmierzenia.              |
| Highcharts                    | komercyjna                                           | 13.1.1 · 20.09.2026           | ✅       | SVG          | ✅                                           | mało       | ⚠️ Tylko jeśli bank ma już licencję.                                            |
| ApexCharts                    | podwójna: darmowa tylko przy przychodzie < 2 mln USD | 8.9.2 · 27.11.2026            | ✅       | SVG          | ❔                                           | mało       | ❌ Bank musi kupić licencję.                                                    |
| Nivo                          | MIT                                                  | 0.99.0 · 23.05.2025           | ✅       | SVG / canvas | ✅                                           | średnio    | ❌ Brak wykresu kombinowanego, wersja 0.x, ponad rok bez wydania.               |
| AG Charts Community           | MIT (Enterprise płatna)                              | 14.3.0 · 04.11.2026           | ✅       | canvas       | ❔                                           | mało       | ⚠️ Scroll i zoom tylko w płatnej wersji.                                        |
| D3 (bez nakładki)             | ISC                                                  | —                             | —        | SVG          | ✅                                           | najwięcej  | ❌ visx daje to samo w modelu Reacta.                                           |

## Wniosek

Do spike'u proponuję dwie biblioteki. W obu powstanie ta sama mała kanwa: 365 dni danych testowych,
4 serie, popup na klik, scroll i PNG. Porównamy rozmiar paczki, testy i zgodność z Figmą.

1. **PrimeReact `Chart` (Chart.js 4):** pasuje do obecnego stosu, ma licencję MIT, wbudowany PNG
   i wymaga najmniej własnego kodu.
2. **Apache ECharts:** ma najwięcej gotowych funkcji (scroll ze stojącą osią Y, popup na klik, PNG,
   polskie etykiety) i licencję Apache.

Rezerwą jest Recharts. Highcharts wchodzi w grę tylko wtedy, gdy bank ma licencję. Wynik spike'u
trafi do ADR.

## Otwarte pytania

1. Czy IWA ma komponent wykresu (np. udostępnia PrimeReact `Chart`) i które paczki są w rejestrze
   firmowym? Odpowiedź daje komenda niżej.
2. Gdy użytkownik odznaczy „wykorzystany”, czy słupki „dostępny” i „przekroczony” mają zostać na
   swojej wysokości, czy spaść do zera? W Chart.js i ECharts ukryta seria domyślnie wypada ze
   stosu. Zostawienie na wysokości wymaga słupków zakresowych (`[od, do]`), które Chart.js
   i Recharts mają wbudowane.
3. Czy PNG ma zawierać legendę i numer facility, czy sam obszar wykresu?

## Sprawdzenie rejestru firmowego

Komendę wkleja się do PowerShella w katalogu głównym repozytorium (tam, gdzie jest `package.json`
i ewentualnie `.npmrc`). Nie trzeba zapisywać pliku skryptu, więc polityka wykonywania skryptów
nie przeszkadza.

Dla każdej paczki komenda:

1. Pyta skonfigurowany rejestr o najnowszą wersję (`npm view`).
2. Instaluje tę wersję w osobnym katalogu tymczasowym, razem z zależnościami i zależnościami peer.
   To pokazuje, czy da się pobrać całe drzewo, a nie tylko metadane.

Instalacja działa z `--ignore-scripts`, więc żaden skrypt instalacyjny się nie uruchamia.
Repozytorium nie jest zmieniane, a katalog tymczasowy na końcu jest usuwany. Całość trwa kilka
minut.

```powershell
$pkgs = 'chart.js', 'react-chartjs-2', 'recharts', '@visx/xychart', 'echarts', 'echarts-for-react',
        'highcharts', '@highcharts/react', 'apexcharts', 'react-apexcharts', '@nivo/bar', 'ag-charts-react', 'd3'
$root = (Get-Location).Path
$tmp = Join-Path $env:TEMP ('chart-check-' + (Get-Random))
Write-Host "Rejestr: $(npm config get registry)"
$rows = foreach ($p in $pkgs) {
  Write-Host "Sprawdzam $p ..."
  $v = npm view $p version 2>$null | Select-Object -Last 1
  if ($LASTEXITCODE -ne 0 -or -not $v) {
    $err = npm view $p version 2>&1 | Out-String
    [pscustomobject]@{ Paczka = $p; Wersja = '-'; Rejestr = 'NIE'; Instalacja = '-'
                       Blad = [regex]::Match($err, 'code (E[A-Z0-9]+)').Groups[1].Value }
    continue
  }
  $dir = Join-Path $tmp ($p -replace '[@/]', '_')
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  if (Test-Path (Join-Path $root '.npmrc')) { Copy-Item (Join-Path $root '.npmrc') $dir }
  Set-Content -Path (Join-Path $dir 'package.json') -Value '{"name":"chart-check","version":"1.0.0","private":true}'
  Push-Location $dir
  $out = npm install "$p@$v" --ignore-scripts --no-audit --no-fund 2>&1 | Out-String
  $ok = $LASTEXITCODE -eq 0
  Pop-Location
  [pscustomobject]@{ Paczka = $p; Wersja = $v; Rejestr = 'TAK'; Instalacja = $(if ($ok) { 'TAK' } else { 'NIE' })
                     Blad = [regex]::Match($out, 'code (E[A-Z0-9]+)').Groups[1].Value }
}
Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
$rows | Format-Table -AutoSize -Wrap
```

Druga komenda sprawdza, czy obecne zależności projektu już zawierają bibliotekę wykresów i czy IWA
coś z niej udostępnia:

```powershell
npm ls chart.js primereact echarts recharts highcharts
Get-ChildItem node_modules\iwa-react-components -Recurse -File -Include *.js, *.d.ts -ErrorAction SilentlyContinue |
  Select-String -CaseSensitive -List -Pattern 'primereact/chart', 'chart\.js', '\bChart\b' |
  Select-Object -First 20 Path, LineNumber
```

Jak czytać wynik:

- `Rejestr = NIE` z kodem `E404`: paczki nie ma w rejestrze.
- `E401` lub `E403`: brak dostępu albo paczka jest zablokowana, np. przez skaner podatności.
- `Rejestr = TAK`, `Instalacja = NIE`: rejestr zna paczkę, ale nie da się pobrać jej lub którejś
  z jej zależności. Kod błędu wskazuje przyczynę.
- `Wersja` niższa niż w tabeli wyżej: kopia rejestru jest opóźniona.
- Pusty wynik drugiej komendy: IWA nie udostępnia komponentu wykresu.

### Wynik z rejestru firmowego

| Paczka            | Wersja w rejestrze | W rejestrze | Instaluje się | Kod błędu |
| ----------------- | ------------------ | ----------- | ------------- | --------- |
| chart.js          |                    |             |               |           |
| react-chartjs-2   |                    |             |               |           |
| recharts          |                    |             |               |           |
| @visx/xychart     |                    |             |               |           |
| echarts           |                    |             |               |           |
| echarts-for-react |                    |             |               |           |
| highcharts        |                    |             |               |           |
| @highcharts/react |                    |             |               |           |
| apexcharts        |                    |             |               |           |
| react-apexcharts  |                    |             |               |           |
| @nivo/bar         |                    |             |               |           |
| ag-charts-react   |                    |             |               |           |
| d3                |                    |             |               |           |
