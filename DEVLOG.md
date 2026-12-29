# DEVLOG - Purrse

Een chronologisch logboek van de ontwikkeling van Purrse, de digitale loyaltypasjes app met poezenthema. Bedoeld als basis voor een mogelijke blogserie.

---

## Dag 1 - Zaterdag 14 december 2025

### Het idee

Te veel plastic pasjes in mijn portemonnee. Albert Heijn, Kruidvat, HEMA, de bibliotheek, sportschool... Het past allemaal niet meer. Apps als Stocard en Catima bestaan al, maar waarom niet zelf bouwen?

### Discovery gesprek met Johanna (Product Owner)

Voordat ik ging bouwen, heb ik eerst met Johanna (de Product Owner agent) gespraat om helder te krijgen wat ik eigenlijk wil. Ze stelde me 10 vragen:

1. **Wat is het doel?** → Plastic pasjes vervangen door scanbare codes
2. **Platform?** → PWA (past bij mijn ervaring, geen App Store gedoe)
3. **Data opslag?** → Lokaal eerst, cloud later optioneel
4. **Pasjes toevoegen?** → Scanner + handmatig als backup
5. **Winkelinfo?** → Database bekende winkels + handmatig
6. **Categorieën?** → Niet nu, misschien later
7. **Favorieten?** → Ja, bovenaan pinnen
8. **Look & feel?** → Poezenthema! Met opstartanimatie
9. **Naam?** → Purrse (kat + portemonnee, snapje?)
10. **Offline?** → Absoluut, moet werken bij de kassa

### De naam: Purrse

Ik ben best trots op de naam. "Purr" (spinnen van een kat) + "purse" (portemonnee). Perfect voor een pasjes-app met poezenthema.

### Project setup

Vandaag de basis neergezet:
- Projectmap aangemaakt
- CLAUDE.md geschreven met alle beslissingen
- Dit devlog gestart
- Git repository opgezet op GitHub

### De eerste pixels

Na het plannen: tijd om te bouwen! Sophie (de Frontend Developer agent) heeft de basis app opgezet:

**Tech keuzes:**
- Vite als build tool (snel, modern)
- Vanilla JavaScript (geen framework nodig voor MVP)
- CSS custom properties voor het poezenthema

**Wat er nu staat:**
- Splash screen met een schattige oranje kat die zachtjes op en neer beweegt
- De tekst "Je pasjes, altijd bij de poot" (leuke tagline toch?)
- Warm kleurenpalet: oranje (#FFB347) als hoofdkleur, roze accent (#FF8C94)
- Lege staat met "Nog geen pasjes" melding
- Een + knop om pasjes toe te voegen (doet nog niks)

**Wat ik heb geleerd:**
1. SVG is perfect voor app icons - schaalt mooi, klein bestandje
2. `env(safe-area-inset-top)` is nodig voor de iPhone notch
3. Vite's hot reload is magisch - wijziging → direct zichtbaar

### Testen

De app draait nu lokaal:
- Desktop: `http://localhost:5173`
- iPhone (zelfde wifi): `http://192.168.178.119:5173`

### Volgende stappen

1. ~~Vite project initialiseren~~ ✓
2. ~~Basis HTML/CSS structuur~~ ✓
3. IndexedDB service opzetten
4. Eerste pasje kunnen toevoegen (handmatig)
5. Pasje weergeven met barcode

### Reflectie

Het helpt enorm om eerst de vragen te beantwoorden voordat je gaat bouwen. Nu heb ik een helder beeld van de MVP en wat "later" kan.

De splash screen met de kat is nu al leuk om te zien. Het voelt al als een echte app!

---

## Versie 1.2.0 - Dinsdag 29 december 2026

### Een klantenkaart moet er meteen zijn

Aan de kassa stond het kattenintro in de weg: een vaste timer van 4 seconden hield ook het laden van de pasjes tegen. De lijst staat er nu direct. Het intro speelt alleen nog zolang er geen pasjes zijn, duurt ruim 2 seconden, is over te slaan en staat ook onder Instellingen.

Gemeten van openen tot streepjescode in beeld (Chrome, 375 px, lokaal): van 4,6 seconden naar minder dan 0,1 seconde.

### Ook aangepast

- Offline werkt nu betrouwbaar: alle bestanden staan na de eerste keer openen in de cache.
- De scanner bewaart de soort streepjescode, zodat het pasje dezelfde soort laat zien als het plastic origineel.
- Een bekende winkel wordt nu ook na een scan herkend, niet alleen na typen.
- De streepjescode is breder en het scherm blijft aan zolang die in beeld is.
- De scannercode laadt pas als er gescand wordt.
- Fredoka staat in de app zelf, zonder verzoeken aan Google.
- Eerste tests, voor de keuze van de streepjescode-soort.

---

## Versie 1.3.0 - Dinsdag 29 december 2026

### Reservekopie

De pasjes staan alleen in de browseropslag van één apparaat. Via Instellingen gaat er nu een kopie naar een JSON-bestand, met het deelmenu waar dat kan en anders als download. Terugzetten vult alleen aan: bestaande pasjes blijven zoals ze zijn, en hetzelfde nummer komt er niet dubbel in.

---

## Versie 1.4.0 - Dinsdag 29 december 2026

### De kat is terug

Bij het openen spint en knipoogt de kat in de kop, terwijl de pasjes al te gebruiken zijn. Een tik op de kat laat haar opnieuw spinnen.

Het kattenintro stond op de iPhone stil bij opnieuw afspelen. iOS-Safari maakt animaties niet aan als een element in dezelfde stap zichtbaar wordt. De animaties starten nu pas nadat het scherm is opgemaakt. Een tik op het intro gaat meteen naar de pasjes.

### Overzicht vernieuwd, met UX-heuristieken als toets

- **Herkennen in plaats van onthouden**: pasjes in twee kolommen, in hun eigen kleur, met de naam groot in beeld.
- **Minimalistisch**: kaartnummers zijn weg, behalve de laatste cijfers bij twee pasjes met dezelfde naam.
- **Efficiënt**: favorieten apart bovenaan, en een zoekveld vanaf 8 pasjes.
- **Zichtbare status**: een ster geeft direct aan of iets favoriet is, ook voor een schermlezer.
- **Hulp bij een leeg scherm**: knoppen om een pasje toe te voegen of een reservekopie terug te zetten.

---

## Versie 1.5.0 - Dinsdag 29 december 2026

### Pasje bewerken

Het potlood onder de streepjescode opent het formulier met de gegevens van het pasje. Naam, nummer en kleur zijn aan te passen, en opnieuw scannen kan ook. Na opslaan of teruggaan staat de streepjescode weer in beeld. Winkelherkenning staat bij bewerken uit, zodat een eigen naam en kleur blijven staan.

---

## Versie 1.6.0 - Dinsdag 29 december 2026

### QR-codes

De scanner herkent nu ook QR-codes en het pasje toont dan een QR-code, net als op de echte kaart. Wie de code intypt, kiest zelf de soort. De inhoud wordt precies bewaard, ook met spaties of regeleinden. Ook deze pasjes gaan mee in de reservekopie.

---

*Wordt vervolgd...*
