// Katalog gry: postacie, bronie, supermoce, perki, niespodzianki, skrzynki, osiągnięcia, odznaki.
// Same liczby i teksty, zero grafiki. Chcesz coś dodać lub przestroić? Zacznij tutaj.

export const RARITY = [
  { name: 'Zwykłe', color: '#8fb8c9' },
  { name: 'Rzadkie', color: '#3f8cff' },
  { name: 'Epickie', color: '#b04df0' },
  { name: 'Legendarne', color: '#ffb916' },
];

// bez prototypu, żeby klucz z cudzego zapisu nie trafił w nic poza listą
const index = list => Object.assign(Object.create(null), Object.fromEntries(list.map((x, i) => { x.i = i; return [x.key, x]; })));

// ---------- postacie ----------
// hp i spd to mnożniki (1 = 3600 życia i prędkość 270). sup: supermoc, fav: ulubiona broń (+8% obrażeń).
// Siedem pierwszych jest dostępnych od razu, resztę zdobywa się za ścinki albo ze skrzynek.
export const HEROES = [
  { key: 'kogut', name: 'Kogut Kuba', line: 'Pieje przed każdym strzałem', color: '#ff3b2f', hp: 1.1, spd: 1, sup: 'nova', fav: 'tuba', rar: 0, price: 0 },
  { key: 'jez', name: 'Jeżyna', line: 'Nie podchodź bez rękawiczek', color: '#7a35d6', hp: 1.06, spd: 0.96, sup: 'shield', fav: 'igly', rar: 0, price: 0 },
  { key: 'lis', name: 'Lis Ryży', line: 'Zawsze ma plan B i plan C', color: '#ff7a1a', hp: 0.96, spd: 1.06, sup: 'ghost', fav: 'gwiazdki', rar: 0, price: 0 },
  { key: 'zubr', name: 'Żubr Bronek', line: 'Spokojny. Do czasu', color: '#2b59f5', hp: 1.24, spd: 0.88, sup: 'dash', fav: 'korek', rar: 0, price: 0 },
  { key: 'zaba', name: 'Żaba Rechotka', line: 'Skacze najwyżej w całym stawie', color: '#9fdc2c', hp: 1, spd: 1.04, sup: 'pull', fav: 'klej', rar: 0, price: 0 },
  { key: 'sowa', name: 'Sowa Hukma', line: 'Widzi cię nawet w krzakach. Prawie', color: '#e8175d', hp: 0.95, spd: 1, sup: 'barrage', fav: 'guziki', rar: 0, price: 0 },
  { key: 'bobr', name: 'Bóbr Tamek', line: 'Buduje tamy i napięcie', color: '#ffb916', hp: 1.14, spd: 0.94, sup: 'mines', fav: 'pinezki', rar: 0, price: 0 },
  { key: 'zajac', name: 'Zając Myk', line: 'Mrugniesz i już go nie ma', color: '#b9a48c', hp: 0.92, spd: 1.14, sup: 'dash', fav: 'proca', rar: 0, price: 400 },
  { key: 'krowa', name: 'Krowa Mećka', line: 'Łaciata i uparta', color: '#ff8ec4', hp: 1.14, spd: 0.9, sup: 'heal', fav: 'zszywacz', rar: 0, price: 400 },
  { key: 'ges', name: 'Gęś Gęgawa', line: 'Syczy, zanim zaatakuje', color: '#fff6e6', hp: 1.02, spd: 1.05, sup: 'barrage', fav: 'pioro', rar: 0, price: 400 },
  { key: 'kret', name: 'Kret Kopacz', line: 'Nie widzi problemu', color: '#4a4468', hp: 1.14, spd: 0.96, sup: 'mines', fav: 'dziurkacz', rar: 0, price: 500 },
  { key: 'wilk', name: 'Wilk Wyjec', line: 'Wyje tylko do refrenu', color: '#7d8fa8', hp: 1.02, spd: 1.03, sup: 'rage', fav: 'spinacze', rar: 1, price: 900 },
  { key: 'dzik', name: 'Dzik Dzidek', line: 'Najpierw biegnie, potem myśli', color: '#8a5a3c', hp: 1.2, spd: 0.95, sup: 'dash', fav: 'walec', rar: 1, price: 900 },
  { key: 'wiewiorka', name: 'Wiewióra Ruda', line: 'Chowa orzechy i urazy', color: '#d9531e', hp: 0.92, spd: 1.12, sup: 'rain', fav: 'bibula', rar: 1, price: 900 },
  { key: 'bocian', name: 'Bocian Klekot', line: 'Wrócił na sezon i po punkty', color: '#f2f0ea', hp: 1.04, spd: 1.04, sup: 'nova', fav: 'linijka', rar: 1, price: 1000 },
  { key: 'zolw', name: 'Żółw Tuptuś', line: 'Dojdzie. Kiedyś na pewno', color: '#1ea64b', hp: 1.2, spd: 0.8, sup: 'shield', fav: 'pieczec', rar: 1, price: 1000 },
  { key: 'baran', name: 'Baran Bodzio', line: 'Argumentuje czołem', color: '#f0e2c4', hp: 1.14, spd: 0.96, sup: 'frost', fav: 'sople', rar: 1, price: 1100 },
  { key: 'borsuk', name: 'Borsuk Bartek', line: 'Kopie dołki. Pod kimś', color: '#3a3f4d', hp: 1.08, spd: 0.97, sup: 'rage', fav: 'cyrkiel', rar: 2, price: 1800 },
  { key: 'gacek', name: 'Nietoperz Gacek', line: 'Wisi i knuje', color: '#56249f', hp: 0.92, spd: 1.12, sup: 'ghost', fav: 'serpentyna', rar: 2, price: 1800 },
  { key: 'rak', name: 'Rak Nieborak', line: 'Wycofuje się do przodu', color: '#ff5a3c', hp: 1.16, spd: 0.92, sup: 'pull', fav: 'nozyczki', rar: 2, price: 1900 },
  { key: 'rys', name: 'Ryś Rysiek', line: 'Cichy jak kartka na dywanie', color: '#e0a55a', hp: 0.98, spd: 1.1, sup: 'ghost', fav: 'zurawie', rar: 2, price: 2000 },
  { key: 'mis', name: 'Miś Barnaba', line: 'Obudzony za wcześnie', color: '#a5602c', hp: 1.16, spd: 0.88, sup: 'heal', fav: 'ul', rar: 2, price: 2000 },
  { key: 'los', name: 'Łoś Leon', line: 'Zajmuje całą drogę', color: '#6b4a34', hp: 1.26, spd: 0.93, sup: 'frost', fav: 'wiatraczek', rar: 3, price: 3500 },
  { key: 'smok', name: 'Smok Siarek', line: 'Nie je baranów. Już nie', color: '#14a37f', hp: 1.12, spd: 1, sup: 'breath', fav: 'ziew', rar: 3, price: 4000 },
];
export const HERO = index(HEROES);
export const START_HEROES = HEROES.filter(h => !h.price).map(h => h.key);

