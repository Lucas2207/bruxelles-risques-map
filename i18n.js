// Langues de l'interface et des noms : une seule langue affichée à la fois.
const LANGS = ['fr', 'nl', 'en'];
const LOCALES = { fr: 'fr-BE', nl: 'nl-BE', en: 'en-GB' };

const STRINGS = {
  title: ['Bruxelles – carte des risques', 'Brussel – risicokaart', 'Brussels – risk map'],
  subtitle: ['Région de Bruxelles-Capitale, 19 communes', 'Brussels Hoofdstedelijk Gewest, 19 gemeenten', 'Brussels-Capital Region, 19 municipalities'],
  city: ['Bruxelles', 'Brussel', 'Brussels'],
  language: ['Langue', 'Taal', 'Language'],
  limits: ['Limites', 'Grenzen', 'Boundaries'],
  communes: ['Communes', 'Gemeenten', 'Municipalities'],
  names: ['Noms des lieux', 'Plaatsnamen', 'Place names'],
  police: ['Zones de police (6)', 'Politiezones (6)', 'Police zones (6)'],
  population: ['Population', 'Bevolking', 'Population'],
  popDensity: ['Population et densité', 'Bevolking en dichtheid', 'Population and density'],
  byCommune: ['Par commune (2021–2026)', 'Per gemeente (2021–2026)', 'By municipality (2021–2026)'],
  byQuarter: ['Par quartier (145, 2025)', 'Per wijk (145, 2025)', 'By neighbourhood (145, 2025)'],
  density: ['Densité (hab./km²)', 'Dichtheid (inw./km²)', 'Density (residents/km²)'],
  residents: ["Nombre d'habitants", 'Aantal inwoners', 'Number of residents'],
  densityUnit: ['hab./km²', 'inw./km²', 'residents/km²'],
  quarterNote: ['Quartiers du Monitoring des Quartiers. En gris : densité non affichée par la source (quasi inhabité).',
    'Wijken van de Wijkmonitoring. In grijs: dichtheid niet weergegeven door de bron (vrijwel onbewoond).',
    'Neighbourhoods of the Brussels neighbourhood monitoring tool. Grey: density not shown by the source (almost uninhabited).'],
  crime: ['Criminalité', 'Criminaliteit', 'Crime'],
  crimeByCommune: ['Criminalité par commune (2021–2025)', 'Criminaliteit per gemeente (2021–2025)', 'Crime by municipality (2021–2025)'],
  rate: ['Faits pour 1 000 habitants', 'Feiten per 1.000 inwoners', 'Offences per 1,000 residents'],
  count: ['Nombre de faits', 'Aantal feiten', 'Number of offences'],
  km2: ['Faits par km²', 'Feiten per km²', 'Offences per km²'],
  crimeNote: ["Faits enregistrés par la police (tentatives comprises), selon le lieu. Les catégories se recoupent : ne pas les additionner (les homicides sont inclus dans les infractions contre l'intégrité physique). Homicides : très petits nombres, un écart d'une année à l'autre n'indique pas une tendance. Taux calculé sur les habitants inscrits au 1er janvier : navetteurs et visiteurs ne sont pas comptés.",
    'Door de politie geregistreerde feiten (pogingen inbegrepen), volgens plaats. De categorieën overlappen: niet optellen (moorden en doodslagen zitten in de misdrijven tegen de lichamelijke integriteit). Moorden: zeer kleine aantallen, een verschil tussen twee jaren wijst niet op een trend. Cijfer per inwoner op basis van de ingeschrevenen op 1 januari: pendelaars en bezoekers tellen niet mee.',
    'Offences recorded by the police (attempts included), by place. Categories overlap: do not add them up (homicides are part of offences against physical integrity). Homicides: very small numbers, a change between two years is not a trend. Rates use residents registered on 1 January: commuters and visitors are not counted.'],
  naturalRisks: ['Risques naturels et géologiques', 'Natuurlijke en geologische risico’s', 'Natural and geological risks'],
  industrialRisks: ['Risques industriels', 'Industriële risico’s', 'Industrial risks'],
  flood25: ['Inondation : aléa élevé (TR 25 ans)', 'Overstroming: grote kans (T25)', 'Flooding: high likelihood (25-year)'],
  flood100: ['Inondation : aléa moyen (TR 100 ans)', 'Overstroming: middelgrote kans (T100)', 'Flooding: medium likelihood (100-year)'],
  flood1000: ['Inondation : aléa faible (TR 1000 ans)', 'Overstroming: kleine kans (T1000)', 'Flooding: low likelihood (1000-year)'],
  floodNote: ["Région bruxelloise uniquement. Carte d'aléa 2025 de Bruxelles Environnement : débordement de cours d'eau et ruissellement. Les refoulements d'égouts ne sont pas affichés. « TR 25 ans » : une chance sur 25 chaque année.",
    'Alleen het Brusselse gewest. Overstromingskaart 2025 van Leefmilieu Brussel: overstromende waterlopen en afstromend water. Terugstromend rioolwater wordt niet getoond. « T25 »: één kans op 25 per jaar.',
    'Brussels Region only. 2025 hazard map from Brussels Environment: river overflow and surface run-off. Sewer back-flow is not shown. “25-year”: a 1-in-25 chance each year.'],
  quake: ['Séismes depuis 1900', 'Aardbevingen sinds 1900', 'Earthquakes since 1900'],
  quakeLegend: ['Séisme (taille selon la magnitude)', 'Aardbeving (grootte volgens magnitude)', 'Earthquake (size by magnitude)'],
  minMagnitude: ['Magnitude minimale', 'Minimale magnitude', 'Minimum magnitude'],
  quakeNote: ["Catalogue USGS, magnitude 2,5 et plus, Belgique et abords (Allemagne exclue). Incomplet pour les petits séismes récents ; le catalogue de l'Observatoire royal de Belgique, plus complet, est disponible sur demande.",
    'USGS-catalogus, magnitude 2,5 en meer, België en omgeving (Duitsland uitgesloten). Onvolledig voor kleine recente aardbevingen; de completere catalogus van de Koninklijke Sterrenwacht van België is op aanvraag beschikbaar.',
    'USGS catalogue, magnitude 2.5 and above, Belgium and surroundings (Germany excluded). Incomplete for small recent earthquakes; the more complete catalogue of the Royal Observatory of Belgium is available on request.'],
  seveso: ['Sites Seveso (Belgique)', 'Seveso-sites (België)', 'Seveso sites (Belgium)'],
  sevesoZones: ['Zones autour des sites Seveso', 'Zones rond Seveso-sites', 'Zones around Seveso sites'],
  power: ['Centrales électriques (hors nucléaire)', 'Elektriciteitscentrales (niet-nucleair)', 'Power plants (non-nuclear)'],
  subs: ['Postes à haute tension (150 kV et plus)', 'Hoogspanningsstations (150 kV en meer)', 'High-voltage substations (150 kV and above)'],
  nuclear: ['Sites nucléaires', 'Nucleaire sites', 'Nuclear sites'],
  nuclearZones: ["Zones d'urgence nucléaire (cercles indicatifs)", 'Nucleaire noodplanningszones (indicatieve cirkels)', 'Nuclear emergency zones (indicative circles)'],
  seeBelgium: ['Voir toute la Belgique', 'Heel België tonen', 'Show all of Belgium'],
  industrialNote: ["Seveso : sites à risque d'accident majeur (usines chimiques, dépôts), déclarés par les trois Régions ; les zones ne sont pas définies de la même façon partout (distance des effets en Flandre, zones vulnérables en Wallonie). Électricité : OpenStreetMap, probablement incomplet. Nucléaire : les zones officielles suivent les limites communales ; les cercles (20 km, 10 km pour Fleurus) en donnent seulement l'ordre de grandeur.",
    'Seveso: bedrijven met risico op zware ongevallen (chemische fabrieken, opslag), aangegeven door de drie gewesten; de zones worden niet overal op dezelfde manier bepaald (effectafstand in Vlaanderen, kwetsbare zones in Wallonië). Elektriciteit: OpenStreetMap, waarschijnlijk onvolledig. Nucleair: de officiële zones volgen de gemeentegrenzen; de cirkels (20 km, 10 km voor Fleurus) geven enkel een orde van grootte.',
    'Seveso: sites with a major-accident risk (chemical plants, depots), reported by the three Regions; zones are not defined the same way everywhere (effects distance in Flanders, vulnerable zones in Wallonia). Electricity: OpenStreetMap, probably incomplete. Nuclear: official zones follow municipal boundaries; the circles (20 km, 10 km for Fleurus) only give the order of magnitude.'],
  kmFrom: ['de la Grand-Place', 'van de Grote Markt', 'from the Grand-Place'],
  magnitude: ['Magnitude', 'Magnitude', 'Magnitude'],
  address: ['Adresse', 'Adres', 'Address'],
  effectsDistance: ['Distance maximale des effets', 'Maximale effectafstand', 'Maximum effects distance'],
  fuel: ['Combustible', 'Brandstof', 'Fuel'],
  output: ['Puissance', 'Vermogen', 'Output'],
  operator: ['Exploitant', 'Uitbater', 'Operator'],
  voltage: ['Tension', 'Spanning', 'Voltage'],
  emergencyZone: ["Zone de planification d'urgence", 'Nucleaire noodplanningszone', 'Emergency planning zone'],
  seuil_haut: ['Seuil haut', 'Hoge drempel', 'Upper tier'],
  seuil_bas: ['Seuil bas', 'Lage drempel', 'Lower tier'],
  seuil_inconnu: ['Seuil non précisé', 'Drempel niet gepreciseerd', 'Tier not specified'],
  region_VLG: ['Flandre', 'Vlaanderen', 'Flanders'],
  region_WAL: ['Wallonie', 'Wallonië', 'Wallonia'],
  region_BRU: ['Bruxelles-Capitale', 'Brussel-Hoofdstad', 'Brussels-Capital'],
  src_gaz: ['gaz', 'gas', 'gas'],
  src_charbon: ['charbon', 'steenkool', 'coal'],
  src_pétrole: ['pétrole', 'aardolie', 'oil'],
  src_déchets: ['déchets (incinération)', 'afval (verbranding)', 'waste (incineration)'],
  src_biomasse: ['biomasse', 'biomassa', 'biomass'],
  src_hydraulique: ['hydraulique', 'waterkracht', 'hydro'],
  nk_centrale: ['Centrale nucléaire', 'Kerncentrale', 'Nuclear power plant'],
  nk_recherche: ['Centre de recherche nucléaire', 'Nucleair onderzoekscentrum', 'Nuclear research centre'],
  'nk_déchets': ['Traitement de déchets radioactifs', 'Verwerking van radioactief afval', 'Radioactive waste processing'],
  'nk_radio-éléments': ['Production de radio-éléments médicaux', 'Productie van medische radio-isotopen', 'Medical radioisotope production'],
  country_BE: ['Belgique', 'België', 'Belgium'],
  country_NL: ['Pays-Bas (près de la frontière)', 'Nederland (nabij de grens)', 'Netherlands (near the border)'],
  country_FR: ['France (près de la frontière)', 'Frankrijk (nabij de grens)', 'France (near the border)'],
  sevesoIn: ['Sites Seveso sur la commune', 'Seveso-sites in de gemeente', 'Seveso sites in the municipality'],
  riskScope: ['Les couches sont affichées sur toute la carte ; les chiffres ci-dessous concernent cette commune.', 'De lagen worden op de hele kaart getoond; de cijfers hieronder gelden voor deze gemeente.', 'Layers are shown over the whole map; the figures below concern this municipality.'],
  srcFlood: ['Inondations : Bruxelles Environnement (carte d’aléa 2025, CC BY 4.0)', 'Overstromingen: Leefmilieu Brussel (gevarenkaart 2025, CC BY 4.0)', 'Flooding: Brussels Environment (2025 hazard map, CC BY 4.0)'],
  srcSeveso: ['Seveso : Bruxelles Environnement, Mercator (Flandre), SPW (Wallonie)', 'Seveso: Leefmilieu Brussel, Mercator (Vlaanderen), SPW (Wallonië)', 'Seveso: Brussels Environment, Mercator (Flanders), SPW (Wallonia)'],
  srcEnergy: ['Centrales, postes et sites nucléaires : © OpenStreetMap (ODbL)', 'Centrales, stations en nucleaire sites: © OpenStreetMap (ODbL)', 'Power plants, substations and nuclear sites: © OpenStreetMap (ODbL)'],
  srcQuake: ['Séismes : USGS (catalogue public)', 'Aardbevingen: USGS (openbare catalogus)', 'Earthquakes: USGS (public catalogue)'],
  soon: ['à venir', 'binnenkort', 'coming soon'],
  search: ['Chercher une commune…', 'Zoek een gemeente…', 'Search a municipality…'],
  reset: ['Voir toute la région', 'Hele gewest tonen', 'Show the whole region'],
  sources: ['Sources', 'Bronnen', 'Sources'],
  srcCrime: ['Criminalité : Police fédérale – DIP/ICT (clôture : 24/04/2026)', 'Criminaliteit: Federale politie – DRI/ICT (afsluiting: 24/04/2026)', 'Crime: Belgian Federal Police – DIP/ICT (data closed 24/04/2026)'],
  srcPop: ['Population par commune : IBSA & Statbel (Registre national)', 'Bevolking per gemeente: BISA & Statbel (Rijksregister)', 'Population by municipality: IBSA & Statbel (National Register)'],
  srcQuarters: ['Quartiers : Monitoring des Quartiers (IBSA), Statbel', 'Wijken: Wijkmonitoring (BISA), Statbel', 'Neighbourhoods: Neighbourhood Monitoring (IBSA), Statbel'],
  srcLimits: ['Limites : UrbIS (Région de Bruxelles-Capitale ; SPF Finances)', 'Grenzen: UrbIS (Brussels Hoofdstedelijk Gewest; FOD Financiën)', 'Boundaries: UrbIS (Brussels-Capital Region; FPS Finance)'],
  srcBase: ['Fonds de carte : voir en bas à droite', 'Achtergrondkaarten: zie rechtsonder', 'Base maps: see bottom right'],
  disclaimer: ["Projet personnel, non officiel. Les données ont été reprises et mises en forme par l'auteur du site ; en cas de doute, se référer aux sources. Ces chiffres décrivent des faits enregistrés, pas le risque encouru par une personne donnée.",
    'Persoonlijk, niet-officieel project. De gegevens zijn door de auteur overgenomen en opgemaakt; raadpleeg bij twijfel de bronnen. Deze cijfers beschrijven geregistreerde feiten, niet het risico voor een bepaalde persoon.',
    'Personal, unofficial project. The data were transcribed and formatted by the author; check the sources if in doubt. These figures describe recorded offences, not the risk faced by any given person.'],
  basePlan: ['Plan', 'Plan', 'Map'],
  baseTerrain: ['Plan terrain', 'Reliëfkaart', 'Terrain map'],
  baseSatellite: ['Satellite', 'Satelliet', 'Satellite'],
  transport: ['Transports', 'Vervoer', 'Transport'],
  hubs: ['Gares et aéroports', 'Stations en luchthavens', 'Stations and airports'],
  net_metro: ['Métro (STIB)', 'Metro (MIVB)', 'Metro (STIB-MIVB)'],
  net_tram: ['Tram (STIB)', 'Tram (MIVB)', 'Tram (STIB-MIVB)'],
  net_bus: ['Bus (STIB)', 'Bus (MIVB)', 'Bus (STIB-MIVB)'],
  net_delijn: ['Bus De Lijn', 'Bus De Lijn', 'De Lijn buses'],
  net_tec: ['Bus TEC', 'Bus TEC', 'TEC buses'],
  mode_Metro: ['Métro', 'Metro', 'Metro'],
  mode_Tram: ['Tram', 'Tram', 'Tram'],
  mode_Bus: ['Bus', 'Bus', 'Bus'],
  lineColours: ['couleur de chaque ligne', 'kleur per lijn', 'each line’s colour'],
  stops: ['Arrêts', 'Haltes', 'Stops'],
  stopsNote: ['Sans ligne choisie, les arrêts apparaissent en zoomant (échelle 500 m).', 'Zonder gekozen lijn verschijnen de haltes bij het inzoomen (schaal 500 m).', 'With no single line chosen, stops appear when zooming in (500 m scale).'],
  allLines: ['Choisir une seule ligne…', 'Eén lijn kiezen…', 'Choose a single line…'],
  oneLine: ['Une seule ligne', 'Eén lijn', 'Single line'],
  onlyThisLine: ['Afficher cette ligne seule', 'Alleen deze lijn tonen', 'Show this line only'],
  stibValidity: ['Attention : tracés STIB fournis par la source valables jusqu’au', 'Opgelet: de MIVB-trajecten van de bron zijn geldig tot', 'Note: the STIB routes provided by the source are valid until'],
  station: ['Gare', 'Station', 'Railway station'],
  airport: ['Aéroport', 'Luchthaven', 'Airport'],
  militaryAirport: ['Aéroport militaire', 'Militaire luchthaven', 'Military airport'],
  srcTransport: ['Transports et gares : Bruxelles Mobilité (STIB-MIVB, De Lijn, TEC, SNCB)', 'Vervoer en stations: Brussel Mobiliteit (MIVB, De Lijn, TEC, NMBS)', 'Transport and stations: Brussels Mobility (STIB-MIVB, De Lijn, TEC, SNCB)'],
  srcAirports: ['Aéroports : © contributeurs OpenStreetMap', 'Luchthavens: © OpenStreetMap-bijdragers', 'Airports: © OpenStreetMap contributors'],
  baseMap: ['Fond de carte', 'Achtergrondkaart', 'Base map'],
  phone: ['Téléphone', 'Telefoon', 'Phone'],
  emergency: ['Urgence', 'Noodgeval', 'Emergency'],
  legend: ['Légende', 'Legende', 'Legend'],
  legendRegion: ['Limite de la Région', 'Grens van het Gewest', 'Region boundary'],
  legendCommune: ['Limite de commune', 'Gemeentegrens', 'Municipality boundary'],
  legendQuarter: ['Limite de quartier', 'Wijkgrens', 'Neighbourhood boundary'],
  legendPolice: ['Limite de zone de police', 'Grens van politiezone', 'Police zone boundary'],
  legendSelected: ['Commune sélectionnée', 'Geselecteerde gemeente', 'Selected municipality'],
  legendOutside: ['Hors de la Région', 'Buiten het Gewest', 'Outside the Region'],
  legendNatural: ['Parc, bois ou forêt (nom)', 'Park, bos of woud (naam)', 'Park, wood or forest (name)'],
  srcPhones: ['Téléphones : sites des zones de police (vérifiés le 01/12/2026)', 'Telefoonnummers: websites van de politiezones (gecontroleerd op 01/12/2026)', 'Phone numbers: police zone websites (checked 1 December 2026)'],
  back: ['Retour à la région', 'Terug naar het gewest', 'Back to the region'],
  statistics: ['Statistiques', 'Statistieken', 'Statistics'],
  risks: ['Risques', 'Risico’s', 'Risks'],
  showQuarters: ['Afficher ses quartiers sur la carte', 'Wijken op de kaart tonen', 'Show its neighbourhoods on the map'],
  crimeHelp: ['Cliquez un type de fait pour le voir sur la carte.', 'Klik op een type feit om het op de kaart te zien.', 'Click an offence type to see it on the map.'],
  value: ['Valeur', 'Waarde', 'Value'],
  commune: ['Commune', 'Gemeente', 'Municipality'],
  quarter: ['Quartier', 'Wijk', 'Neighbourhood'],
  insCode: ['Code INS', 'NIS-code', 'NIS code'],
  area: ['Superficie', 'Oppervlakte', 'Area'],
  policeZone: ['Zone de police', 'Politiezone', 'Police zone'],
  year: ['Année', 'Jaar', 'Year'],
  facts: ['Faits', 'Feiten', 'Offences'],
  perThousand: ['‰ hab.', '‰ inw.', 'per 1,000'],
  jan1: ['1er janvier', '1 januari', '1 January'],
  inhabitants: ['Habitants', 'Inwoners', 'Residents'],
  change: ['Évolution du nombre de faits 2021–2025', 'Evolutie van het aantal feiten 2021–2025', 'Change in number of offences 2021–2025'],
  notShown: ['non affichée par la source', 'niet weergegeven door de bron', 'not shown by the source'],
  moreThan: ['plus de', 'meer dan', 'more than'],
  unitRate: ['faits pour 1 000 habitants', 'feiten per 1.000 inwoners', 'offences per 1,000 residents'],
  unitCount: ['nombre de faits', 'aantal feiten', 'number of offences'],
  unitKm2: ['faits par km²', 'feiten per km²', 'offences per km²'],
  perQuarter: ['par quartier', 'per wijk', 'by neighbourhood'],
  loadError: ['Limites introuvables : lancez le serveur depuis la racine du projet.', 'Grenzen niet gevonden: start de server vanuit de hoofdmap.', 'Boundaries not found: run the server from the project root.'],
  compare: ['Comparer', 'Vergelijken', 'Compare'],
  compareTerritories: ['Comparer des communes ou des quartiers', 'Gemeenten of wijken vergelijken', 'Compare municipalities or neighbourhoods'],
  addCompare: ['Ajouter à la comparaison', 'Toevoegen aan vergelijking', 'Add to comparison'],
  inCompare: ['Dans la comparaison', 'In de vergelijking', 'In the comparison'],
  compareHelp: ['Tapez un nom, ou utilisez « Ajouter à la comparaison » depuis une commune ou un quartier. Jusqu’à 4.', 'Typ een naam, of gebruik « Toevoegen aan vergelijking » bij een gemeente of wijk. Maximaal 4.', 'Type a name, or use “Add to comparison” from a municipality or neighbourhood. Up to 4.'],
  compareInput: ['Commune ou quartier', 'Gemeente of wijk', 'Municipality or neighbourhood'],
  compareFull: ['4 territoires choisis : retirez-en un pour en ajouter un autre.', '4 gebieden gekozen: verwijder er een om een ander toe te voegen.', '4 areas chosen: remove one to add another.'],
  remove: ['Retirer', 'Verwijderen', 'Remove'],
  close: ['Fermer', 'Sluiten', 'Close'],
  noMatch: ['Aucun lieu de ce nom', 'Geen plaats met die naam', 'No place of that name'],
  type: ['Type', 'Type', 'Type'],
  populationYear: ['Habitants (1er janvier 2025)', 'Inwoners (1 januari 2025)', 'Residents (1 January 2025)'],
  noQuarterCrime: ['Les statistiques de criminalité utilisées ici ne descendent pas au niveau du quartier.', 'De hier gebruikte criminaliteitscijfers zijn niet per wijk beschikbaar.', 'The crime statistics used here are not available by neighbourhood.'],
  compareCare: ["Population et densité : année 2025 pour tous. Superficie d'une commune d'après UrbIS, d'un quartier d'après la source des quartiers.",
    'Bevolking en dichtheid: jaar 2025 voor alle gebieden. Oppervlakte van een gemeente volgens UrbIS, van een wijk volgens de wijkbron.',
    'Population and density: 2025 for all areas. Municipality area from UrbIS, neighbourhood area from the neighbourhood source.'],
  ind_total: ['Tous les faits criminels enregistrés', 'Alle geregistreerde criminele feiten', 'All recorded offences'],
  ind_cambriolage_habitation: ['Cambriolages dans les habitations', 'Woninginbraken', 'Home burglaries'],
  ind_vol_a_la_tire: ['Vols à la tire', 'Zakkenrollerij', 'Pickpocketing'],
  ind_vol_violence_sans_arme: ['Vols avec violence sans arme', 'Diefstal met geweld zonder wapen', 'Violent theft without a weapon'],
  ind_vol_main_armee: ['Vols à main armée', 'Gewapende diefstal', 'Armed robbery'],
  ind_vol_voiture: ['Vols de voiture', 'Autodiefstal', 'Car theft'],
  ind_vol_velo: ['Vols de vélo', 'Fietsdiefstal', 'Bicycle theft'],
  ind_vols_extorsions: ['Vols et extorsions (tous)', 'Diefstal en afpersing (alle)', 'Theft and extortion (all)'],
  ind_violence: ["Infractions contre l'intégrité physique", 'Misdrijven tegen de lichamelijke integriteit', 'Offences against physical integrity'],
  ind_degradations: ['Dégradations de la propriété', 'Beschadiging van eigendom', 'Property damage'],
  ind_criminalite_informatique: ['Criminalité informatique', 'Informaticacriminaliteit', 'Computer crime'],
  ind_homicide: ['Assassinats et meurtres accomplis', 'Voltooide moorden en doodslagen', 'Murders (completed)'],
  ind_tentative_homicide: ["Tentatives d'assassinat et de meurtre", 'Pogingen tot moord en doodslag', 'Attempted murders'],
};

