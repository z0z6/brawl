# Arena Brawl

Darmowa gra zręcznościowa offline w stylu komiksu: 24 zwierzaki, 28 broni, konta graczy i gra ze znajomymi, którzy siedzą obok, bez żadnego serwera.
Wygląda jak europejski album: czysta kreska, spokojne kolory, dymki i napisy „ŁUBUDU!”. Akcja toczy się na miejskim placu, a wszystko, łącznie z postaciami i dźwiękiem, powstaje w kodzie.

## Co jest w grze
- **Trzy tryby**, samemu lub ze znajomymi: *Ostatni na arenie* (każdy na każdego), *Drużyny* (do 20 pokonanych) i *Fale* (współpraca, 10 fal, dwóch bossów).
- **Cztery poziomy trudności**: *Łatwizna*, *Ciut trudniej*, *Trochę trzeba się napocić* i *Jest ciężko*. Im wyżej, tym boty celniej strzelają i lepiej uciekają, a nagrody rosną. Każde konto pamięta swój poziom, w pokoju wybiera go gospodarz.
- **24 postacie** z własnym życiem, szybkością, ulubioną bronią i jedną z 12 supermocy. Siedem jest od razu, resztę zdobywa się za ścinki lub ze skrzynek.
- **28 broni** w czterech rzadkościach: odbijające się, naprowadzane, wybuchające, pułapki, bumerang i inne. Każda ma 5 poziomów.
- **28 perków** (do trzech naraz, 5 poziomów) i **skrzynki na arenie** z jedną z 13 niespodzianek.
- **Rozwój**: poziom konta, poziom każdej postaci i punkty na życie, atak, szybkość i super.
- **Skrzynki z nagrodami**, 38 osiągnięć i 12 odznak w czterech stopniach. Ścinki zarabia się tylko graniem.
- **Konta i zapis**: kilka kont na urządzeniu, zapis automatyczny, trzy zapisy ręczne na konto, dokończenie przerwanego meczu, przenoszenie konta plikiem.

## Gra ze znajomymi
Jedna osoba wybiera **Ze znajomymi → Załóż grę**, reszta **Dołącz**. Telefon gospodarza liczy grę, więc nie potrzeba serwera ani internetu.

| Połączenie | Kiedy | Uwagi |
| --- | --- | --- |
| Wi-Fi | wszyscy w jednej sieci albo na hotspocie jednego telefonu | do 8 osób, najpłynniej |
| Wi-Fi Direct | nie ma routera | do 8 osób, zależnie od telefonu; gospodarz akceptuje połączenie |
| Bluetooth | nie ma Wi-Fi | do 5 osób, bez parowania |

Gdy sieć (np. szkolna lub hotelowa) nie pozwala telefonom widzieć się nawzajem, użyjcie hotspotu albo Wi-Fi Direct.
*Równe szanse* w pokoju wyłącza poziomy, więc nowy gracz ma te same liczby co stary. W przeglądarce grę sieciową można wypróbować w dwóch oknach obok siebie.

## APK z GitHuba
1. Wrzuć pliki do repozytorium, razem z ukrytym folderem `.github/`.
2. Zakładka **Actions** → **Build Android APK**. Uruchamia się po każdym pushu albo przyciskiem *Run workflow*.
3. Pobierz artefakt **ArenaBrawl-debug-apk** i zainstaluj `app-debug.apk` na telefonie (Android 7 lub nowszy).

### Stały podpis
Android zaktualizuje grę bez kasowania kont tylko wtedy, gdy nowe APK ma ten sam podpis co stare. Klucz jest w sekrecie repozytorium, nie w kodzie:
**Settings → Secrets and variables → Actions → New repository secret**, nazwa `ARENA_SIGNING_KEY`, wartość: cała zawartość pliku z kluczem.
Trzymaj kopię tego pliku w bezpiecznym miejscu i nikomu go nie wysyłaj. Bez niego nie da się wydać aktualizacji.
Gdy sekretu nie ma, APK też się zbuduje, ale z jednorazowym podpisem.