export const SUPERS = {
  nova: { name: 'Konfetti dookoła', desc: 'Szesnaście pocisków we wszystkie strony.' },
  shield: { name: 'Karton', desc: 'Przez 5 s tarcza przyjmuje 1700 obrażeń i oddaje część z nich.' },
  ghost: { name: 'Kalka', desc: 'Znikasz na 5 s, biegniesz szybciej, a pierwszy strzał boli mocniej.' },
  dash: { name: 'Szarża', desc: 'Pędzisz przed siebie i taranujesz każdego po drodze.' },
  pull: { name: 'Lep', desc: 'Przyciągasz pobliskich wrogów i spowalniasz ich.' },
  barrage: { name: 'Ryza papieru', desc: 'Trzy szybkie wachlarze pocisków.' },
  mines: { name: 'Pole pinezek', desc: 'Rozrzucasz dookoła osiem pinezek.' },
  heal: { name: 'Plaster', desc: 'Leczysz siebie i sojuszników w pobliżu.' },
  rage: { name: 'Szał nożyczek', desc: 'Przez 5 s strzelasz bez przeładowania, szybciej i mocniej.' },
  rain: { name: 'Deszcz bibuły', desc: 'Siedem bomb spada na najbliższego wroga.' },
  frost: { name: 'Szron', desc: 'Fala mrozu rani i mocno spowalnia wszystkich wokół.' },
  breath: { name: 'Ognisty oddech', desc: 'Szeroki stożek ognia, który przechodzi przez wrogów.' },
};

