// Kuratierte Bildauswahl für persönliche Ziele.
// Fotos von Unsplash (frei nutzbar), bezogen über picsum.photos; die Dateien liegen in public/vision.
// Erzeugt aus der Auswahl in der Projektgeschichte – neue Bilder hier und in public/vision ergänzen.

export type GalleryImage = { id: string; label: string; categories: string[]; author: string };

export const GALLERY: GalleryImage[] = [
  { id: "206", label: "Haus im Abendlicht", categories: ["eigenheim", "familie"], author: "Philipp Reiner" },
  { id: "946", label: "Zuhause mit grüner Tür", categories: ["eigenheim"], author: "Padurariu Alexandru" },
  { id: "428", label: "Haus mit Charakter", categories: ["eigenheim"], author: "Thong Vo" },
  { id: "437", label: "Stadthaus an der Ecke", categories: ["eigenheim", "unternehmen"], author: "Bonnie Meisels" },
  { id: "719", label: "Zuhause unter Sternen", categories: ["eigenheim"], author: "Stefan Ringler" },
  { id: "625", label: "Helles Esszimmer", categories: ["eigenheim", "familie"], author: "Breather" },
  { id: "947", label: "Haus am Meer", categories: ["eigenheim", "reisen"], author: "Anthony DELANOIX" },
  { id: "1040", label: "Schloss im Grünen", categories: ["eigenheim", "sonstiges"], author: "Rachel Davis" },
  { id: "838", label: "Zeit für mein Kind", categories: ["familie"], author: "London Scout" },
  { id: "822", label: "Momente zu zweit", categories: ["familie"], author: "London Scout" },
  { id: "129", label: "Gemeinsam am Meer", categories: ["familie", "freiheit"], author: "Charlie Foster" },
  { id: "1001", label: "Spaziergang am Strand", categories: ["familie"], author: "Danielle MacInnes" },
  { id: "820", label: "Nachmittag im Park", categories: ["familie"], author: "Aaron Burden" },
  { id: "1071", label: "Klassiker in Türkis", categories: ["auto"], author: "Tim Stief" },
  { id: "1072", label: "Oldtimer auf der Wiese", categories: ["auto"], author: "jamie mink" },
  { id: "133", label: "Zwei Klassiker", categories: ["auto"], author: "Dietmar Becker" },
  { id: "1070", label: "Am Steuer", categories: ["auto"], author: "Sean Stratton" },
  { id: "519", label: "Freie Straße", categories: ["auto", "freiheit", "reisen"], author: "Alexandr Schwarz" },
  { id: "218", label: "Bucht in Thailand", categories: ["reisen"], author: "Monika Majkowska" },
  { id: "323", label: "Küste im Mittelmeer", categories: ["reisen"], author: "Paweł Wojciechowski" },
  { id: "397", label: "Dorf über dem Meer", categories: ["reisen"], author: "Jonas Lavoie-Levesque" },
  { id: "401", label: "Heißluftballon", categories: ["reisen", "freiheit"], author: "Austin Ban" },
  { id: "1015", label: "Fjord in Norwegen", categories: ["reisen"], author: "Alexey Topolyanskiy" },
  { id: "871", label: "Versteckte Bucht", categories: ["reisen"], author: "Stefan Kunze" },
  { id: "645", label: "Palmen", categories: ["reisen"], author: "Thomas Lefebvre" },
  { id: "1011", label: "Mit dem Kanu über den See", categories: ["reisen", "unabhaengigkeit"], author: "Roberto Nickson" },
  { id: "392", label: "Golden Gate", categories: ["reisen"], author: "Chris Brignola" },
  { id: "849", label: "Küstenlinie", categories: ["reisen", "freiheit"], author: "Rob Bye" },
  { id: "1035", label: "Angekommen", categories: ["freiheit", "unabhaengigkeit"], author: "Jared Erondu" },
  { id: "770", label: "Sprung in den Abend", categories: ["freiheit"], author: "Joshua Earle" },
  { id: "685", label: "Über den Wolken", categories: ["freiheit", "unabhaengigkeit"], author: "Joshua Earle" },
  { id: "665", label: "Weitblick", categories: ["freiheit", "unabhaengigkeit"], author: "Joshua Earle" },
  { id: "875", label: "Auf dem offenen Meer", categories: ["freiheit", "reisen"], author: "Raining Huang" },
  { id: "177", label: "Eigener Weg", categories: ["freiheit", "unabhaengigkeit", "entwicklung"], author: "Danka & Peter" },
  { id: "473", label: "Ruhe am See", categories: ["unabhaengigkeit"], author: "Todd Quackenbush" },
  { id: "883", label: "Klarer Blick", categories: ["unabhaengigkeit", "entwicklung"], author: "Joshua Earle" },
  { id: "1005", label: "Zeit für mich", categories: ["unabhaengigkeit"], author: "Matthew Wiebe" },
  { id: "669", label: "Neuland", categories: ["unabhaengigkeit", "entwicklung"], author: "Luke Pamer" },
  { id: "839", label: "Leichtigkeit", categories: ["unabhaengigkeit", "freiheit"], author: "Abigail  Keenan" },
  { id: "1067", label: "Stadt im Abendlicht", categories: ["unternehmen"], author: "Kevin Young" },
  { id: "411", label: "Skyline", categories: ["unternehmen"], author: "Philipp Henzler" },
  { id: "864", label: "Stadt von oben", categories: ["unternehmen"], author: "Lili Popper" },
  { id: "180", label: "Ideen festhalten", categories: ["unternehmen", "entwicklung"], author: "Galymzhan Abdugalimov" },
  { id: "445", label: "Mein Arbeitsplatz", categories: ["unternehmen"], author: "Aleksi Tappura" },
  { id: "513", label: "Arbeiten, wo ich will", categories: ["unternehmen", "unabhaengigkeit"], author: "Jeff Sheldon" },
  { id: "856", label: "Auftritt", categories: ["unternehmen"], author: "Olu Eletu" },
  { id: "441", label: "Menschen im Abendlicht", categories: ["team"], author: "David Marcu" },
  { id: "395", label: "Zusammen feiern", categories: ["team"], author: "Dogancan Ozturan" },
  { id: "452", label: "Gemeinsam begeistert", categories: ["team"], author: "Desi Mendoza" },
  { id: "590", label: "Viele, ein Weg", categories: ["team"], author: "Edan Cohen" },
  { id: "24", label: "Wissen", categories: ["entwicklung"], author: "Alejandro Escamilla" },
  { id: "832", label: "Lernen", categories: ["entwicklung"], author: "hieu le" },
  { id: "1073", label: "Seite für Seite", categories: ["entwicklung"], author: "Patrick Tomasso" },
  { id: "255", label: "Der Weg vor mir", categories: ["entwicklung", "freiheit"], author: "Jon Ottosson" },
  { id: "906", label: "Gipfel", categories: ["entwicklung", "unternehmen", "freiheit"], author: "Andras Toth" },
  { id: "1082", label: "Können", categories: ["entwicklung"], author: "Lukas Budimaier" },
  { id: "903", label: "Unter den Sternen", categories: ["sonstiges", "freiheit"], author: "Greg Rakozy" },
  { id: "695", label: "Neuer Morgen", categories: ["sonstiges", "freiheit", "familie"], author: "Jordan McQueen" },
  { id: "646", label: "Sommer", categories: ["sonstiges", "unabhaengigkeit"], author: "Morgan Sessions" },
];

export const galleryById = (id: string) => GALLERY.find((g) => g.id === id);
export const gallerySrc = (id: string) => `/vision/${id}.jpg`;
export const galleryThumb = (id: string) => `/vision/t/${id}.jpg`;
export const galleryCredit = (image: GalleryImage) => (image.author ? `Foto: ${image.author} / Unsplash` : "Foto: Unsplash");

/** Passende Bilder zuerst, danach der Rest. */
export function galleryFor(category: string): GalleryImage[] {
  const match = GALLERY.filter((g) => g.categories.includes(category));
  return [...match, ...GALLERY.filter((g) => !g.categories.includes(category))];
}
