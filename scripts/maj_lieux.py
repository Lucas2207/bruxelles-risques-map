#!/usr/bin/env python3
"""Écoles, commerces alimentaires, stations-service et bornes de recharge de la Région, avec leur nombre par quartier, commune et Région.

Sources, retéléchargées à chaque lancement :
  écoles (maternel à secondaire) : Bruxelles Mobilité, WFS bm_other:schools (CC0)
  enseignement supérieur, commerces, stations-service et bornes : OpenStreetMap, extrait « Belgique » de Geofabrik (ODbL, environ
  700 Mo, lu avec pyosmium : pip install osmium). OSM_FILE=fichier.osm.pbf : lire un extrait déjà là.
Sorties : data/processed/ecoles.json, commerces.json, stations.json et transport/axes.json (autoroutes, voies rapides et
grandes lignes de train de Belgique, routes principales de la Région), transport/trains.json (départ et terminus des trains
passant par la Région), risques/pressings.geojson (nettoyage à sec). Au moindre problème (source injoignable ou chute de plus de
10 % du nombre d'éléments), les anciens fichiers sont gardés et le script sort en erreur.

Lancé chaque mois par GitHub Actions dans le dépôt du site (automatisation/maj-lieux.yml).
À la main : python3 scripts/maj_lieux.py
"""
import http.client
import json
import os
import shutil
import time
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROC = ROOT / "data/processed"
AGENT = {"User-Agent": "open-data-map-build/1.0"}
WFS = ("https://data.mobility.brussels/geoserver/bm_other/wfs?service=WFS&version=2.0.0&request=GetFeature"
       "&typeName=bm_other:schools&outputFormat=application/json&srsName=EPSG:4326")
EXTRACT = "https://download.geofabrik.de/europe/belgium-latest.osm.pbf"
SHOPS = ["supermarket", "convenience", "bakery", "butcher", "greengrocer"]
MIN_RATIO = 0.9
ENERGY = ["fuel", "charging_station"]
FUELS = {"diesel": "diesel", "octane_95": "95", "e10": "E10", "octane_98": "98", "lpg": "LPG", "cng": "CNG", "adblue": "AdBlue"}
# Classés « université » ou « college » dans OpenStreetMap sans être des écoles : cours pour adultes, centre de formation,
# académies savantes. Vérifiés un par un.
NOT_SCHOOLS = {
    "Sasasa", "BF construction",
    "Académie royale de Médecine de Belgique - Koninklijke Academie voor Geneeskunde van België",
    "Koninklijke Vlaamse Academie van België voor Wetenschappen en Kunsten",
    "Académie royale de Langue et Littératures de Belgique",
    "Académie royale des Sciences, des Lettres et des Beaux-Arts de Belgique",
}


def fetch(urls, data=None, tries=6):
    """JSON de la première adresse qui répond, en les essayant à tour de rôle."""
    for attempt in range(tries):
        url = urls[attempt % len(urls)]
        try:
            request = urllib.request.Request(url, data=data, headers=AGENT)
            with urllib.request.urlopen(request, timeout=90) as response:
                result = json.load(response)
            assert not result.get("remark"), result["remark"]  # réponse tronquée
            return result
        except (OSError, ValueError, AssertionError, http.client.HTTPException) as error:
            print(f"essai {attempt + 1}, {urllib.parse.urlsplit(url).netloc} : {error}", flush=True)
            if attempt == tries - 1:
                raise
            time.sleep(20 * (attempt + 1))


def inside(x, y, geometry):
    polygons = geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]
    for rings in polygons:
        odd = False  # les trous inversent la parité
        for ring in rings:
            for (x1, y1, *_), (x2, y2, *_) in zip(ring, ring[1:]):
                if (y1 > y) != (y2 > y) and x < x1 + (y - y1) / (y2 - y1) * (x2 - x1):
                    odd = not odd
        if odd:
            return True
    return False


def territories(name, key):
    features = json.loads((PROC / f"{name}.geojson").read_text(encoding="utf-8"))["features"]
    return {str(f["properties"][key]): f["geometry"] for f in features}