## Windows i Linux
Każda budowa w zakładce Actions daje też **ArenaBrawl-windows** (przenośny EXE, bez instalacji) i **ArenaBrawl-linux** (AppImage).
- Komputer i telefony grają razem przez Wi-Fi: wystarczy ta sama sieć i ta sama wersja gry.
- Windows przy pierwszym założeniu gry zapyta o zaporę. Trzeba zezwolić w sieciach prywatnych. SmartScreen może ostrzec przed nieznanym wydawcą, bo plik nie ma płatnego certyfikatu.
- EXE trzyma konta w folderze `ArenaBrawl-dane` obok siebie. AppImage trzyma je w `~/.config/Arena Brawl`.
- AppImage trzeba oznaczyć jako wykonywalny: `chmod +x ArenaBrawl-*.AppImage`.
- F11 włącza pełny ekran.

Kod jest w `desktop/`: `lan.js` mówi tym samym protokołem co `Hub.kt` i `WifiLan.kt`, więc zmiana jednego wymaga zmiany drugiego.

    cd desktop
    npm install
    npm start

## Gra w przeglądarce
Otwórz `app/src/main/assets/index.html`. To cała gra w jednym pliku, działa bez internetu.

## Sterowanie
| | Dotyk | Komputer |
| --- | --- | --- |
| Ruch | lewa połowa ekranu | WASD lub strzałki |
| Strzał | prawa połowa: przeciągnij i puść, stuknięcie = auto-celowanie | mysz |
| Super | okrągły przycisk | spacja lub prawy przycisk myszy |
| Pauza | przycisk w rogu | Esc |
| Dźwięk | przycisk w rogu | M |

## Co gdzie jest
| Plik w `web/src` | Zawartość |
| --- | --- |
| `data.js` | **katalog gry**: postacie, bronie, perki, supermoce, skrzynki, osiągnięcia, odznaki. Tu się dodaje i przestraja |
| `game.js` | zasady: ruch, trafienia, boty, tryby. Nic tu nie rysuje |
| `profile.js` | konta, nagrody, rozwój, zapis i odczyt |
| `net.js` | pokój i synchronizacja gry sieciowej |
| `link.js` | łącza: Android albo drugie okno przeglądarki |
| `ui.js` | ekrany poza areną |
| `heroes.js`, `props.js` | modele postaci, broni i pocisków oraz ich animacja |
| `world.js` | podłoga, ściany, krzaki, otoczenie, kisiel |
| `comic.js`, `ink.js` | miejski plac i scena w menu; kontury i przygaszenie barw |
| `shapes.js`, `icons.js` | kolory (`C`), kształty, bryły i cieniowanie; znaki i odznaki |
| `fx.js` | pociski, konfetti, gwiazdki, skrzynki, tarcze, linia celowania |
| `view.js` | kamera, światło, menu 3D, miniatury |
| `hud.js`, `index.html` | napisy, paski, dymki, szkielet strony |
| `style.css`, `komiks.css` | układ ekranów; komiksowa oprawa |
| `audio.js` | dźwięki i muzyka z syntezatora |

| Plik w `app/src/main/java/pl/arenabrawl` | Zawartość |
| --- | --- |
| `Hub.kt` | wymiana wiadomości między telefonami |
| `WifiLan.kt`, `DirectLan.kt`, `BluetoothLan.kt` | trzy sposoby łączenia |
| `LanBridge.kt`, `AppBridge.kt` | łącznik z grą: sieć, zgody, pliki zapisu |
| `Game.kt`, `GameView.kt` | pierwsza wersja gry w Kotlinie, nieużywana |

Po zmianie w `web/src`:

    cd web
    npm ci
    npm test        # mecze bez grafiki, konta, gra sieciowa z opóźnieniem
    npm run trudnosc # jak często wygrywa ten sam gracz na każdym poziomie trudności
    npm run balance # turniej botów: kto wygrywa za często
    npm run build   # składa app/src/main/assets/index.html

GitHub Actions robi te kroki sam.

## Licencje
Modele, wzory, dźwięki i muzyka powstają w kodzie gry. Z zewnątrz pochodzą tylko:
- three.js, licencja MIT
- kroje pisma Dela Gothic One i Grandstander, licencja SIL OFL 1.1
- esbuild, licencja MIT, używany tylko przy budowaniu