// ---------- bronie ----------
// p: pociski, sp: kąt między nimi, dmg: obrażenia, v: prędkość, r: zasięg, mag: magazynek, rl: sekundy na nabój.
// Cechy dodatkowe: pierce, bounce, home, splash, slow, burn, knock, chain, leech, burst, two, wave, boom, lob, mine, split, grow, rad.
export const WEAPONS = [
  { key: 'tuba', name: 'Tuba na konfetti', line: 'Klasyka. Trzy porcje naraz', rar: 0, p: 3, sp: 0.14, dmg: 420, v: 900, r: 460, mag: 3, rl: 1.1, gun: ['tube', '#2b59f5', '#ffb916'], shot: 'confetti' },
  { key: 'pioro', name: 'Gęsie pióro', line: 'Jeden celny podpis', rar: 0, p: 1, sp: 0, dmg: 940, v: 1200, r: 620, mag: 3, rl: 1.15, gun: ['sling', '#fff6e6', '#ff3b2f'], shot: 'feather' },
  { key: 'proca', name: 'Proca z gumki', line: 'Kulka odbija się od ścian', rar: 0, p: 1, sp: 0, dmg: 820, v: 980, r: 700, mag: 3, rl: 1.05, bounce: 2, gun: ['sling', '#7a4326', '#ff8ec4'], shot: 'ball' },
  { key: 'zszywacz', name: 'Zszywacz', line: 'Dwie zszywki obok siebie', rar: 0, p: 2, sp: 0, two: 10, dmg: 470, v: 1050, r: 500, mag: 4, rl: 0.95, gun: ['stapler', '#e8175d', '#fff6e6'], shot: 'staple' },
  { key: 'dziurkacz', name: 'Dziurkacz', line: 'Z bliska robi ser szwajcarski', rar: 0, p: 7, sp: 0.1, dmg: 330, v: 880, r: 345, mag: 2, rl: 1.3, gun: ['shotgun', '#9fdc2c', '#1a1426'], shot: 'dot' },
  { key: 'spinacze', name: 'Karabin na spinacze', line: 'Pięć spinaczy w jednej serii', rar: 0, p: 1, sp: 0.05, burst: 5, dmg: 270, v: 1050, r: 520, mag: 3, rl: 1.15, gun: ['rifle', '#5cc4ff', '#1c3fae'], shot: 'clip' },
  { key: 'guziki', name: 'Guzikówka', line: 'Szeroki wachlarz guzików', rar: 0, p: 5, sp: 0.17, dmg: 410, v: 820, r: 440, mag: 3, rl: 1.2, gun: ['tube', '#7a35d6', '#ff8ec4'], shot: 'button' },
  { key: 'igly', name: 'Igielnik', line: 'Igły przeszywają na wylot', rar: 1, p: 3, sp: 0.09, dmg: 350, v: 1100, r: 480, mag: 3, rl: 1.1, pierce: 1, gun: ['shotgun', '#7a35d6', '#ff8ec4'], shot: 'spike' },
  { key: 'gwiazdki', name: 'Papierowe gwiazdki', line: 'Odbijają się raz i wracają do gry', rar: 1, p: 3, sp: 0.2, dmg: 395, v: 860, r: 560, mag: 3, rl: 1.1, bounce: 1, gun: ['wand', '#ff7a1a', '#ffe04a'], shot: 'star4' },
  { key: 'korek', name: 'Korkowiec', line: 'Odpycha tak, że nie ma o czym mówić', rar: 1, p: 1, sp: 0, dmg: 1220, v: 900, r: 430, mag: 2, rl: 1.25, knock: 620, rad: 12, gun: ['tube', '#4d2a1c', '#5cc4ff'], shot: 'cork' },
  { key: 'klej', name: 'Pistolet na klej', line: 'Sklejony wróg to wolny wróg', rar: 1, p: 1, sp: 0, dmg: 940, v: 820, r: 480, mag: 3, rl: 1, slow: 0.45, slowT: 1.6, rad: 10, gun: ['sprayer', '#9fdc2c', '#fff6e6'], shot: 'drop' },
  { key: 'linijka', name: 'Linijka snajperska', line: 'Trzydzieści centymetrów precyzji', rar: 1, p: 1, sp: 0, dmg: 1550, v: 1650, r: 900, mag: 2, rl: 2, gun: ['sniper', '#ffb916', '#1a1426'], shot: 'ruler' },
  { key: 'bibula', name: 'Bomba z bibuły', line: 'Leci górą, ponad ścianami', rar: 1, p: 1, sp: 0, dmg: 680, v: 620, r: 520, mag: 2, rl: 1.6, lob: 1, splash: 110, gun: ['launcher', '#ff3b2f', '#ffe04a'], shot: 'bomb' },
  { key: 'farby', name: 'Rozpylacz farb', line: 'Krótki zasięg, gęsta chmura', rar: 1, p: 4, sp: 0.13, dmg: 250, v: 620, r: 275, mag: 6, rl: 0.5, rad: 9, gun: ['sprayer', '#e8175d', '#5cc4ff'], shot: 'splat' },
  { key: 'serpentyna', name: 'Serpentyna', line: 'Dwie wstążki plotą się w locie', rar: 1, p: 2, sp: 0, wave: 34, dmg: 560, v: 820, r: 560, mag: 3, rl: 1.05, gun: ['tube', '#ff8ec4', '#1ea64b'], shot: 'ribbon' },
  { key: 'pinezki', name: 'Garść pinezek', line: 'Leżą na podłodze i czekają', rar: 1, p: 3, sp: 0.5, dmg: 900, v: 620, r: 260, mag: 3, rl: 1.3, mine: 8, splash: 76, gun: ['launcher', '#ffb916', '#7a4326'], shot: 'pin' },
  { key: 'nozyczki', name: 'Nożyczki bumerang', line: 'Tną w obie strony', rar: 2, p: 1, sp: 0, dmg: 850, v: 850, r: 430, mag: 2, rl: 1.3, boom: 1, pierce: 9, rad: 14, gun: ['wand', '#5cc4ff', '#e8175d'], shot: 'scissors' },
  { key: 'kredka', name: 'Kredka rakietowa', line: 'Rozpędza się i wybucha', rar: 2, p: 1, sp: 0, dmg: 960, v: 420, r: 680, mag: 2, rl: 1.4, accel: 2.2, splash: 105, gun: ['launcher', '#1ea64b', '#ff7a1a'], shot: 'crayon' },
  { key: 'cyrkiel', name: 'Cyrkiel', line: 'Przebija każdego na swojej drodze', rar: 2, p: 1, sp: 0, dmg: 930, v: 1250, r: 640, mag: 3, rl: 1.2, pierce: 5, gun: ['sniper', '#8b93a8', '#ff3b2f'], shot: 'compass' },
  { key: 'zurawie', name: 'Żurawie origami', line: 'Same szukają celu', rar: 2, p: 2, sp: 0.5, dmg: 330, v: 560, r: 700, mag: 3, rl: 1.2, home: 3.2, gun: ['wand', '#fff6e6', '#e8175d'], shot: 'crane' },
  { key: 'sople', name: 'Lodowe sople', line: 'Zimne i nieprzyjemne', rar: 2, p: 3, sp: 0.11, dmg: 375, v: 950, r: 500, mag: 3, rl: 1.1, slow: 0.35, slowT: 1.2, gun: ['shotgun', '#5cc4ff', '#fff6e6'], shot: 'icicle' },
  { key: 'balon', name: 'Naelektryzowany balon', line: 'Iskra przeskakuje na sąsiadów', rar: 2, p: 1, sp: 0, dmg: 890, v: 900, r: 500, mag: 3, rl: 1.1, chain: 2, rad: 12, gun: ['wand', '#ffe04a', '#7a35d6'], shot: 'spark' },
  { key: 'pieczec', name: 'Pieczęć urzędowa', line: 'Przybija z bliska i leczy właściciela', rar: 2, p: 5, sp: 0.22, dmg: 450, v: 760, r: 205, mag: 3, rl: 0.95, pierce: 3, leech: 0.3, rad: 12, gun: ['stapler', '#7a4326', '#e8175d'], shot: 'stamp' },
  { key: 'walec', name: 'Walec introligatora', line: 'Toczy się powoli i rośnie', rar: 2, p: 1, sp: 0, dmg: 1230, v: 520, r: 560, mag: 2, rl: 1.5, pierce: 9, grow: 26, rad: 16, knock: 260, gun: ['launcher', '#6b4a34', '#ffb916'], shot: 'roller' },
  { key: 'ul', name: 'Papierowy ul', line: 'Pięć pszczół z dobrą pamięcią', rar: 3, p: 5, sp: 0.4, dmg: 150, v: 520, r: 680, mag: 3, rl: 1.25, home: 3.6, gun: ['hive', '#ffb916', '#7a4326'], shot: 'bee' },
  { key: 'fajerwerk', name: 'Fajerwerk', line: 'Na końcu rozsypuje się na osiem iskier', rar: 3, p: 1, sp: 0, dmg: 1300, v: 760, r: 480, mag: 2, rl: 1.25, split: 8, gun: ['launcher', '#7a35d6', '#ffe04a'], shot: 'firework' },
  { key: 'wiatraczek', name: 'Wiatraczek', line: 'Rozkręca trąbę powietrzną', rar: 3, p: 1, sp: 0, dmg: 840, v: 520, r: 620, mag: 2, rl: 1.3, pierce: 9, rad: 34, knock: 380, rehit: 0.42, gun: ['wand', '#1ea64b', '#ff8ec4'], shot: 'tornado' },
  { key: 'ziew', name: 'Smocze ziewnięcie', line: 'Ogień, który nie pyta o drogę', rar: 3, p: 5, sp: 0.12, dmg: 220, v: 640, r: 340, mag: 5, rl: 0.75, pierce: 2, burn: 130, burnT: 2, rad: 11, gun: ['sprayer', '#14a37f', '#ff7a1a'], shot: 'flame' },
];
export const WEAPON = index(WEAPONS);
export const START_WEAPONS = ['tuba', 'pioro', 'proca'];

