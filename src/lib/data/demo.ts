import type { Brand, Category, CategorySlug } from "@/types";

/*
  Demonstration content that is not a vehicle: page photography,
  categories and the marques shown on the homepage.
  Vehicles themselves live in ./vehicles.ts.
  Photographs are free-licence images from Unsplash.
*/

export function unsplash(id: string, width = 2400) {
  return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=80`;
}

export const images = {
  hero: unsplash("1760199129864-df2332e3f3e7"),
  showroom: unsplash("1740775525864-d8cc2ec1983e"),
  viewing: unsplash("1618418721668-0d1f72aa4bab"),
  inventory: unsplash("1694026006855-6f4f0cdee8c0"),
};

// The four with onHomepage: true are the tiles in "Explore by category".
// The others appear in the inventory filters only.
export const categories: Category[] = [
  {
    slug: "supercars",
    name: "Supercars",
    label: "Supercar",
    description: "Mid-engined theatre and track-bred pace.",
    image: unsplash("1652992252915-f9b6592a61a3", 1400),
    imageAlt: "Red supercar under studio lights in a dark room",
    onHomepage: true,
  },
  {
    slug: "hypercars",
    name: "Hypercars",
    label: "Hypercar",
    description: "The rarest and fastest cars ever built for the road.",
    image: unsplash("1635975229704-0a420e777a56", 1400),
    imageAlt: "Red and black Bugatti Chiron driving on a highway",
    onHomepage: false,
  },
  {
    slug: "sports-cars",
    name: "Sports Cars",
    label: "Sports Car",
    description: "Precision, balance and everyday usability.",
    image: unsplash("1732624696173-d3301dd410bf", 1400),
    imageAlt: "Rear view of a Porsche 911 GT3 RS at dusk",
    onHomepage: false,
  },
  {
    slug: "grand-tourers",
    name: "Grand Tourers",
    label: "Grand Tourer",
    description: "Long-distance pace with room for luggage.",
    image: unsplash("1678026549202-07fc8f873143", 1400),
    imageAlt: "Black Bentley Continental GT parked on a city street",
    onHomepage: false,
  },
  {
    slug: "luxury-suvs",
    name: "Luxury SUVs",
    label: "Luxury SUV",
    description: "Command, comfort and quiet capability.",
    image: unsplash("1747324660326-0864079a32e8", 1400),
    imageAlt: "Black luxury SUV parked near mountains and fields",
    onHomepage: true,
  },
  {
    slug: "electric-performance",
    name: "Electric Performance",
    label: "Electric",
    description: "Instant response, silent at any speed.",
    image: unsplash("1777197503545-46245551cbb3", 1400),
    imageAlt: "Dark grey Porsche Taycan parked outdoors near trees",
    onHomepage: true,
  },
  {
    slug: "luxury-sedans",
    name: "Luxury Sedans",
    label: "Luxury Sedan",
    description: "First-class travel for four.",
    image: unsplash("1680451553374-09d8d6a1ca58", 1400),
    imageAlt: "Black luxury sedan in a dark room",
    onHomepage: true,
  },
];

export function getCategory(slug: CategorySlug) {
  return categories.find((category) => category.slug === slug)!;
}

export const featuredBrands: Brand[] = [
  {
    slug: "porsche",
    name: "Porsche",
    origin: "Stuttgart, Germany",
    founded: 1931,
  },
  {
    slug: "ferrari",
    name: "Ferrari",
    origin: "Maranello, Italy",
    founded: 1947,
  },
  {
    slug: "lamborghini",
    name: "Lamborghini",
    origin: "Sant'Agata Bolognese, Italy",
    founded: 1963,
  },
  {
    slug: "mercedes-benz",
    name: "Mercedes-Benz",
    origin: "Stuttgart, Germany",
    founded: 1926,
  },
  {
    slug: "range-rover",
    name: "Range Rover",
    origin: "Solihull, England",
    founded: 1970,
  },
];