def count(points, columns):
    """{niveau: {code: [total, *colonnes]}} ; columns : une fonction booléenne par colonne."""
    levels = {"quartiers": territories("quartiers", "code"), "communes": territories("communes", "NISCODE")}
    out = {level: {code: [0] * (len(columns) + 1) for code in shapes} for level, shapes in levels.items()}
    out["region"] = [0] * (len(columns) + 1)
    for point in points:
        row = [1, *(int(test(point)) for test in columns)]
        targets = [out["region"]]
        for level, shapes in levels.items():
            code = next((c for c, g in shapes.items() if inside(point[0], point[1], g)), None)
            if code:
                targets.append(out[level][code])
        for target in targets:
            for i, value in enumerate(row):
                target[i] += value
    return out


def street(*parts):
    return " ".join(p.strip() for p in parts if p and p.strip())


def download():
    if os.environ.get("OSM_FILE"):
        return os.environ["OSM_FILE"]
    path = ROOT / "data/raw/osm/belgium-latest.osm.pbf"
    path.parent.mkdir(parents=True, exist_ok=True)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(EXTRACT, headers=AGENT), timeout=90) as response, open(path, "wb") as out:
                shutil.copyfileobj(response, out, 1 << 20)
                size = int(response.headers["Content-Length"])
            assert path.stat().st_size == size, f"extrait incomplet : {path.stat().st_size} octets sur {size}"
            return str(path)
        except (OSError, AssertionError, http.client.HTTPException) as error:
            print(f"essai {attempt + 1}, extrait Geofabrik : {error}", flush=True)
            if attempt == 2:
                raise
            time.sleep(60)


def centre(locations):
    """Centre du rectangle englobant, comme « out center » d'Overpass."""
    lons, lats = zip(*locations)
    return round((min(lons) + max(lons)) / 2, 5), round((min(lats) + max(lats)) / 2, 5)


def openstreetmap(path):
    """(lon, lat, étiquettes) des objets cherchés (commerces, supérieur, stations, bornes) situés dans la Région."""
    import osmium  # seulement ici : le reste du script n'a besoin que de la bibliothèque standard

    communes = list(territories("communes", "NISCODE").values())
    xs, ys = zip(*(p[:2] for g in communes for poly in (g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]])
                   for p in poly[0]))
    keys = osmium.filter.KeyFilter("shop", "amenity")
    for obj in osmium.FileProcessor(path).with_areas(keys).with_filter(keys):
        shop, amenity = obj.tags.get("shop"), obj.tags.get("amenity")
        if shop not in (*SHOPS, "dry_cleaning") and amenity not in ("university", "college", *ENERGY):
            continue
        if obj.is_node():
            points = [(obj.location.lon, obj.location.lat)]
        elif obj.is_way():
            points = [(n.location.lon, n.location.lat) for n in obj.nodes if n.location.valid()]
        elif obj.is_area() and not obj.from_way():  # relations ; les chemins fermés sont déjà vus comme chemins
            points = [(n.lon, n.lat) for ring in obj.outer_rings() for n in ring]
        else:
            continue
        if not points:
            continue
        lon, lat = centre(points)
        if min(xs) <= lon <= max(xs) and min(ys) <= lat <= max(ys) and any(inside(lon, lat, g) for g in communes):
            yield lon, lat, {tag.k: tag.v for tag in obj.tags}


def schools(osm):
    """[lon, lat, nom, niveaux (1 maternel, 2 primaire, 4 secondaire, 8 supérieur), langue, spécialisé, adresse]"""
    points = []
    for feature in fetch([WFS])["features"]:
        p = feature["properties"]
        lon, lat = feature["geometry"]["coordinates"][:2]
        levels = 1 * bool(p["level_maternal"]) + 2 * bool(p["level_primary"]) + 4 * bool(p["level_secondary"])
        kind = f"{p.get('school_type_fr') or ''} {p.get('school_type_nl') or ''}".lower()
        points.append([round(lon, 5), round(lat, 5), p["school_name"].strip(), levels, p["language"] or "",
                       int("spécialisé" in kind or "buitengewoon" in kind), street(p.get("road_fr"), p.get("housenr"))])
    seen = set()  # supérieur : un nom une seule fois par campus (environ 300 m)
    for lon, lat, tags in osm:
        name = tags.get("name")
        if tags.get("amenity") not in ("university", "college") or not name or name in NOT_SCHOOLS:
            continue
        key = (name, round(lon / 0.004), round(lat / 0.003))
        if key not in seen:
            seen.add(key)
            points.append([lon, lat, name, 8, "", 0, street(tags.get("addr:street"), tags.get("addr:housenumber"))])
    return sorted(points)