// Pociski supermocy i odłamki
export const EXTRA_SHOTS = {
  s_nova: { dmg: 520, v: 720, r: 432, big: 1, shot: 'confetti' },
  s_fan: { dmg: 400, v: 900, r: 520, big: 1, shot: 'button' },
  s_mine: { dmg: 680, v: 560, r: 260, mine: 9, splash: 70, shot: 'pin' },
  s_rain: { dmg: 620, v: 520, r: 900, lob: 1, splash: 105, shot: 'bomb' },
  s_fire: { dmg: 420, v: 660, r: 400, pierce: 9, burn: 170, burnT: 3, rad: 14, big: 1, shot: 'flame' },
  s_frag: { dmg: 340, v: 700, r: 190, shot: 'spark' },
};
export const shotDef = key => WEAPON[key] || EXTRA_SHOTS[key];

export const MAX_WEAPON_LV = 5;
export const WEAPON_LV_BONUS = 0.06;

// ---------- perki ----------
// Wartość na poziomie L to a + (L-1)*b. `t` opisuje działanie, # podmienia się na liczbę.
export const PERKS = [
  { key: 'karton', name: 'Gruby karton', t: '+#% maksymalnego życia', a: 6, b: 2, rar: 0, icon: 'heart' },
  { key: 'krok', name: 'Lekki krok', t: '+#% szybkości biegu', a: 4, b: 1.5, rar: 0, icon: 'boot' },
  { key: 'ostrze', name: 'Ostre nożyczki', t: '+#% obrażeń', a: 5, b: 2, rar: 0, icon: 'cut' },
  { key: 'spust', name: 'Zwinne palce', t: 'Przeładowanie szybsze o #%', a: 8, b: 4, rar: 0, icon: 'reload' },
  { key: 'zasieg', name: 'Daleki rzut', t: '+#% zasięgu broni', a: 8, b: 3, rar: 0, icon: 'arrow' },
  { key: 'magnes', name: 'Magnes', t: 'Zbierasz gwiazdki i skrzynki z odległości większej o #%', a: 80, b: 60, rar: 0, icon: 'magnet' },
  { key: 'szczescie', name: 'Szczęściarz', t: '+#% ścinków po meczu', a: 10, b: 8, rar: 0, icon: 'coin' },
  { key: 'nauka', name: 'Pilny uczeń', t: '+#% doświadczenia po meczu', a: 10, b: 8, rar: 0, icon: 'book' },
  { key: 'klapki', name: 'Klapki na kisiel', t: 'Kisiel rani o #% słabiej', a: 20, b: 10, rar: 0, icon: 'drop' },
  { key: 'apteka', name: 'Plaster w kieszeni', t: 'Po 4 s spokoju odzyskujesz #% życia na sekundę', a: 1.5, b: 0.5, rar: 1, icon: 'cross' },
  { key: 'pancerz', name: 'Tarcza na start', t: 'Zaczynasz z tarczą na # obrażeń', a: 300, b: 150, rar: 1, icon: 'shield' },
  { key: 'bateria', name: 'Bateria', t: 'Super ładuje się o #% szybciej', a: 10, b: 5, rar: 1, icon: 'bolt' },
  { key: 'klejem', name: 'Lepkie pociski', t: 'Trafienia spowalniają o #% na sekundę', a: 8, b: 4, rar: 1, icon: 'glue' },
  { key: 'kolce', name: 'Kolce', t: 'Oddajesz #% otrzymanych obrażeń', a: 8, b: 3, rar: 1, icon: 'spikes' },
  { key: 'snajper', name: 'Snajper', t: 'Im dalej cel, tym mocniej: do +#%', a: 8, b: 4, rar: 1, icon: 'target' },
  { key: 'bokser', name: 'Bokser', t: '+#% obrażeń na krótkim dystansie', a: 10, b: 4, rar: 1, icon: 'fist' },
  { key: 'krzaczek', name: 'Kłusownik', t: 'Strzały z krzaków mocniejsze o #%', a: 12, b: 6, rar: 1, icon: 'leaf' },
  { key: 'oko', name: 'Sokole oko', t: 'Widzisz w krzakach dalej o #%', a: 30, b: 25, rar: 1, icon: 'eye' },
  { key: 'wlamywacz', name: 'Włamywacz', t: 'Niespodzianki ze skrzynek trwają o #% dłużej', a: 20, b: 20, rar: 1, icon: 'key' },
  { key: 'gwiazdozbior', name: 'Gwiazdozbiór', t: 'Gwiazdki wzmacniają obrażenia o #% bardziej', a: 15, b: 10, rar: 2, icon: 'star' },
  { key: 'gratis', name: 'Drugi gratis', t: '#% szans, że strzał nie zużyje naboju', a: 8, b: 4, rar: 2, icon: 'sheet' },
  { key: 'wampir', name: 'Wampir', t: 'Leczysz się o #% zadanych obrażeń', a: 5, b: 2, rar: 2, icon: 'fang' },
  { key: 'iskry', name: 'Zapałki', t: '#% szans, że trafienie podpali cel', a: 10, b: 4, rar: 2, icon: 'flame' },
  { key: 'kat', name: 'Kropka nad i', t: '+#% obrażeń, gdy cel ma mniej niż 35% życia', a: 10, b: 5, rar: 2, icon: 'skull' },
  { key: 'desperat', name: 'Desperat', t: 'Poniżej 35% życia biegasz i strzelasz o #% lepiej', a: 8, b: 4, rar: 2, icon: 'rage' },
  { key: 'zniwa', name: 'Żniwa', t: 'Pokonany wróg leczy cię o #% życia', a: 10, b: 5, rar: 2, icon: 'sickle' },
  { key: 'kopia', name: 'Kopia zapasowa', t: 'Raz w meczu wstajesz z #% życia', a: 12, b: 4, rar: 3, icon: 'again' },
  { key: 'dyrygent', name: 'Dyrygent', t: 'Super zadaje #% więcej obrażeń i zwraca ćwierć ładunku', a: 10, b: 6, rar: 3, icon: 'crown' },
];
export const PERK = index(PERKS);
export const START_PERKS = ['karton', 'krok', 'ostrze'];
export const MAX_PERK_LV = 5;
export const perkValue = (key, lv) => Math.round((PERK[key].a + PERK[key].b * (lv - 1)) * 10) / 10;
export const perkText = (key, lv) => PERK[key].t.replace('#', String(perkValue(key, lv)).replace('.', ','));
export const PERK_SLOT_LEVELS = [1, 3, 6]; // poziom konta, od którego działa kolejne miejsce na perk

