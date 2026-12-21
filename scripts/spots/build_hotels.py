"""Turn Overture's lodging records into the app's hotel directory (src/data/hotelsDirectory.json).

    python3 scripts/spots/fetch_overture.py 2026-12-16.0 /tmp/overture-tg.pkl
    python3 scripts/spots/build_hotels.py /tmp/overture-tg.pkl 2026-12-16.0

Every hotel, guesthouse, residence and lodge with a name, filed under its
region and town. Open data gives the name, position, address, phone, website
and social page. Prices, stars, amenities, photos and ratings are NOT in the
data, so they stay empty: the app shows "price on request" and asks travellers
to check with the hotel. Nothing is invented.
"""
import json
import math
import pickle
import re
import sys

from build_spots import ROOT, TOWNS, nearest_town, norm, region_of

MIN_CONFIDENCE = 0.5
LODGING = {"hotel", "resort", "motel", "lodging", "inn", "bed_and_breakfast", "hostel", "guest_house", "lodge",
           "holiday_rental_home", "campground"}

# Records that are not a place to stay, or duplicate a curated hotel (Radisson Blu 2 Février, Sarakawa).
EXCLUDE = {norm(n) for n in """
Royal Palace Ministry|Fezcom|Al Nour and GE Associates|La plume du Chef Restaurant|Lomé|Hotel list Africa Akoumapé Togo
Location vacances Lomé|Groupe Lolapaloza|Marius Kavacha|Alcorhotels TOGO
Hôtel 2 Février|Radisson BLU LOME|Hotel del 2 de Febrero|Hôtel SARAKAWA Lomé|Sarakawa
""".replace("\n", "|").split("|") if n.strip()}

RENAME = {norm(k): v for k, v in {
    'Hotel le berceau" Notsè': "Hôtel Le Berceau",
    "HÔTel Ti Amo Togo": "Hôtel Ti Amo",
    "HÔTel Leota": "Hôtel Leota",
    "Atlas HÔTel": "Atlas Hôtel",
    "Pefaco Hotel Prestige Lomé · Togo": "Pefaco Hôtel Prestige",
    "Blue Turtle Bay , Lomé": "Blue Turtle Bay",
    "Hotel Clementine officiel": "Hôtel Clémentine",
    "Maison Villa Bellevue de vacance location privé": "Villa Bellevue",
    "Love hotel lomé togo": "Love Hôtel",
    "HOTEL UNION  Lome - Kara": "Hôtel Union",
    "Hotel La Concorde Lomé": "Hôtel La Concorde",
    "Hôtel la révérence Lomé et Sokodé": "Hôtel La Révérence",
}.items()}

# Overture localities that are regions, prefectures or the country, not towns.
NOT_TOWNS = {"region maritime", "region des plateaux", "region centrale", "region de la kara", "region des savanes",
             "togo", "zio", "golfe", "lacs"}
CLEAN_TOWN = {"agbodrafo (porto-seguro)": "Agbodrafo", "agou-gare": "Agou"}


def town_for(locality, lat, lng):
    """The record's own locality when it is a real town near the pin, else the nearest known town."""
    if locality:
        n = norm(locality)
        if n not in NOT_TOWNS:
            name = CLEAN_TOWN.get(n, locality.strip())
            known = next((t for t in TOWNS if norm(t) == norm(name)), None)
            if not known:
                return name  # a small town or district the app has no point for (Baguida, Sanguéra, Défalé…)
            a, b = TOWNS[known]
            if math.hypot(lat - a, lng - b) * 111 < 40:
                return known
    return nearest_town(lat, lng) or nearest_town(lat, lng, max_km=60)


def hotel_type(cat, name):
    n = norm(name)
    if re.search(r"appart|residence|villa\b|location|rental", n) or cat == "holiday_rental_home":
        return "residence"
    if re.search(r"lodge|campement|camp\b|\beco\b|ecolodge", n) or cat == "campground":
        return "eco-lodge"
    if re.search(r"guest ?house|auberge|gite|maison d.hotes|b ?& ?b|chez\b", n) or cat in {"bed_and_breakfast", "hostel", "guest_house", "inn"}:
        return "guesthouse"
    return "hotel"


TYPE_WORDS = {
    "hotel": ("A hotel", "Un hôtel"),
    "guesthouse": ("A guesthouse", "Une maison d'hôtes"),
    "residence": ("Rooms or apartments to rent", "Des chambres ou appartements à louer"),
    "eco-lodge": ("A lodge", "Un lodge"),
}
REGION_NAMES = {
    "maritime": ("the Maritime region", "la région Maritime"),
    "plateaux": ("the Plateaux region", "la région des Plateaux"),
    "centrale": ("the Centrale region", "la région Centrale"),
    "kara": ("the Kara region", "la région de la Kara"),
    "savanes": ("the Savanes region", "la région des Savanes"),
}