const requested = new URLSearchParams(window.location.search).get('lang') || window.localStorage.getItem('lang');
let lang = LANGS.includes(requested) ? requested : 'fr';
const languageListeners = [];

const t = (key) => (STRINGS[key] ? STRINGS[key][LANGS.indexOf(lang)] : key);
const onLanguage = (listener) => languageListeners.push(listener);
const number = (v, digits = 0) => v.toLocaleString(LOCALES[lang], { maximumFractionDigits: digits });

// Noms : néerlandais officiels ; anglais seulement quand une forme anglaise existe, sinon la forme française
const communeName = (p) => {
  if (lang === 'nl') return p.NAMEDUT;
  return lang === 'en' && p.NAMEFRE === 'Bruxelles' ? 'Brussels' : p.NAMEFRE;
};
const quarterName = (p) => p.noms[lang];

function translatePage() {
  document.documentElement.lang = lang;
  document.title = t('title');
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
    el.setAttribute('aria-label', t(el.dataset.i18nPlaceholder));
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  document.querySelectorAll('[data-lang]').forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.lang === lang)));
}

function setLanguage(next) {
  if (!LANGS.includes(next) || next === lang) return;
  lang = next;
  window.localStorage.setItem('lang', lang);
  // L'adresse suit la langue, pour que le lien partagé ou rechargé garde le choix
  const url = new URL(window.location.href);
  url.searchParams.set('lang', lang);
  window.history.replaceState(null, '', url);
  translatePage();
  languageListeners.forEach((listener) => listener());
}

document.querySelectorAll('[data-lang]').forEach((el) => el.addEventListener('click', () => setLanguage(el.dataset.lang)));
translatePage();