def shops(osm):
    """[lon, lat, nom, type (rang dans SHOPS), adresse]"""
    return sorted([lon, lat, tags.get("name") or tags.get("brand") or "", SHOPS.index(tags["shop"]),
                   street(tags.get("addr:street"), tags.get("addr:housenumber"))]
                  for lon, lat, tags in osm if tags.get("shop") in SHOPS)


def dry_cleaners(osm):
    """Pressings (solvants) en GeoJSON. Les laveries automatiques (shop=laundry : eau et lessive) ne sont pas reprises."""
    features = [{"type": "Feature", "geometry": {"type": "Point", "coordinates": [lon, lat]},
                 "properties": {"nom": tags.get("name") or tags.get("brand") or "",
                                "adresse": street(tags.get("addr:street"), tags.get("addr:housenumber"))}}
                for lon, lat, tags in osm if tags.get("shop") == "dry_cleaning"]
    features.sort(key=lambda f: f["geometry"]["coordinates"])
    return {"type": "FeatureCollection", "maj": date.today().isoformat(), "features": features}


def write_dry_cleaners(data):
    path = PROC / "risques/pressings.geojson"
    before = len(json.loads(path.read_text(encoding="utf-8"))["features"]) if path.exists() else 0
    # Une trentaine de points : seuil plus large que pour les autres lieux
    assert data["features"] and len(data["features"]) >= before * 0.7, f"pressings : {len(data['features'])} contre {before}, rien n'est écrit"
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def stations(osm):
    """[lon, lat, nom, type (rang dans ENERGY), adresse, carburants renseignés ou nombre de places de recharge, accès]
    Bornes privées et bornes réservées aux vélos écartées."""
    points = []
    for lon, lat, tags in osm:
        kind = tags.get("amenity")
        if kind not in ENERGY or tags.get("access") in ("private", "no") or (kind == "charging_station" and tags.get("motorcar") == "no"):
            continue
        detail = (", ".join(label for key, label in FUELS.items() if tags.get(f"fuel:{key}") == "yes") if kind == "fuel"
                  else tags.get("capacity", ""))
        points.append([lon, lat, tags.get("name") or tags.get("brand") or tags.get("operator") or "", ENERGY.index(kind),
                       street(tags.get("addr:street"), tags.get("addr:housenumber")), detail, tags.get("access", "")])
    return sorted(points)


ROADS = ["motorway", "trunk", "primary", "rail"]
TOLERANCE = 0.0003  # simplification des tracés, en degrés (environ 25 m)


def simplify(line):
    """Douglas-Peucker : garde les points qui s'écartent de plus de TOLERANCE de la corde."""
    keep, stack = {0, len(line) - 1}, [(0, len(line) - 1)]
    while stack:
        first, last = stack.pop()
        (x1, y1), (x2, y2) = line[first], line[last]
        length = ((x2 - x1) ** 2 + (y2 - y1) ** 2) ** 0.5
        worst, index = 0, None
        for i in range(first + 1, last):
            x, y = line[i]
            gap = abs((x2 - x1) * (y1 - y) - (x1 - x) * (y2 - y1)) / length if length else ((x - x1) ** 2 + (y - y1) ** 2) ** 0.5
            if gap > worst:
                worst, index = gap, i
        if worst > TOLERANCE:
            keep.add(index)
            stack += [(first, index), (index, last)]
    return [[round(line[i][0], 4), round(line[i][1], 4)] for i in sorted(keep)]


def join(lines):
    """Met bout à bout les tronçons qui se suivent, pour alléger le fichier."""
    starts = {}
    for i, line in enumerate(lines):
        starts.setdefault(line[0], []).append(i)
    ends = {line[-1] for line in lines}
    used, out = set(), []
    for i in sorted(range(len(lines)), key=lambda i: lines[i][0] in ends):
        if i in used:
            continue
        used.add(i)
        chain = list(lines[i])
        while True:
            following = next((j for j in starts.get(chain[-1], []) if j not in used), None)
            if following is None:
                break
            used.add(following)
            chain += lines[following][1:]
        out.append(chain)
    return out