def description(kind, city, region):
    (te, tf), (re_, rf) = TYPE_WORDS[kind], REGION_NAMES[region]
    where_en = f"in {city}, {re_}" if city else f"in {re_}"
    where_fr = f"à {city}, {rf}" if city else f"dans {rf}"
    return {
        # The detail page adds the open-data notice under this text, so it stays short.
        "en": f"{te} {where_en}.",
        "fr": f"{tf} {where_fr}.",
    }


def main(pkl, release):
    rows = pickle.load(open(pkl, "rb"))
    pin = lambda r: (round(r["bbox"]["ymin"], 4), round(r["bbox"]["xmin"], 4))
    shared = {}
    for r in rows:
        shared[pin(r)] = shared.get(pin(r), 0) + 1

    hotels = []
    for r in rows:
        cat = (r["taxonomy"] or {}).get("primary") or r["basic_category"]
        name = ((r["names"] or {}).get("primary") or "").strip()
        if cat not in LODGING or not name or r["confidence"] < MIN_CONFIDENCE or norm(name) in EXCLUDE:
            continue
        if r["operating_status"] in ("permanently_closed", "temporarily_closed"):
            continue
        b = r["bbox"]
        lat, lng = round((b["ymin"] + b["ymax"]) / 2, 5), round((b["xmin"] + b["xmax"]) / 2, 5)
        region = region_of(lat, lng)
        if not region:
            continue
        addr = (r["addresses"] or [{}])[0]
        city = town_for(addr.get("locality"), lat, lng)
        name = re.sub(r"\s+", " ", RENAME.get(norm(name), name))
        kind = hotel_type(cat, name)
        h = dict(id="ov-" + r["id"].replace("-", "")[:10], name=name, city=city, region=region, type=kind,
                 lat=lat, lng=lng, address=(addr.get("freeform") or "").strip(), conf=r["confidence"])
        if shared[pin(r)] >= 5:
            h["approx"] = True
        if r["phones"]:
            h["phone"] = r["phones"][0]
        sites = [w for w in r["websites"] or [] if not re.search(r"wikipedia\.org|google\.com|wa\.me/", w)]
        if sites:
            h["website"] = sites[0]
        if r["socials"]:
            h["social"] = r["socials"][0]
        hotels.append(h)

    # One record per hotel: same name within ~10 km. Keep the most confident, borrow missing contact fields.
    key = lambda h: re.sub(r"[^a-z0-9]", "", norm(h["name"]))
    hotels.sort(key=lambda h: -h["conf"])
    kept = []
    for h in hotels:
        twin = next((k for k in kept if key(k) == key(h) and abs(k["lat"] - h["lat"]) < 0.09 and abs(k["lng"] - h["lng"]) < 0.09), None)
        if twin:
            for f in ("address", "phone", "website", "social"):
                if h.get(f) and not twin.get(f):
                    twin[f] = h[f]
        else:
            kept.append(h)

    out = []
    for h in kept:
        out.append({
            "id": h["id"],
            "name": h["name"],
            "city": h["city"],
            "region": h["region"],
            "type": h["type"],
            "stars": 0,
            "pricePerNightXof": None,
            "amenities": [],
            "location": {"lat": h["lat"], "lng": h["lng"], "address": h["address"] or h["city"]},
            "images": [],
            "description": description(h["type"], h["city"], h["region"]),
            "bookingUrl": "",
            "contactPhone": h.get("phone", ""),
            **({"website": h["website"]} if h.get("website") else {}),
            **({"social": h["social"]} if h.get("social") else {}),
            **({"approx": True} if h.get("approx") else {}),
            "ratingAvg": 0,
            "reviewCount": 0,
            "isSponsored": False,
            "source": "overture",
        })
    ids = [h["id"] for h in out]
    assert len(ids) == len(set(ids)), "duplicate ids"
    order = ["maritime", "plateaux", "centrale", "kara", "savanes"]
    out.sort(key=lambda h: (order.index(h["region"]), norm(h["city"]), norm(h["name"])))
    dataset = {
        "_meta": {
            "source": f"Overture Maps Foundation, places theme, release {release}",
            "license": "CDLA-Permissive-2.0",
            "attribution": "© Overture Maps Foundation. Place data from Meta and Microsoft via Overture.",
            "built": "scripts/spots/build_hotels.py",
        },
        "hotels": out,
    }
    path = ROOT / "src/data/hotelsDirectory.json"
    path.write_text(json.dumps(dataset, ensure_ascii=False, separators=(",", ":")) + "\n")
    counts = {}
    for h in out:
        counts[h["region"]] = counts.get(h["region"], 0) + 1
    types = {}
    for h in out:
        types[h["type"]] = types.get(h["type"], 0) + 1
    print(len(out), "hotels ->", path.relative_to(ROOT), counts, types)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
