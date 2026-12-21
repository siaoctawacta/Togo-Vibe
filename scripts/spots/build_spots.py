"""Turn Overture's Togo places into the app's spots dataset (src/data/spots.json).

    python3 scripts/spots/fetch_overture.py 2026-12-16.0 /tmp/overture-tg.pkl
    python3 scripts/spots/build_spots.py /tmp/overture-tg.pkl 2026-12-16.0

Steps: map Overture's taxonomy (or the name) to one of the app's 36
subcategories, drop low-confidence and closed places, drop names that the
manual review below found to be miscategorised, merge duplicates, then add
the editorial entries (festivals, ceremonies and landmarks that are not
businesses) and a few clearly flagged samples.
"""
import json
import math
import pickle
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MIN_CONFIDENCE = 0.5


def norm(s):
    # NFKD (not NFD) also folds styled page names like "𝗖𝗢𝗣𝗔" to plain letters.
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower().strip()


# --- Region lookup: point in polygon against the app's own region outlines ---
MAP_SRC = (ROOT / "src/data/togoMap.ts").read_text()
MIN_LNG, MAX_LAT, K, COS = -0.166109, 11.134980, 100, 0.988710
SHAPES = [
    (m.group(1), [tuple(map(float, p.split())) for p in re.findall(r"[\d.]+ [\d.]+", m.group(2))])
    for m in re.finditer(r"id: '(\w+)',\s*label:[^\n]*\n\s*d: '([^']+)'", MAP_SRC)
]


