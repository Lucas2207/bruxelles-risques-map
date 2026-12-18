#!/usr/bin/env python3
"""Écoles et commerces alimentaires de la Région, avec leur nombre par quartier, commune et Région.

Sources, retéléchargées à chaque lancement :
  écoles (maternel à secondaire) : Bruxelles Mobilité, WFS bm_other:schools (CC0)
  enseignement supérieur et commerces alimentaires : OpenStreetMap, API Overpass (ODbL)
Sorties : data/processed/ecoles.json et commerces.json. Au moindre problème (source injoignable ou chute de plus de
10 % du nombre d'éléments), les anciens fichiers sont gardés et le script sort en erreur.

Lancé chaque mois par GitHub Actions dans le dépôt du site (automatisation/maj-lieux.yml).
À la main : python3 scripts/maj_lieux.py
"""
import http.client
import json
import time
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

PROC = Path(__file__).resolve().parent.parent / "data/processed"
AGENT = {"User-Agent": "open-data-map-build/1.0"}
WFS = ("https://data.mobility.brussels/geoserver/bm_other/wfs?service=WFS&version=2.0.0&request=GetFeature"
       "&typeName=bm_other:schools&outputFormat=application/json&srsName=EPSG:4326")
OVERPASS = "https://overpass-api.de/api/interpreter"
AREA = '[out:json][timeout:120];area["ISO3166-2"="BE-BRU"]->.r;'
SHOPS = ["supermarket", "convenience", "bakery", "butcher", "greengrocer"]
MIN_RATIO = 0.9
# Classés « université » ou « college » dans OpenStreetMap sans être des écoles : cours pour adultes, centre de formation,
# académies savantes. Vérifiés un par un.
NOT_SCHOOLS = {
    "Sasasa", "BF construction",
    "Académie royale de Médecine de Belgique - Koninklijke Academie voor Geneeskunde van België",
    "Koninklijke Vlaamse Academie van België voor Wetenschappen en Kunsten",
    "Académie royale de Langue et Littératures de Belgique",
    "Académie royale des Sciences, des Lettres et des Beaux-Arts de Belgique",
}


def fetch(url, data=None, tries=6):
    for attempt in range(tries):
        try:
            request = urllib.request.Request(url, data=data, headers=AGENT)
            with urllib.request.urlopen(request, timeout=200) as response:
                return json.load(response)
        except (OSError, ValueError, http.client.HTTPException) as error:
            print(f"essai {attempt + 1} : {error}")
            if attempt == tries - 1:
                raise
            time.sleep(60 * (attempt + 1))


def overpass(selector):
    query = f"{AREA}nwr{selector}(area.r);out center tags;"
    result = fetch(OVERPASS, urllib.parse.urlencode({"data": query}).encode())
    assert not result.get("remark"), result["remark"]  # réponse tronquée
    for element in result["elements"]:
        where = element.get("center", element)
        yield round(where["lon"], 5), round(where["lat"], 5), element["tags"]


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


def schools():
    """[lon, lat, nom, niveaux (1 maternel, 2 primaire, 4 secondaire, 8 supérieur), langue, spécialisé, adresse]"""
    points = []
    for feature in fetch(WFS)["features"]:
        p = feature["properties"]
        lon, lat = feature["geometry"]["coordinates"][:2]
        levels = 1 * bool(p["level_maternal"]) + 2 * bool(p["level_primary"]) + 4 * bool(p["level_secondary"])
        kind = f"{p.get('school_type_fr') or ''} {p.get('school_type_nl') or ''}".lower()
        points.append([round(lon, 5), round(lat, 5), p["school_name"].strip(), levels, p["language"] or "",
                       int("spécialisé" in kind or "buitengewoon" in kind), street(p.get("road_fr"), p.get("housenr"))])
    seen = set()  # supérieur : un nom une seule fois par campus (environ 300 m)
    for lon, lat, tags in overpass('["amenity"~"^(university|college)$"]["name"]'):
        key = (tags["name"], round(lon / 0.004), round(lat / 0.003))
        if key not in seen and tags["name"] not in NOT_SCHOOLS:
            seen.add(key)
            points.append([lon, lat, tags["name"], 8, "", 0, street(tags.get("addr:street"), tags.get("addr:housenumber"))])
    return sorted(points)


def shops():
    """[lon, lat, nom, type (rang dans SHOPS), adresse]"""
    return sorted([lon, lat, tags.get("name") or tags.get("brand") or "", SHOPS.index(tags["shop"]),
                   street(tags.get("addr:street"), tags.get("addr:housenumber"))]
                  for lon, lat, tags in overpass(f'["shop"~"^({"|".join(SHOPS)})$"]'))


def main():
    sets = {
        "ecoles": (schools(), [lambda p, bit=bit: bool(p[3] & bit) for bit in (1, 2, 4, 8)]),
        "commerces": (shops(), [lambda p, kind=kind: p[3] == kind for kind in range(len(SHOPS))]),
    }
    results = {}
    for name, (points, columns) in sets.items():
        path = PROC / f"{name}.json"
        before = len(json.loads(path.read_text(encoding="utf-8"))["points"]) if path.exists() else 0
        assert points and len(points) >= before * MIN_RATIO, f"{name} : {len(points)} éléments contre {before}, rien n'est écrit"
        results[path] = {"maj": date.today().isoformat(), "points": points, **count(points, columns)}
    for path, result in results.items():
        path.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(path.name, "Région :", result["region"])


if __name__ == "__main__":
    main()
