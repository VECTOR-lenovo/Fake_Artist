import type { WordCategory } from '../types/game';

export const WORD_CATEGORIES: WordCategory[] = [
  'Random',
  'Animals',
  'Food',
  'Objects',
  'Places',
  'Movies',
  'Sports',
];

export const SPECIFIC_CATEGORIES: Exclude<WordCategory, 'Random'>[] = [
  'Animals',
  'Food',
  'Objects',
  'Places',
  'Movies',
  'Sports',
];

export const WORD_BANK: Record<Exclude<WordCategory, 'Random'>, string[]> = {
  Animals: [
    'Octopus', 'Flamingo', 'Chameleon', 'Penguin', 'Giraffe', 'Kangaroo', 'Hedgehog', 'Peacock',
    'Platypus', 'Jellyfish', 'Narwhal', 'Sloth', 'Koala', 'Raccoon', 'Seahorse', 'Toucan',
    'Armadillo', 'Lobster', 'Porcupine', 'Walrus', 'Scorpion', 'Pelican', 'Cheetah', 'Dolphin',
    'Panda', 'Owl', 'Crocodile', 'Bat', 'Squirrel', 'Camel', 'Meerkat', 'Stingray',
    'Dragonfly', 'Llama', 'Beaver', 'Tortoise', 'Swan', 'Hammerhead Shark', 'Polar Bear', 'Bumblebee',
  ],
  Food: [
    'Croissant', 'Sushi', 'Pineapple', 'Taco', 'Pancakes', 'Ramen', 'Watermelon', 'Pretzel',
    'Avocado', 'Cupcake', 'Popcorn', 'Pizza', 'Waffle', 'Ice Cream Cone', 'Burrito', 'Donut',
    'Spaghetti', 'Hamburger', 'Banana Split', 'Dumplings', 'Cheese Wheel', 'Hot Dog', 'Cinnamon Roll', 'Lobster Roll',
    'Strawberry', 'Coconut', 'French Fries', 'Fried Egg', 'Cotton Candy', 'Gingerbread Man', 'Nachos', 'Popsicle',
    'Apple Pie', 'Boba Tea', 'Corn on the Cob', 'Cherry', 'Broccoli', 'Macaron', 'Kebabs', "S'mores",
  ],
  Objects: [
    'Telescope', 'Hourglass', 'Compass', 'Umbrella', 'Lightbulb', 'Headphones', 'Gramophone', 'Skateboard',
    'Lantern', 'Microscope', 'Typewriter', 'Parachute', 'Anchor', 'Crown', 'Pocket Watch', 'Boomerang',
    'Scissors', 'Magnifying Glass', 'Guitar', 'Camera', 'Backpack', 'Keyhole', 'Chandelier', 'Windmill',
    'Sunglasses', 'Treasure Chest', 'Ferris Wheel', 'Snow Globe', 'Hot Air Balloon', 'Chess Knight', 'Candlestick', 'Bicycle',
    'Submarine', 'Paint Palette', 'Trophy', 'Stopwatch', 'Lock and Key', 'Megaphone', 'Paper Airplane', 'Sailboat',
  ],
  Places: [
    'Lighthouse', 'Pyramid', 'Eiffel Tower', 'Volcano', 'Igloo', 'Treehouse', 'Castle', 'Waterfall',
    'Desert Oasis', 'Space Station', 'Colosseum', 'Windmill Farm', 'Carnival', 'Haunted House', 'Island', 'Skyscraper',
    'Aquarium', 'Suspension Bridge', 'Campfire Site', 'Observatory', 'Train Station', 'Library', 'Pirate Ship', 'Coral Reef',
    'Ski Resort', 'Greenhouse', 'Bowling Alley', 'Movie Theater', 'Roller Coaster', 'Pagoda', 'Stonehenge', 'Subway',
    'Cave', 'Harbor', 'Clock Tower', 'Stadium', 'Secret Lab', 'Bakery', 'Rooftop Garden', 'Museum',
  ],
  Movies: [
    'Jurassic Park', 'Titanic', 'The Lion King', 'Jaws', 'Ghostbusters', 'Aladdin', 'The Matrix', 'Toy Story',
    'Finding Nemo', 'Up', 'Harry Potter', 'Star Wars', 'Spider-Man', 'Frozen', 'Back to the Future', 'Indiana Jones',
    'WALL-E', 'King Kong', 'Pirates of the Caribbean', 'Shrek', 'Ratatouille', 'E.T.', 'Batman', 'Moana',
    'Inception', 'Godzilla', 'The Wizard of Oz', 'Kung Fu Panda', 'Alien', 'Monsters Inc', 'Coco', 'Avatar',
    'Rocky', 'The Little Mermaid', 'Cars', 'Interstellar', 'Home Alone', 'Pinocchio', 'Zootopia', 'Gladiator',
  ],
  Sports: [
    'Archery', 'Surfing', 'Fencing', 'Basketball', 'Ice Skating', 'Bowling', 'Skateboarding', 'Badminton',
    'Rock Climbing', 'Snowboarding', 'Table Tennis', 'Golf', 'Boxing', 'Kayaking', 'Volleyball', 'Baseball',
    'Gymnastics', 'Weightlifting', 'Soccer', 'Ski Jumping', 'Cycling', 'Hockey', 'Diving', 'Polo',
    'Tennis', 'Rowing', 'Hurdles', 'Curling', 'Karate', 'Billiards', 'Bobsled', 'Paragliding',
    'Sumo Wrestling', 'Lacrosse', 'Darts', 'Cricket', 'Water Polo', 'High Jump', 'Rugby', 'Pole Vault',
  ],
};

export function normalizeSecretWord(input: string): string {
  return (input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function pickSecretWord(
  category: WordCategory,
  usedWords: string[] = [],
  rng: () => number = Math.random
): { category: Exclude<WordCategory, 'Random'>; word: string } {
  const usedSet = new Set(usedWords);
  const chosenCat: Exclude<WordCategory, 'Random'> =
    category === 'Random'
      ? SPECIFIC_CATEGORIES[Math.floor(rng() * SPECIFIC_CATEGORIES.length)]
      : category;

  const pool = WORD_BANK[chosenCat];
  const unused = pool.filter((w) => !usedSet.has(w));
  const candidates = unused.length > 0 ? unused : pool;
  const word = candidates[Math.floor(rng() * candidates.length)];
  return { category: chosenCat, word };
}