def inside(x, y, pts):
    hit = False
    for i in range(len(pts)):
        (x1, y1), (x2, y2) = pts[i], pts[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit


def region_of(lat, lng):
    x, y = (lng - MIN_LNG) * COS * K, (MAX_LAT - lat) * K
    for rid, pts in SHAPES:
        if inside(x, y, pts):
            return rid
    # Just off the outline (the coast, a border town): nearest vertex within ~5 km.
    d, rid = min((min((px - x) ** 2 + (py - y) ** 2 for px, py in pts), rid) for rid, pts in SHAPES)
    return rid if d < 25 else None


# Towns used when Overture has no locality (or only a prefecture name).
TOWNS = {
    "Lomé": (6.137, 1.212), "Aného": (6.228, 1.592), "Agbodrafo": (6.213, 1.512), "Togoville": (6.236, 1.486), "Tsévié": (6.426, 1.213),
    "Vogan": (6.334, 1.531), "Tabligbo": (6.585, 1.500), "Kpalimé": (6.900, 0.630), "Atakpamé": (7.533, 1.127),
    "Notsé": (6.950, 1.168), "Badou": (7.583, 0.600), "Sokodé": (8.983, 1.133), "Sotouboua": (8.567, 0.983),
    "Blitta": (8.317, 0.983), "Tchamba": (9.033, 1.417), "Kara": (9.551, 1.186), "Bassar": (9.250, 0.783),
    "Niamtougou": (9.767, 1.100), "Bafilo": (9.350, 1.267), "Kandé": (9.950, 1.050), "Mango": (10.358, 0.471),
    "Dapaong": (10.862, 0.208), "Cinkassé": (11.100, 0.017),
}


def nearest_town(lat, lng, max_km=25):
    d, name = min(((lat - a) ** 2 + (lng - b) ** 2, n) for n, (a, b) in TOWNS.items())
    return name if d ** 0.5 * 111 < max_km else ""


RULES = {
 # Markets & Stores and Sport & Leisure come first, so their name patterns win
 # over looser ones below ("Chez X Supermarché" is a supermarket, not a maquis).
 'supermarkets': {'cats':{'supermarket','grocery_store','convenience_store','hypermarket','warehouse_club_store','discount_store','international_grocery_store'},
                  'name':r'supermarch|super ?market|superette|hypermarch|\bepicerie\b|alimentation generale|mini ?market|shoprite|\bramco\b|leader price'},
 'local-markets': {'cats':{'farmers_market','flea_market','public_market','market','marketplace'}, 'name':r'^marche\b|^grand marche\b|\bmarche (de|d|du|des|central|aux)\b|\bmarket ?place\b'},
 'malls': {'cats':{'shopping_mall','shopping_center','department_store','outlet_store'}, 'name':r'centre commercial|shopping cent|\bmall\b|galerie marchande'},
 'stores': {'cats':{'electronics_store','mobile_phone_store','computer_store','shoe_store','home_goods_store','furniture_store','sporting_goods_store',
                    'sporting_goods','eyewear_store','fashion_accessories_store','jewelry_store','toy_store','appliance_store','childrens_clothing_store'}, 'name':None},
 'gyms': {'cats':{'gym','fitness_center','boxing_gym','martial_arts_club','fitness_trainer','pilates_studio','sport_or_fitness_facility'},
          'name':r'\bgym\b|fitness|musculation|crossfit|body ?build|salle de sport|\bdojo\b|karate|taekwondo|\bboxe\b|boxing'},
 'gaming': {'cats':{'arcade','video_game_store','gaming_cafe','esports_league','esports_team'},
            'name':r'\bgam(e|es|ing)\b|playstation|\bps ?[345]\b|jeux? video|salle de jeux|e-?sport|\barcade\b|\bconsole'},
 'cinemas-fun': {'cats':{'movie_theater','cinema','bowling_alley','amusement_park','water_park','go_kart_club','go_kart_track','escape_room','laser_tag','paintball','trampoline_park'},
                 'name':r'\bcinema\b|\bcine\b|bowling|karting|escape game|paintball|laser ?game|parc d.attraction|amusement|aqua ?park|water ?park|trampoline'},
 'pools-sports': {'cats':{'swimming_pool','stadium_arena','tennis_court','soccer_field','golf_course','sports_complex','basketball_court','sports_club_and_league'},
                  'name':r'piscine|swimming pool|\bstade\b|stadium|tennis|\bgolf\b|terrain de (foot|basket)|complexe sportif'},
 'street-food': {'cats':{'african_restaurant','fast_food_restaurant','bar_and_grill_restaurant','barbecue_restaurant','food_truck_stand','chicken_restaurant','sandwich_shop','food_court','buffet_restaurant','cafeteria'},
                 'name':r'\bmaquis\b|\bchez\b|braise|grill|poulet|\bfood\b|attieke|akoume|fufu|foufou'},
 'cafes-bakeries': {'cats':{'cafe','coffee_shop','bakery','dessert_shop','ice_cream_shop','pancake_house','tea_room'}, 'name':r'boulangerie|patisserie|bakery|\bcafe\b|coffee|glacier'},
 'bars-lounges': {'cats':{'bar','lounge','cocktail_bar','wine_bar','pub','hotel_bar','hookah_bar','beer_garden'}, 'name':r'\blounge\b|\bbar\b|shisha|chicha'},
 'local-tastings': {'cats':{'restaurant','seafood_restaurant','brewery','delicatessen','smoothie_juice_bar','food_and_drink','french_restaurant','european_restaurant','italian_restaurant','pizza_restaurant','asian_restaurant','chinese_restaurant','indian_restaurant','japanese_restaurant','sushi_restaurant','middle_eastern_restaurant','lebanese_restaurant','spanish_restaurant','german_restaurant','belgian_restaurant','american_restaurant','burger_restaurant'}, 'name':None},
 'beaches': {'cats':{'beach'}, 'name':r'\bbeach\b|\bplage\b'},
 'waterfalls-hikes': {'cats':{'waterfall','hiking_trail'}, 'name':r'\bcascade|\bchute|waterfall|\bmont\b|mount|randonn|hiking'},
 'lakes-eco': {'cats':{'lake','wildlife_sanctuary','national_park','campground'}, 'name':r'\blac\b|\blake\b|eco.?tour|ecotour|reserve|réserve|lagune'},
 'parks-viewpoints': {'cats':{'park','public_plaza','aquarium','playground'}, 'name':r'\bparc\b|\bpark\b|jardin|garden|belvedere|panorama'},
 'markets-crafts': {'cats':{'arts_crafts_and_hobby_store'}, 'name':r'artisanal|artisan|\bfetiche'},
 'sacred-historic': {'cats':{'monument','historic_mission'}, 'name':r'cathedrale|basilique|sanctuaire|grande mosquee|monument|fort\b|maison des esclaves|wood home|historique|palais'},
 'galleries-museums': {'cats':{'museum','art_gallery','art_museum','cultural_center'}, 'name':r'\bmusee\b|museum|galerie|gallery|centre culturel|espace culturel|institut francais|goethe'},
 'ceremonies': {'cats':set(), 'name':None},
 'workshops': {'cats':{'dance_studio','music_school'}, 'name':r'atelier|workshop|batik|poterie|sculpt|tissage'},
 'guided-tours': {'cats':{'tour_operator','sightseeing_tour_agency'}, 'name':r'\btour|tourisme|excursion|guide'},
 'cooking-classes': {'cats':set(), 'name':r'cours de cuisine|cooking class|ecole de cuisine|culinary'},
 'boat-trips': {'cats':{'boat_service','scuba_diving_center'}, 'name':r'pirogue|kayak|\bboat\b|bateau|croisiere'},
 'live-music': {'cats':{'music_venue','theatre_venue','performing_arts_venue','karaoke_venue'}, 'name':r'concert|live music|jazz|\bscene\b'},
 'pop-ups': {'cats':set(), 'name':r'pop.?up|foire|\bfair\b|salon des|marche de nuit|night market'},
 'festivals': {'cats':set(), 'name':r'festival'},
 'club-nights': {'cats':{'dance_club','nightlife_venue'}, 'name':r'night ?club|\bclub\b|discotheque|\bvip\b'},
 'textiles': {'cats':{'fabric_store','textile_manufacturer','linen_store'}, 'name':r'pagne|\bwax\b|tissu|textile|kente|batik|vlisco|woodin'},
 'fashion-tailors': {'cats':{'sewing_and_alterations','fashion_boutique','bridal_shop','womens_clothing_store','fashion_and_apparel_store','clothing_store','mens_clothing_store'}, 'name':r'couture|couturier|tailleur|tailor|styliste|fashion|mode\b'},
 'wood-pottery': {'cats':{'gift_shop'}, 'name':r'sculpt|\bbois\b|wood|poterie|pottery|ceramique|artisanat'},
 'cosmetics-spices': {'cats':{'skin_care_and_makeup','aromatherapy','health_food_store','organic_grocery_store','ethical_grocery_store'}, 'name':r'karite|shea|\bbio\b|naturel|nature|epice|spice|savon|cosmeti|moringa|beurre'},
 'work-cafes': {'cats':{'internet_cafe'}, 'name':r'cowork|co-work|hub\b|workspace|bibliocafe'},
 'spas': {'cats':{'spa','health_spa','massage_therapy'}, 'name':r'\bspa\b|massage|wellness|bien.?etre|hammam'},
 'yoga': {'cats':{'meditation_center'}, 'name':r'\byoga\b|meditation|retraite|retreat|pilates'},
 'reading': {'cats':{'library','bookstore'}, 'name':r'biblioth|library|librairie|bookstore|\blivres?\b'},
}

# Name patterns that mark a listing as something else (housing, offices, schools…).
BAD = (r"appart|residence|immobili|btp|sarl|construction|import|export|agence de voyage|visa|church|eglise|"
       r"assembl|ministere|ecole|school|universit|lycee|college|hopital|clinique|pharmac|banque|bank|assurance|"
       r"transport|logistique|consulting|\bgroupe\b|\bets\b|telecom|^home$|^plage$|^togo$|^lome$")
# Overture categories that a name match must never pull in.
NEVER = {"religious_organization", "christian_place_of_worship", "professional_service", "real_estate_service",
         "school", "education", "government_office", "hospital", "college_university", "social_or_community_service",
         "non_governmental_association", "financial_service", "building_or_construction_service", "hotel", "lodging",
         "gas_station", "party_and_event_planning", "car_rental_service", "travel_service", "pharmacy",
         "beauty_salon", "hair_salon"}
# Subcategories where a name match alone is enough.
NAME_ANY = {"supermarkets", "local-markets", "malls", "gyms", "gaming", "cinemas-fun", "pools-sports", "beaches", "waterfalls-hikes", "lakes-eco", "markets-crafts", "sacred-historic", "galleries-museums",
            "workshops", "guided-tours", "cooking-classes", "boat-trips", "festivals", "textiles", "wood-pottery",
            "cosmetics-spices", "work-cafes", "spas", "yoga", "reading", "pop-ups", "street-food"}

# --- Manual review (December 2026 release) ---------------------------------
# Listings that are miscategorised, duplicate a curated entry, or are not a
# place a visitor can go to.
EXCLUDE = {norm(n) for n in """
Chez Phil|Le Chef Poulet|Chez tata Clara|Bon Poulet Togo|Lome-Aneho|Lomé la Belle|Schillo Food-Service
ADPS|Ice after|La petite epicerie|Natuthe VIP
Hilla_condji Bénin|Hôtel Palm Beach
Mont carmel gbomame|Carrefour bleu agoé|Mount Agou|Cascade De Womé|Chute Kpime Kopegan
Lac Togo|Lac Du Togo|Centrale Hydroélectrique De Nangbeto|Nationalpark Kéran|Réserve nationale de la Kéran|Fazao Malfakassa National Park
Afrik_aquarium|Univers Aquatic|Place de L'indépendance|Place de L'indepence
Pyaland Market|Grand Marché Virtuel|Togocel Agence Grand Marche
Market Store|Le grand marché|Lova market|Mon Grand Marché|Marche aux Fetiches|Lomé Grand Marché|ASSIGAMÉ
CCoM 5 Chambre de Métiers Agoè-Vakpossito
Monument Baguida|Galerie Mousse Confort|Duchesse De Château Fort|Building a Bible Institute in Atakpamé|BAISÉ fort
Galerie Flight Eagle|KIDS DRESS gallery|Brin de Chocolat|Galerie Oceane by IOKA|Palais de Lomé|Chateau Viale
Centre Culturel Français de Lomé|AYIZA - Préfecture de Zio|Ajac Togo|Agbodrafo City|Musée International d'Art d'Afrique
Ateliers du Bois Vivant
Legend Africa Corporation|7-Etoile MEDIA|Peace House|Nyumba Espace Loisirs
Ackurracy
Northwood Crèches|Etablissement - atar International
AGS Déménagements Internationaux - Togo, Lomé|Supermarché L'épicerie du Levant
World C. Net|Repro 2000, Tokoin Ramco|Multi-Services Hub|Hollywood Cyber & Photo
OORA Cosmétique|Fresh Bright Cosmetics|Béthel salon de coiffure|TIENS Djidjole|Longrich Super Pacesetters|Salon De Coiffure CONQUISTADORS|Sainte D'tente
Getak autosur|Glidji-Kpodji|Nafiou and Co
Hotel Kanak|Société Nouvelle de Boissons|Palais Des Congre's De Kara|Place de la victoire Kara|Place des Fetes Le Cosmos|Hôtel Renaissance
Hôtel GMR|Sarakawa|FanIce Togo|Delaly Foods|Lecercle|Les confitures de Suerté|Raph Délices|StandardFoods Togo|Kingland|Lomé 2|Alt Munchen|bar resto
Apsonic|Ntour Group|RoDeo Distribution - Home Box - Vino House|CYCA SHOP|Pamkyler Int
Bd Jean Paul II|Avénou, Carrefour Kouvahey, Non Loin De La Phcie De La Cité|K|BROAD Systems TOGO|Commerce General PAR Tontine
TREDO Services|MSI -Messiah Services Internationnal|Kadou Institut|High Shoes  Shop|Magasin enfants Dévio|STAR KIDS
Maison des Jeunes de Kpalimé|AfricaMade Show 2|Alliance Biblique du Togo|Assiamé|Blue&co|Achat rapide|Gbeblewou Store Togo|Kossi
Lauria DB Concept Store|Martinus Trade|Rision Togo|Transit du Togo|ASAT|Hans Sas Togo|Hollando|Prime Select|Scandi WEST AFRICA Togo
Toudjar-235|Marché aux fleurs|Kingsize Auction|Tek-Global Services Togo|MIB Services|JMC & Partenaires|Abdoulaye|La Source
Ang.caleb Sons Holdings Company Limited|Le Cogitorium|Le Domaine Togo|HbGpt Inveliko|Carrefour des info sports|Hôtel Lamirel Sokodé
Golden Image|MESS pictures|Cinemuzz|Tata park
""".replace("\n", "|").split("|") if n.strip()}

# Most tour operators in the data sell bus and plane tickets; keep the ones that run tours.
ALLOW = {
    "guided-tours": {norm(n) for n in ["Africatrips", "Jeff Africa Travels and Tours", "Togo Clé Tourisme",
                                         "Vallée aux chauves-souris", "Saphyr Tours Africa - STA", "Togo Terre d'Aventures",
                                         "Togo Ghana Bénin Tourisme / TogoAccueil", "La Maison du Tourisme"]},
    "boat-trips": {norm("Yanica Scuba Club")},
}

# Listings whose right subcategory differs from what Overture says.
MOVE = {norm(k): v for k, v in {
    "Patisserie Seathiella": "cafes-bakeries", "FloRares Pâtisserie": "cafes-bakeries", "Kakushaku": "work-cafes",
    "Maquis Akwaba": "street-food", "Mr Shisha": "bars-lounges", "Carré Discothèque": "club-nights",
    "Écomusée Guindoua d’Aného-new": "galleries-museums", "Colombe De La Paix": "sacred-historic",
    "Vlisco": "textiles", "Woodin": "textiles", "ST-One Textile": "textiles", "EFC Mercerie": "textiles",
    "Avokpo, les pagnes de Saky'A": "textiles", "228 Lomé Wax Store": "textiles",
    "Tenacos Le Naturel": "cosmetics-spices", "Bibliocafé NUNYA": "work-cafes", "Village Artisanal": "wood-pottery",
    "Bio'Way": "cosmetics-spices", "Divine Épice": "cosmetics-spices", "Foire Festiv Deti de Tabligbo": "pop-ups",
    "Maison du Bien-être Djidjolé": "spas", "ZGames Club": "gaming", "Thegameandcafe": "gaming",
    "Club Hippique du Togo": "pools-sports", "Stade Omnisport de Lome": "pools-sports", "Agaza Omnisport Lomé": "pools-sports",
    "Stade Asfosa d'Ablogamé": "pools-sports", "𝗠𝗮𝗽𝗼𝘂𝘀𝘀𝗶": "pools-sports", "Infinite karate club": "gyms", "Sergio Sport": "stores",
    "Marché de Bé": "local-markets", "Grand Marche de Hedzranawoe": "local-markets", "Togomall": "malls", "Tokoin Ramco": "supermarkets",
    "Marché de bétail de Gbossime/ Sheep and Goat Market place in central Lome": "local-markets",
}.items()}
# Listings to include even though a generic rule would skip them.
FORCE = {norm(k): v for k, v in {
    "Cathédrale Du Sacré-Cœur De Lomé": "sacred-historic", "Ets ABCD Luxury Wax Store": "textiles",
    "Djanta Tech Hub": "work-cafes", "Nunya Lab": "work-cafes", "Grande Mosquee Taohid de Kara": "sacred-historic",
    # Game rooms filed as internet cafés, music venues or nothing at all.
    "Adidogome Game Center": "gaming", "Plutus game": "gaming", "Gameland": "gaming", "LOME JEUX vidéo": "gaming",
    # Market pins that Overture files as fuel stations (the station next to the market lends its category).
    "Marche Moderne d'Agoe Assiyeye": "local-markets", "Marche Agbalepedo": "local-markets", "Marché de Totsi": "local-markets",
    "Marche d'Agbadahonou": "local-markets", "Grand Marche de Kpalime": "local-markets", "Grand Marche de Sokode": "local-markets",
    "Dapaong market": "local-markets", "Marché du Port de Pêche": "local-markets", "Marché Gbossimé": "local-markets",
}.items()}
# Records whose pin is a town placeholder; the address says where they really are.
PATCH = {norm("Le Champ du Lac"): dict(city="Togoville", lat=6.236, lng=1.486, approx=True),
         # Both Hédzranawoé market records sit on far-off placeholders; put them on the neighbourhood (Boulevard du Haho).
         norm("Marché Hedzranawoé"): dict(lat=6.168, lng=1.246, approx=True),
         norm("Grand Marche de Hedzranawoe"): dict(lat=6.168, lng=1.246, approx=True)}
RENAME = {norm(k): v for k, v in {
    "Écomusée Guindoua d’Aného-new": "Écomusée Guindoua d'Aného", "𝗖𝗢𝗣𝗔 𝗖𝗔𝗕𝗔𝗡𝗔": "Copa Cabana", "𝐋𝐄 𝐑𝐀𝐅𝐈𝐓𝐈": "Le Rafiti",
    "𝗠𝗮𝗽𝗼𝘂𝘀𝘀𝗶": "Mapoussi", "Keah_fit&gym": "Keah Fit & Gym", "Pyramides Gym Center -pygycenter": "Pyramides Gym Center",
    "Sirdan Investment, Lome Togo.    ±22898637080": "Sirdan Investment", "Tchi Tchi Africa / Lomé": "Tchi Tchi Africa",
    "Stade De Kégué ( Lomé- Togo)": "Stade de Kégué", "Jadys Fitness Studio  Lome": "Jadys Fitness Studio", "Finesse gym": "Finesse Gym",
    "Grand Marche de Hedzranawoe": "Marché Hedzranawoé", "Marché de bétail de Gbossime/ Sheep and Goat Market place in central Lome": "Marché de bétail de Gbossimé",
    "Marche Moderne d'Agoe Assiyeye": "Marché d'Agoè-Assiyéyé", "Marche Agbalepedo": "Marché d'Agbalépédo", "Marché de Totsi": "Marché de Totsi",
    "Marche d'Agbadahonou": "Marché d'Agbadahonou", "Marche d'Attikpodji": "Marché d'Attikpodji", "Grand Marche de Kpalime": "Grand marché de Kpalimé",
    "Grand Marche de Sokode": "Grand marché de Sokodé", "Dapaong market": "Marché de Dapaong", "Marché du Port de Pêche": "Marché du port de pêche",
    "LOME JEUX vidéo": "Lomé Jeux Vidéo", "Thegameandcafe": "The Game & Café",
}.items()}


def L(en, fr):
    return {"en": en, "fr": fr}


# Festivals, ceremonies and landmarks that are not businesses. Dates are the
# usual season; communities set the exact days each year.
EDITORIAL = [
    dict(id="evala", name="Evala", sub="ceremonies", city="Kara", lat=9.551, lng=1.186, approx=True,
         when=L("July", "Juillet"),
         about=L("The Kabyè coming-of-age season: young men wrestle in village arenas around Kara for about a week, with drums, songs and crowds from across the north.",
                 "La saison d'initiation kabyè : les jeunes hommes luttent dans les arènes des villages autour de Kara pendant une semaine environ, au son des tambours, devant la foule venue de tout le Nord.")),
    dict(id="epe-ekpe", name="Epe Ekpe", sub="ceremonies", city="Glidji", lat=6.258, lng=1.597, approx=True,
         when=L("September", "Septembre"),
         about=L("The Guin new year. In Glidji's sacred forest, priests reveal the colour of the Kpessosso stone, which is read as the omen for the year ahead.",
                 "Le nouvel an guin. Dans la forêt sacrée de Glidji, les prêtres révèlent la couleur de la pierre Kpessosso, lue comme le présage de l'année à venir.")),
    dict(id="dzawuwu-za", name="Dzawuwu-Za", sub="ceremonies", city="Agou", lat=6.840, lng=0.740, approx=True,
         when=L("August", "Août"),
         about=L("Agou's harvest thanksgiving: offerings of new yams, then dancing and parades in the villages around Mount Agou.",
                 "L'action de grâce des récoltes d'Agou : offrandes des nouvelles ignames, puis danses et défilés dans les villages au pied du mont Agou.")),
    dict(id="ayiza", name="Ayiza", sub="ceremonies", city="Tsévié", lat=6.426, lng=1.213, approx=True,
         when=L("After the bean harvest", "Après la récolte des haricots"),
         about=L("The Zio prefecture's bean-harvest festival: thanksgiving rites, chiefs in full regalia and dancing in Tsévié.",
                 "La fête des haricots de la préfecture du Zio : rites d'action de grâce, chefs en grande tenue et danses à Tsévié.")),
    dict(id="agbogbo-za", name="Agbogbo-Za", sub="festivals", city="Notsé", lat=6.950, lng=1.168, approx=True,
         when=L("September", "Septembre"),
         about=L("The Ewe remember their escape from King Agokoli's walled city of Notsé. Chiefs from Togo, Ghana and Benin gather for processions and drumming.",
                 "Les Ewé commémorent leur fuite de Notsé, la cité fortifiée du roi Agokoli. Des chefs du Togo, du Ghana et du Bénin s'y retrouvent pour des processions et des tambours.")),
    dict(id="gadao-adossa", name="Gadao-Adossa", sub="festivals", city="Sokodé", lat=8.983, lng=1.133, approx=True,
         when=L("After Mawlid (moves with the Islamic calendar)", "Après le Maouloud (suit le calendrier musulman)"),
         about=L("The Tem knife festival: dancers in trance strike their bodies with blades that are said not to cut, while the crowd sings around them.",
                 "La fête des couteaux tem : des danseurs en transe se frappent avec des lames réputées ne pas couper, au milieu des chants de la foule.")),
    dict(id="divinites-noires", name="Festival des Divinités Noires", sub="festivals", city="Aného", lat=6.228, lng=1.592, approx=True,
         when=L("Usually December; check the year's dates", "En général en décembre ; vérifiez les dates de l'année"),
         about=L("A festival of vodun culture in Aného: ceremonies, dance, music and craft stalls around the town's shrines.",
                 "Un festival de la culture vodoun à Aného : cérémonies, danses, musique et stands d'artisans autour des couvents de la ville.")),
    dict(id="vogan-market", name="Marché de Vogan", sub="local-markets", city="Vogan", lat=6.334, lng=1.531, approx=True,
         when=L("Fridays", "Le vendredi"),
         about=L("One of the biggest market days in the south: every Friday, farmers, traders and herbalists fill Vogan from early morning.",
                 "L'un des plus grands jours de marché du Sud : chaque vendredi, paysans, commerçants et herboristes remplissent Vogan dès le matin.")),
    dict(id="foire-lome", name="Foire Internationale de Lomé", sub="pop-ups", city="Lomé", lat=6.1935, lng=1.2264,
         address="CETEF Togo 2000, Lomé", website="https://www.cetef.tg/",
         when=L("Late November to December", "De fin novembre à décembre"),
         about=L("Two weeks of stalls, food and concerts on the CETEF Togo 2000 grounds, with traders from across West Africa.",
                 "Deux semaines de stands, de cuisine et de concerts au CETEF Togo 2000, avec des exposants de toute l'Afrique de l'Ouest.")),
    dict(id="lac-togo-pirogue", name="Pirogue Agbodrafo – Togoville", sub="boat-trips", city="Agbodrafo", lat=6.224, lng=1.505, approx=True,
         about=L("Fishermen's pirogues carry visitors across Lake Togo from Agbodrafo to Togoville. Agree the price on the shore before you set off.",
                 "Les pirogues des pêcheurs traversent le lac Togo d'Agbodrafo à Togoville. Fixez le prix sur la rive avant de partir.")),
    dict(id="maison-des-esclaves", name="Maison des Esclaves (Wood Home)", sub="sacred-historic", city="Agbodrafo", lat=6.2126, lng=1.5182, approx=True,
         about=L("A 19th-century trader's house where enslaved people were hidden in the cellar after the trade was banned. Guides show the cellar and tell its history.",
                 "Une maison de négociant du XIXe siècle où des esclaves étaient cachés dans la cave après l'interdiction de la traite. Des guides font visiter la cave et racontent son histoire.")),
]



def town_market(town):
    return L(f"The main market of {town}: farm produce from the surrounding villages, grains, yams, cloth and household goods. "
             "It is busiest on the weekly market day, so ask locally which day that is.",
             f"Le marché principal de {town} : produits des villages alentour, céréales, ignames, pagnes et articles ménagers. "
             "Il est le plus animé le jour du grand marché hebdomadaire : demandez sur place quel jour c'est.")


def quarter_market(area):
    return L(f"A neighbourhood market in {area}, Lomé, where locals do their daily shopping: fresh produce, fish, grains, spices "
             "and household basics. Prices are agreed by bargaining.",
             f"Un marché de quartier à {area}, Lomé, où les habitants font leurs courses du quotidien : produits frais, poisson, "
             "céréales, épices et produits de base. Les prix se discutent.")


# Town markets the open data has no pin for. The pin is the town centre.
EDITORIAL += [
    dict(id="marche-kara", name="Grand marché de Kara", sub="local-markets", city="Kara", lat=9.548, lng=1.190, approx=True, about=town_market("Kara")),
    dict(id="marche-atakpame", name="Grand marché d'Atakpamé", sub="local-markets", city="Atakpamé", lat=7.530, lng=1.124, approx=True,
         about=town_market("Atakpamé")),
    dict(id="marche-aneho", name="Marché d'Aného", sub="local-markets", city="Aného", lat=6.231, lng=1.596, approx=True, about=town_market("Aného")),
    dict(id="marche-tsevie", name="Marché de Tsévié", sub="local-markets", city="Tsévié", lat=6.423, lng=1.216, approx=True, about=town_market("Tsévié")),
]

# Descriptions for market pins that come from the open data.
ABOUT = {norm(k): v for k, v in {
    "Marché Hedzranawoé": L(
        "One of Lomé's biggest markets, on the north side of the city: fresh produce, smoked fish, grains, cloth and household goods, "
        "with street food between the rows. Mornings are the coolest and liveliest time to go.",
        "L'un des plus grands marchés de Lomé, au nord de la ville : produits frais, poisson fumé, céréales, pagnes et articles ménagers, "
        "avec de quoi manger entre les allées. Le matin est le moment le plus frais et le plus animé."),
    "Marché de Bé": L(
        "The market of Bè, Lomé's oldest quarter: vegetables, spices, smoked fish and everyday goods, in a neighbourhood known for its vodun heritage.",
        "Le marché de Bè, le plus vieux quartier de Lomé : légumes, épices, poisson fumé et produits du quotidien, dans un quartier connu pour son héritage vodoun."),
    "Marché d'Agoè-Assiyéyé": L(
        "The big market of Agoè, in Lomé's northern suburbs: produce from the countryside, grains, cloth and household goods for the whole north of the city.",
        "Le grand marché d'Agoè, dans la banlieue nord de Lomé : produits de la campagne, céréales, pagnes et articles ménagers pour tout le nord de la ville."),
    "Marché de Totsi": quarter_market("Totsi"),
    "Marché d'Agbalépédo": quarter_market("Agbalépédo"),
    "Marché d'Agbadahonou": quarter_market("Agbadahonou"),
    "Marché d'Attikpodji": quarter_market("Attikpodji"),
    "Marché Gbossimé": quarter_market("Gbossimé"),
    "Marché de Sotouboua": town_market("Sotouboua"),
    "Grand marché de Kpalimé": L(
        "Kpalimé's central market, supplied by the farms of the Plateaux hills: fruit, vegetables, palm oil, cloth and crafts from the town's workshops.",
        "Le marché central de Kpalimé, approvisionné par les fermes des collines des Plateaux : fruits, légumes, huile de palme, pagnes et objets des ateliers de la ville."),
    "Grand marché de Sokodé": L(
        "The central market of Sokodé, the main town of the Centrale region: grains, yams, shea butter, cloth and everyday goods.",
        "Le marché central de Sokodé, principale ville de la région Centrale : céréales, ignames, beurre de karité, pagnes et produits du quotidien."),
    "Marché de Dapaong": L(
        "The main market of Dapaong in the far north, close to the Burkina Faso border: grains, onions, shea butter, livestock and cloth.",
        "Le marché principal de Dapaong, dans l'extrême nord, près de la frontière du Burkina Faso : céréales, oignons, beurre de karité, bétail et pagnes."),
    "Marché du port de pêche": L(
        "At Lomé's fishing port the catch is sold straight off the pirogues: fresh and smoked fish, prawns and crabs. Go early in the morning.",
        "Au port de pêche de Lomé, la pêche se vend à la descente des pirogues : poisson frais et fumé, crevettes et crabes. Venez tôt le matin."),
    "Marché de bétail de Gbossimé": L(
        "Lomé's livestock market: sheep and goats change hands here all year, with the biggest crowds in the days before Tabaski.",
        "Le marché à bétail de Lomé : moutons et chèvres s'y vendent toute l'année, avec la plus grande affluence dans les jours qui précèdent la Tabaski."),
    "Marché Des Sacs": L(
        "A row of bag sellers in the Grand Marché area: travel bags, handbags and sacks, at prices you bargain for.",
        "Une rangée de vendeurs de sacs près du Grand Marché : sacs de voyage, sacs à main et sacs de jute, à des prix qui se négocient."),
}.items()}

SAMPLE_NOTE = L("Sample listing: it shows how this kind of spot appears. Partners can claim this slot.",
                "Exemple de fiche : elle montre comment ce type d'adresse s'affiche. Les partenaires peuvent réserver cet emplacement.")
SAMPLES = [
    dict(id="sample-cooking-lome", name="Cuisine du marché à la table", sub="cooking-classes", city="Lomé", lat=6.1335, lng=1.2215),
    dict(id="sample-cooking-kpalime", name="Atelier fufu & sauce graine", sub="cooking-classes", city="Kpalimé", lat=6.9005, lng=0.6310),
    dict(id="sample-yoga-beach", name="Yoga au lever du soleil", sub="yoga", city="Lomé", lat=6.1215, lng=1.2400),
    dict(id="sample-retreat-kloto", name="Retraite dans les collines", sub="yoga", city="Kpalimé", lat=6.9440, lng=0.5920),
    dict(id="sample-pottery", name="Atelier de poterie", sub="wood-pottery", city="Kpalimé", lat=6.8990, lng=0.6290),
]


def subcategory(row, name):
    n, cat = norm(name), (row["taxonomy"] or {}).get("primary") or row["basic_category"]
    if n in FORCE:
        return FORCE[n]
    if row["confidence"] < MIN_CONFIDENCE or n in EXCLUDE or re.search(BAD, n):
        return None
    if n in MOVE:
        return MOVE[n]
    sub = next((s for s, r in RULES.items() if cat in r["cats"]), None)
    if not sub and cat not in NEVER:
        sub = next((s for s, r in RULES.items() if s in NAME_ANY and r["name"] and re.search(r["name"], n)), None)
    if sub in ALLOW and n not in ALLOW[sub]:
        return None
    return sub


def main(pkl, release):
    rows = pickle.load(open(pkl, "rb"))
    # Many records sit on the same placeholder point (a neighbourhood centroid).
    # Those get flagged as approximate.
    pin = lambda r: (round(r["bbox"]["ymin"], 4), round(r["bbox"]["xmin"], 4))
    shared = {}
    for r in rows:
        shared[pin(r)] = shared.get(pin(r), 0) + 1
    spots = []
    for r in rows:
        name = ((r["names"] or {}).get("primary") or "").strip()
        if not name or r["operating_status"] in ("permanently_closed", "temporarily_closed"):
            continue
        sub = subcategory(r, name)
        if not sub:
            continue
        b = r["bbox"]
        lat, lng = round((b["ymin"] + b["ymax"]) / 2, 5), round((b["xmin"] + b["xmax"]) / 2, 5)
        region = region_of(lat, lng)
        if not region:
            continue
        addr = (r["addresses"] or [{}])[0]
        # Overture's locality is often a prefecture or a wrong town, so go by the coordinates.
        city = nearest_town(lat, lng) or nearest_town(lat, lng, max_km=60)
        spot = dict(id="ov-" + r["id"].replace("-", "")[:10], name=RENAME.get(norm(name), name), sub=sub, city=city,
                    region=region, lat=lat, lng=lng, conf=r["confidence"])
        if shared[pin(r)] >= 5:
            spot["approx"] = True
        spot.update(PATCH.get(norm(name), {}))
        if norm(spot["name"]) in ABOUT:
            spot["about"] = ABOUT[norm(spot["name"])]
        # Page addresses often start with a form label ("[Quartier] ", "Quartier :").
        address = re.sub(r"\s+", " ", re.sub(r"^\[?quartier\]?\s*:?\s*", "", (addr.get("freeform") or "").strip(), flags=re.I)).strip()
        if address:
            spot["address"] = address
        if r["phones"]:
            spot["phone"] = r["phones"][0]
        sites = [w for w in r["websites"] or [] if not re.search(r"wikipedia\.org|google\.com|wa\.me/", w)]
        if sites:
            spot["website"] = sites[0]
        if r["socials"]:
            spot["social"] = r["socials"][0]
        spots.append(spot)

    # Merge duplicates: same name within ~10 km (Meta pages of one shop often sit at different pins). Keep the most confident record
    # and borrow contact fields it lacks.
    key = lambda s: re.sub(r"[^a-z0-9]", "", norm(s["name"]))
    spots.sort(key=lambda s: -s["conf"])
    kept = []
    for s in spots:
        twin = next((k for k in kept if key(k) == key(s) and abs(k["lat"] - s["lat"]) < 0.09 and abs(k["lng"] - s["lng"]) < 0.09), None)
        if twin:
            for f in ("address", "phone", "website", "social"):
                if f in s and f not in twin:
                    twin[f] = s[f]
        else:
            kept.append(s)
    for s in kept:
        s["source"] = "overture"
        del s["conf"]
    # Fan approximate pins out on a small spiral (≈70–600 m) so each stays tappable.
    groups = {}
    for s in sorted(kept, key=lambda s: s["id"]):
        if s.get("approx"):
            i = groups.setdefault((s["lat"], s["lng"]), [0])
            if i[0]:
                r, a = 0.0006 * math.sqrt(i[0]), i[0] * 2.39996
                s["lat"], s["lng"] = round(s["lat"] + r * math.sin(a), 5), round(s["lng"] + r * math.cos(a), 5)
            i[0] += 1

    extra = [dict(e, source="editorial") for e in EDITORIAL] + [dict(s, source="sample", sample=True, about=SAMPLE_NOTE) for s in SAMPLES]
    for e in extra:
        e["region"] = region_of(e["lat"], e["lng"])
    out = kept + extra
    ids = [s["id"] for s in out]
    assert len(ids) == len(set(ids)), "duplicate ids"
    out.sort(key=lambda s: (s["sub"], s["source"] != "editorial", norm(s["name"])))
    dataset = {
        "_meta": {
            "source": f"Overture Maps Foundation, places theme, release {release}",
            "license": "CDLA-Permissive-2.0",
            "attribution": "© Overture Maps Foundation. Place data from Meta and Microsoft via Overture.",
            "built": "scripts/spots/build_spots.py",
        },
        "spots": out,
    }
    path = ROOT / "src/data/spots.json"
    path.write_text(json.dumps(dataset, ensure_ascii=False, separators=(",", ":")) + "\n")
    counts = {}
    for s in out:
        counts[s["sub"]] = counts.get(s["sub"], 0) + 1
    print(len(out), "spots ->", path.relative_to(ROOT))
    print(counts)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