def axes(ways):
    """ways : (étiquettes, [(lon, lat), …]). Regroupés par catégorie et numéro ; les routes principales hors Région sont écartées."""
    communes = list(territories("communes", "NISCODE").values())
    groups = {}
    for tags, line in ways:
        kind = tags.get("highway") or ("rail" if tags.get("railway") == "rail" and tags.get("usage") == "main" else None)
        if kind not in ROADS or len(line) < 2:
            continue
        if kind == "primary" and not any(inside(*line[len(line) // 2], g) for g in communes):
            continue
        groups.setdefault((kind, tags.get("ref", ""), tags.get("int_ref", "")), []).append([tuple(p) for p in line])
    features = [{"type": "Feature", "properties": {"kind": kind, "ref": ref, "int_ref": int_ref},
                 "geometry": {"type": "MultiLineString", "coordinates": [simplify(c) for c in join(lines)]}}
                for (kind, ref, int_ref), lines in sorted(groups.items())]
    return {"type": "FeatureCollection", "maj": date.today().isoformat(), "features": features}


def osm_ways(path):
    import osmium

    keys = osmium.filter.KeyFilter("highway", "railway")
    for obj in osmium.FileProcessor(path).with_locations().with_filter(keys):
        if obj.is_way():
            tags = {tag.k: tag.v for tag in obj.tags}
            if tags.get("highway") in ("motorway", "trunk", "primary") or (tags.get("railway") == "rail" and tags.get("usage") == "main"):
                yield tags, [(n.location.lon, n.location.lat) for n in obj.nodes if n.location.valid()]


def write_axes(data):
    path = PROC / "transport/axes.json"
    if path.exists():
        before = len(json.loads(path.read_text(encoding="utf-8"))["features"])
        assert len(data["features"]) >= before * MIN_RATIO, f"axes : {len(data['features'])} contre {before}, rien n'est écrit"
    path.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")


def trains(relations):
    """Services ferroviaires (étiquettes de relations route=train) : [service, numéro, départ, terminus], sans doublon."""
    rows = {(t.get("service", ""), t.get("ref", ""), t["from"], t["to"]) for t in relations if t.get("from") and t.get("to")}
    return {"maj": date.today().isoformat(), "trains": sorted(map(list, rows))}


def osm_trains(path):
    """Étiquettes des relations route=train qui empruntent une voie située dans la Région."""
    import osmium

    communes = list(territories("communes", "NISCODE").values())
    rails = set()
    for obj in osmium.FileProcessor(path).with_locations().with_filter(osmium.filter.KeyFilter("railway")):
        if obj.is_way() and obj.tags.get("railway") == "rail":
            points = [(n.location.lon, n.location.lat) for n in obj.nodes if n.location.valid()]
            if points and any(inside(*points[len(points) // 2], g) for g in communes):
                rails.add(obj.id)
    for obj in osmium.FileProcessor(path).with_filter(osmium.filter.KeyFilter("route")):
        if obj.is_relation() and obj.tags.get("route") == "train" and any(m.type == "w" and m.ref in rails for m in obj.members):
            yield {tag.k: tag.v for tag in obj.tags}


def write_trains(data):
    path = PROC / "transport/trains.json"
    before = len(json.loads(path.read_text(encoding="utf-8"))["trains"]) if path.exists() else 0
    # L'extrait Belgique ne contient pas toujours les longs parcours en entier : seuil plus large que pour les lieux
    assert data["trains"] and len(data["trains"]) >= before * 0.7, f"trains : {len(data['trains'])} contre {before}, rien n'est écrit"
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def main():
    extract = download()
    osm = list(openstreetmap(extract))
    sets = {
        "ecoles": (schools(osm), [lambda p, bit=bit: bool(p[3] & bit) for bit in (1, 2, 4, 8)]),
        "commerces": (shops(osm), [lambda p, kind=kind: p[3] == kind for kind in range(len(SHOPS))]),
        "stations": (stations(osm), [lambda p, kind=kind: p[3] == kind for kind in range(len(ENERGY))]),
    }
    results = {}
    for name, (points, columns) in sets.items():
        path = PROC / f"{name}.json"
        before = len(json.loads(path.read_text(encoding="utf-8"))["points"]) if path.exists() else 0
        assert points and len(points) >= before * MIN_RATIO, f"{name} : {len(points)} éléments contre {before}, rien n'est écrit"
        results[path] = {"maj": date.today().isoformat(), "points": points, **count(points, columns)}
    write_dry_cleaners(dry_cleaners(osm))
    write_axes(axes(osm_ways(extract)))
    write_trains(trains(osm_trains(extract)))
    for path, result in results.items():
        path.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(path.name, "Région :", result["region"])


if __name__ == "__main__":
    main()
