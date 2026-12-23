# Arena Brawl

Darmowa gra zręcznościowa offline: Ty kontra 6 botów, wygrywa ostatni na arenie.
Świat i postacie są złożone ze stosów kolorowego papieru, z motywami w stylu ludowej wycinanki.

## APK z GitHuba
1. Wrzuć pliki do repozytorium, razem z ukrytym folderem `.github/`.
2. Zakładka **Actions** → **Build Android APK**. Uruchamia się po każdym pushu albo przyciskiem *Run workflow*.
3. Pobierz artefakt **ArenaBrawl-debug-apk** i zainstaluj `app-debug.apk` na telefonie (Android 7 lub nowszy).

## Gra w przeglądarce
Otwórz `app/src/main/assets/index.html`. To cała gra w jednym pliku, działa bez internetu.

## Sterowanie
| | Dotyk | Komputer |
| --- | --- | --- |
| Ruch | lewa połowa ekranu | WASD lub strzałki |
| Strzał | prawa połowa: przeciągnij i puść, stuknięcie = auto-celowanie | mysz |
| Super | okrągły przycisk | spacja lub prawy przycisk myszy |
| Dźwięk | przycisk w rogu | M |

## Co gdzie jest
| Plik w `web/src` | Zawartość |
| --- | --- |
| `game.js` | zasady i liczby: HP, obrażenia, boty, strefa. Nic tu nie rysuje |
| `heroes.js` | siedem postaci i ich animacja |
| `world.js` | podłoga, ściany, krzaki, otoczenie, kisiel |
| `paper.js` | kolory (`C`), wycinanie kształtów, materiał papieru |
| `fx.js` | pociski, konfetti, gwiazdki mocy, linia celowania |
| `view.js` | kamera, światło, menu 3D |
| `hud.js`, `style.css`, `index.html` | napisy, paski, ekrany |
| `audio.js` | dźwięki i muzyka z syntezatora |

Po zmianie w `web/src`:

    cd web
    npm ci
    npm test        # 200 meczów bez grafiki
    npm run build   # składa app/src/main/assets/index.html

GitHub Actions robi te kroki sam.

## Licencje
Modele, wzory, dźwięki i muzyka powstają w kodzie gry. Z zewnątrz pochodzą tylko:
- three.js, licencja MIT
- kroje pisma Dela Gothic One i Grandstander, licencja SIL OFL 1.1
- esbuild, licencja MIT, używany tylko przy budowaniu