// Kopie potrzebne do następnego poziomu (broń i perk) oraz koszt w ścinkach
export const CARDS_FOR = [0, 2, 4, 8, 14];
export const COINS_FOR = [0, 60, 150, 350, 800];

// ---------- rozwój postaci ----------
export const TRACKS = [
  { key: 'hp', name: 'Życie', step: 0.04, icon: 'heart' },
  { key: 'atk', name: 'Atak', step: 0.04, icon: 'cut' },
  { key: 'spd', name: 'Szybkość', step: 0.02, icon: 'boot' },
  { key: 'sup', name: 'Super', step: 0.07, icon: 'bolt' },
];
export const TRACK_MAX = 5;
export const MAX_HERO_LV = 15;
export const heroXpFor = lv => 40 + 35 * lv; // z poziomu lv na lv+1
export const accountXpFor = lv => 60 + 45 * lv;
export function levelOf(xp, need, max = 99) {
  let lv = 1;
  while (lv < max && xp >= need(lv)) { xp -= need(lv); lv++; }
  return { lv, xp: lv >= max ? 0 : xp, need: lv >= max ? 0 : need(lv) };
}

// ---------- niespodzianki ze skrzynek na arenie ----------
export const BOOSTS = [
  { key: 'dmg', name: 'Ostre krawędzie', t: 'Mocniejsze strzały', dur: 8, icon: 'cut', color: '#ff3b2f', w: 3 },
  { key: 'speed', name: 'Wiatr w żagle', t: 'Szybszy bieg', dur: 8, icon: 'boot', color: '#5cc4ff', w: 3 },
  { key: 'shield', name: 'Tekturowa tarcza', t: '1200 punktów osłony', dur: 0, icon: 'shield', color: '#2b59f5', w: 3 },
  { key: 'heal', name: 'Plaster', t: 'Zdrowie wraca', dur: 0, icon: 'cross', color: '#1ea64b', w: 3 },
  { key: 'ammo', name: 'Bez przeładowania', t: 'Strzelaj, ile chcesz', dur: 5, icon: 'reload', color: '#ffb916', w: 2 },
  { key: 'triple', name: 'Dokładka', t: 'Dwa pociski więcej', dur: 8, icon: 'sheet', color: '#ff7a1a', w: 2 },
  { key: 'vamp', name: 'Kły', t: 'Trafienia leczą', dur: 8, icon: 'fang', color: '#e8175d', w: 2 },
  { key: 'super', name: 'Pełna bateria', t: 'Super gotowy', dur: 0, icon: 'bolt', color: '#ffe04a', w: 2 },
  { key: 'stars', name: 'Dwie gwiazdki', t: 'Na stałe do końca meczu', dur: 0, icon: 'star', color: '#ffb916', w: 2 },
  { key: 'ghost', name: 'Kalka', t: 'Nikt cię nie widzi', dur: 6, icon: 'eye', color: '#7a35d6', w: 2 },
  { key: 'ice', name: 'Zimne pociski', t: 'Trafienia spowalniają', dur: 8, icon: 'snow', color: '#7fe3c0', w: 2 },
  { key: 'weapon', name: 'Cudza broń', t: 'Losowa broń na 14 s', dur: 14, icon: 'gift', color: '#b04df0', w: 3 },
  { key: 'prank', name: 'Psikus', t: 'To była pusta skrzynka z klejem', dur: 0, icon: 'glue', color: '#8a5a3c', w: 1 },
];
export const BOOST = index(BOOSTS);

