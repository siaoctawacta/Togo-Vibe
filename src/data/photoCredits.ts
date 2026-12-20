// Generated from assets/photos/CREDITS.md. Shown in the photo viewer (the licences require attribution).
export interface PhotoCredit {
  author: string;
  licence: string;
  source: string;
}

export const photoCredits: Record<string, PhotoCredit> = {
  'kpime-falls': { author: 'Visitezkpalimetg', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:CASCADE_DE_KPIME_5.jpg' },
  'kpime-falls-2': { author: 'Visitezkpalimetg', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:CASCADE_DE_KPIME_-_AKA.jpg' },
  koutammakou: { author: 'Wisdom Mensah de Linitiateur', licence: 'CC BY 4.0', source: 'https://commons.wikimedia.org/wiki/File:Le_Takienta_en_pays_Tamberma.jpg' },
  'koutammakou-2': { author: 'Africasounvi', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Takienta_Nadoba_Togo.jpg' },
  'lac-togo': { author: 'David Bacon', licence: 'CC BY 2.0', source: 'https://commons.wikimedia.org/wiki/File:Togoville_sunset1.jpg' },
  'lac-togo-2': { author: 'Александра Пугачевская (Alexandra Pugachevsky)', licence: 'CC BY-SA 3.0', source: 'https://commons.wikimedia.org/wiki/File:Togoville_harbour.jpg' },
  'lome-beach': { author: 'Philip Nalangan', licence: 'CC BY 4.0', source: 'https://commons.wikimedia.org/wiki/File:Lome_Beach_Togo_1.jpg' },
  'lome-beach-2': { author: 'Akouete', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Plage_de_Lom%C3%A9_(La_paix).jpg' },
  akodessewa: { author: 'Francisco Anzola', licence: 'CC BY 2.0', source: 'https://commons.wikimedia.org/wiki/File:Akodessewa_Fetish_Market.jpg' },
  'palais-de-lome': { author: 'Nero2022', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Palais_de_Lom%C3%A9_-_elewacja_po%C5%82udniowa.jpg' },
  'independence-monument': { author: 'Reinhard Lindner', licence: 'CC0', source: 'https://commons.wikimedia.org/wiki/File:Monument_of_independence_Lom%C3%A9.jpg' },
  'fazao-malfakassa': { author: 'Dark Cam04', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Vue_de_haut_sur_la_lisi%C3%A8re_du_Malfakassa_et_fazao_au_Togo_02.jpg' },
  'ponton-du-lac': { author: 'Noahalorwu', licence: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Grilled_Tilapia_-_Winneba.jpg' },
};

/** Credit for a dataset image ref ("local:<name>"); remote images carry none. */
export const creditFor = (ref?: string) => (ref?.startsWith('local:') ? photoCredits[ref.slice(6)] : undefined);