// ---------- tryby ----------
export const MODES = {
  ffa: { name: 'Ostatni na arenie', line: 'Każdy na każdego. Kisiel zalewa arenę', multi: 'Rywalizacja: każdy na każdego', icon: 'crown' },
  team: { name: 'Drużyny', line: 'Cztery na cztery. Kto pierwszy pokona dwudziestu', multi: 'Dwie drużyny, wolne miejsca zajmują boty', icon: 'flag' },
  waves: { name: 'Fale', line: 'Dziesięć fal wrogów i dwóch bossów', multi: 'Współpraca: wszyscy razem przeciwko falom', icon: 'users' },
};
export const TEAM_GOAL = 20, TEAM_TIME = 180, WAVES = 10;

// ---------- poziomy trudności ----------
// Dotyczą przeciwników. Boty w Twojej drużynie grają co najwyżej o stopień słabiej, żeby dało się z nimi wygrać.
// Liczby są zmierzone: npm run trudnosc pokazuje, jak często wygrywa ten sam średni gracz.
// hp, dmg: życie i obrażenia; aim: rozrzut strzałów w radianach; rate: jak często strzelają; move: tempo biegu;
// los: nie strzelają w ściany; lead: jak dobrze celują przed biegnącego (0-1); dodge: szansa na unik; flee: uciekają ranne;
// wave: dodatkowy mnożnik siły w trybie Fale; pay: mnożnik nagród za mecz.
export const DIFFS = [
  { key: 'easy', name: 'Łatwizna', line: 'Boty strzelają rzadko i pudłują', hp: 0.78, dmg: 0.65, aim: 0.65, rate: 0.55, move: 0.74, los: 0, lead: 0, dodge: 0, flee: 0, wave: 1, pay: 0.8 },
  { key: 'mild', name: 'Ciut trudniej', line: 'Boty już wiedzą, po co im broń', hp: 0.88, dmg: 0.74, aim: 0.46, rate: 0.72, move: 0.79, los: 0, lead: 0, dodge: 0, flee: 0, wave: 0.9, pay: 1 },
  { key: 'sweat', name: 'Trochę trzeba się napocić', line: 'Boty celują porządnie i robią uniki', hp: 0.95, dmg: 0.82, aim: 0.38, rate: 0.85, move: 0.83, los: 1, lead: 0.15, dodge: 0.1, flee: 0, wave: 0.79, pay: 1.3 },
  { key: 'hard', name: 'Jest ciężko', line: 'Boty przewidują, gdzie pobiegniesz', hp: 0.98, dmg: 0.89, aim: 0.3, rate: 0.95, move: 0.87, los: 1, lead: 0.3, dodge: 0.25, flee: 1, wave: 0.77, pay: 1.7 },
];
// Poziom z zapisu, pliku albo sieci: zła wartość zamienia się w zwykły.
export const cleanDiff = x => (Number.isInteger(x) && x >= 0 && x < DIFFS.length ? x : 1);

// ---------- skrzynki z nagrodami ----------
// odds: szansa na rzadkość karty [zwykła, rzadka, epicka, legendarna]; hero: szansa na nową postać
export const CHESTS = [
  { key: 'paper', name: 'Papierowa', price: 150, cards: 3, coins: [20, 45], odds: [70, 24, 5, 1], hero: 0.04, colors: ['#5cc4ff', '#2b59f5'] },
  { key: 'cut', name: 'Wycinanka', price: 380, cards: 4, coins: [50, 100], odds: [50, 36, 12, 2], hero: 0.1, colors: ['#ff8ec4', '#e8175d'] },
  { key: 'gold', name: 'Złota', price: 850, cards: 6, coins: [120, 220], odds: [30, 42, 23, 5], hero: 0.22, colors: ['#ffe04a', '#ff7a1a'] },
  { key: 'legend', name: 'Legendarna', price: 2000, cards: 8, coins: [250, 450], odds: [10, 35, 40, 15], hero: 0.45, colors: ['#b04df0', '#56249f'] },
];
export const CHEST = index(CHESTS);

// ---------- osiągnięcia ----------
// stat: licznik z profilu (albo wartość wyliczana w profile.js), goal: próg, coins/chest: nagroda
export const ACHIEVEMENTS = [
  { key: 'first', name: 'Pierwsze cięcie', t: 'Rozegraj mecz', stat: 'matches', goal: 1, coins: 50 },
  { key: 'm25', name: 'Stały bywalec', t: 'Rozegraj 25 meczów', stat: 'matches', goal: 25, chest: 'cut' },
  { key: 'm100', name: 'Mieszkaniec areny', t: 'Rozegraj 100 meczów', stat: 'matches', goal: 100, chest: 'gold' },
  { key: 'w1', name: 'Na podium', t: 'Wygraj mecz', stat: 'wins', goal: 1, chest: 'paper' },
  { key: 'w10', name: 'Zbieracz laurów', t: 'Wygraj 10 meczów', stat: 'wins', goal: 10, chest: 'cut' },
  { key: 'w50', name: 'Mistrz wycinanki', t: 'Wygraj 50 meczów', stat: 'wins', goal: 50, chest: 'legend' },
  { key: 'k10', name: 'Niszczarka', t: 'Pokonaj 10 wrogów', stat: 'kills', goal: 10, coins: 80 },
  { key: 'k100', name: 'Niszczarka biurowa', t: 'Pokonaj 100 wrogów', stat: 'kills', goal: 100, chest: 'cut' },
  { key: 'k500', name: 'Niszczarka przemysłowa', t: 'Pokonaj 500 wrogów', stat: 'kills', goal: 500, chest: 'gold' },
  { key: 'bk4', name: 'Czwórka w ryzie', t: 'Pokonaj 4 wrogów w jednym meczu', stat: 'bestKills', goal: 4, coins: 120 },
  { key: 'bk10', name: 'Cała ryza', t: 'Pokonaj 10 wrogów w jednym meczu', stat: 'bestKills', goal: 10, chest: 'cut' },
  { key: 'd100', name: 'Sto tysięcy', t: 'Zadaj łącznie 100 000 obrażeń', stat: 'dmg', goal: 100000, coins: 200 },
  { key: 'd1m', name: 'Papierowy milioner', t: 'Zadaj łącznie milion obrażeń', stat: 'dmg', goal: 1000000, chest: 'gold' },
  { key: 's20', name: 'Zbieracz gwiazdek', t: 'Zbierz 20 gwiazdek', stat: 'cubes', goal: 20, coins: 80 },
  { key: 's200', name: 'Droga mleczna', t: 'Zbierz 200 gwiazdek', stat: 'cubes', goal: 200, chest: 'cut' },
  { key: 'c10', name: 'Co jest w środku?', t: 'Otwórz 10 skrzynek na arenie', stat: 'crates', goal: 10, coins: 80 },
  { key: 'c100', name: 'Łom', t: 'Otwórz 100 skrzynek na arenie', stat: 'crates', goal: 100, chest: 'cut' },
  { key: 'pr5', name: 'Nabrany', t: 'Trafiaj na psikusa 5 razy', stat: 'pranks', goal: 5, coins: 150 },
  { key: 'su10', name: 'Super sprawa', t: 'Użyj supermocy 10 razy', stat: 'supers', goal: 10, coins: 80 },
  { key: 'su150', name: 'Super codzienność', t: 'Użyj supermocy 150 razy', stat: 'supers', goal: 150, chest: 'cut' },
  { key: 'full', name: 'Bez zagnieceń', t: 'Wygraj, mając ponad 90% życia', stat: 'flawless', goal: 1, chest: 'cut' },
  { key: 'close', name: 'Na włosku', t: 'Wygraj, mając mniej niż 10% życia', stat: 'close', goal: 1, chest: 'cut' },
  { key: 'hard1', name: 'Twardziel', t: 'Wygraj na poziomie „Jest ciężko”', stat: 'hardWins', goal: 1, chest: 'gold' },
  { key: 'pac', name: 'Pacyfista', t: 'Bądź w pierwszej trójce bez pokonania nikogo', stat: 'pacifist', goal: 1, coins: 200 },
  { key: 'wv5', name: 'Pierwszy boss', t: 'Przetrwaj 5 fal', stat: 'bestWave', goal: 5, chest: 'paper' },
  { key: 'wv10', name: 'Falochron', t: 'Przetrwaj wszystkie 10 fal', stat: 'bestWave', goal: 10, chest: 'gold' },
  { key: 'tw10', name: 'Gracz zespołowy', t: 'Wygraj 10 meczów w drużynach', stat: 'teamWins', goal: 10, chest: 'cut' },
  { key: 'mp1', name: 'Gra obok siebie', t: 'Zagraj ze znajomym', stat: 'multi', goal: 1, chest: 'cut' },
  { key: 'mp25', name: 'Zgrana paczka', t: 'Zagraj ze znajomymi 25 razy', stat: 'multi', goal: 25, chest: 'gold' },
  { key: 'h12', name: 'Kolekcjoner', t: 'Miej 12 postaci', stat: 'heroCount', goal: 12, chest: 'cut' },
  { key: 'h24', name: 'Cała wycinanka', t: 'Miej wszystkie postacie', stat: 'heroCount', goal: HEROES.length, chest: 'legend' },
  { key: 'g10', name: 'Piórnik', t: 'Miej 10 broni', stat: 'weaponCount', goal: 10, chest: 'paper' },
  { key: 'g28', name: 'Sklep papierniczy', t: 'Miej wszystkie bronie', stat: 'weaponCount', goal: WEAPONS.length, chest: 'legend' },
  { key: 'pk12', name: 'Teczka perków', t: 'Miej 12 perków', stat: 'perkCount', goal: 12, chest: 'cut' },
  { key: 'wl5', name: 'Naostrzona', t: 'Ulepsz broń do 5. poziomu', stat: 'maxWeapon', goal: 5, chest: 'gold' },
  { key: 'hl10', name: 'Dojrzały papier', t: 'Rozwiń postać do 10. poziomu', stat: 'maxHero', goal: 10, chest: 'gold' },
  { key: 'v8', name: 'Zoolog', t: 'Wygraj ośmioma różnymi postaciami', stat: 'heroWins', goal: 8, chest: 'gold' },
  { key: 'o25', name: 'Rozpakowany', t: 'Otwórz 25 skrzynek z nagrodami', stat: 'chests', goal: 25, coins: 400 },
];
export const ACH = index(ACHIEVEMENTS);

// ---------- odznaki ----------
export const TIERS = [
  { name: 'brązowa', color: '#d08a4e', dark: '#8a4f22' }, { name: 'srebrna', color: '#cfd8e6', dark: '#7c8aa3' },
  { name: 'złota', color: '#ffd23e', dark: '#c47a00' }, { name: 'diamentowa', color: '#7fe9ff', dark: '#2b59f5' },
];
export const BADGES = [
  { key: 'zwyciezca', name: 'Zwycięzca', t: 'wygranych meczów', stat: 'wins', goals: [3, 15, 60, 200], icon: 'crown' },
  { key: 'pogromca', name: 'Pogromca', t: 'pokonanych wrogów', stat: 'kills', goals: [20, 150, 600, 2000], icon: 'skull' },
  { key: 'weteran', name: 'Weteran', t: 'rozegranych meczów', stat: 'matches', goals: [10, 50, 200, 600], icon: 'flag' },
  { key: 'gwiezdny', name: 'Gwiezdny pył', t: 'zebranych gwiazdek', stat: 'cubes', goals: [30, 150, 600, 2000], icon: 'star' },
  { key: 'niespodzianka', name: 'Ciekawski', t: 'otwartych skrzynek na arenie', stat: 'crates', goals: [15, 80, 300, 1000], icon: 'gift' },
  { key: 'moc', name: 'Pod napięciem', t: 'użytych supermocy', stat: 'supers', goals: [20, 120, 450, 1500], icon: 'bolt' },
  { key: 'tarcza', name: 'Obrońca', t: 'odpartych fal', stat: 'waves', goals: [10, 50, 200, 600], icon: 'shield' },
  { key: 'druzyna', name: 'Druh', t: 'wygranych w drużynach', stat: 'teamWins', goals: [3, 15, 50, 150], icon: 'users' },
  { key: 'kolega', name: 'Kolega z ławki', t: 'meczów ze znajomymi', stat: 'multi', goals: [1, 10, 50, 200], icon: 'link' },
  { key: 'kolekcja', name: 'Zbieracz', t: 'zdobytych postaci', stat: 'heroCount', goals: [9, 13, 18, 24], icon: 'album' },
  { key: 'zbrojownia', name: 'Zbrojmistrz', t: 'zdobytych broni', stat: 'weaponCount', goals: [6, 13, 21, 28], icon: 'cut' },
  { key: 'awans', name: 'Awans', t: '. poziom konta', stat: 'level', goals: [5, 12, 25, 45], icon: 'arrow' },
];
export const BADGE = index(BADGES);
