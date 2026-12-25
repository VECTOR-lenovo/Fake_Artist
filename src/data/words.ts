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
    'Elephant', 'Gorilla', 'Moose', 'Rhinoceros', 'Hippopotamus', 'Zebra', 'Cobra', 'Pufferfish',
    'Bald Eagle', 'Puffin', 'Ostrich', 'Woodpecker', 'Hummingbird', 'Praying Mantis', 'Ladybug', 'Tarantula',
    'Caterpillar', 'Butterfly', 'Clownfish', 'Starfish', 'Hermit Crab', 'Killer Whale', 'Swordfish', 'Manatee',
    'Red Panda', 'Fox', 'Wolf', 'Grizzly Bear', 'Reindeer', 'Bison', 'Yak', 'Skunk',
    'Otter', 'Badger', 'Chimpanzee', 'Orangutan', 'Hyena', 'Komodo Dragon', 'Iguana', 'Tree Frog',
    'Axolotl', 'Rooster', 'Manta Ray', 'Albatross',
  ],
  Food: [
    'Croissant', 'Sushi', 'Pineapple', 'Taco', 'Pancakes', 'Ramen', 'Watermelon', 'Pretzel',
    'Avocado', 'Cupcake', 'Popcorn', 'Pizza', 'Waffle', 'Ice Cream Cone', 'Burrito', 'Donut',
    'Spaghetti', 'Hamburger', 'Banana Split', 'Dumplings', 'Cheese Wheel', 'Hot Dog', 'Cinnamon Roll', 'Lobster Roll',
    'Strawberry', 'Coconut', 'French Fries', 'Fried Egg', 'Cotton Candy', 'Gingerbread Man', 'Nachos', 'Popsicle',
    'Apple Pie', 'Boba Tea', 'Corn on the Cob', 'Cherry', 'Broccoli', 'Macaron', 'Kebabs', "S'mores",
    'Bagel', 'Baguette', 'Cheesecake', 'Chocolate Bar', 'Fortune Cookie', 'Grilled Cheese', 'Lasagna', 'Meatball Sub',
    'Muffin', 'Onion Rings', 'Omelette', 'Paella', 'Peanut Butter Jar', 'Pecan Pie', 'Pickle', 'Pomegranate',
    'Pumpkin Pie', 'Quesadilla', 'Ravioli', 'Roast Turkey', 'Salad Bowl', 'Samosa', 'Sandwich', 'Sausage',
    'Shrimp Cocktail', 'Smoothie', 'Spring Roll', 'Steak', 'Swiss Cheese', 'Tiramisu', 'Toast', 'Tomato Soup',
    'Udon', 'Veggie Burger', 'Walnut', 'Whipped Cream', 'Yogurt Parfait', 'Zucchini', 'Churros', 'Falafel',
    'Gnocchi', 'Guacamole', 'Honeycomb', 'Mochi',
  ],
  Objects: [
    'Telescope', 'Hourglass', 'Compass', 'Umbrella', 'Lightbulb', 'Headphones', 'Gramophone', 'Skateboard',
    'Lantern', 'Microscope', 'Typewriter', 'Parachute', 'Anchor', 'Crown', 'Pocket Watch', 'Boomerang',
    'Scissors', 'Magnifying Glass', 'Guitar', 'Camera', 'Backpack', 'Keyhole', 'Chandelier', 'Windmill',
    'Sunglasses', 'Treasure Chest', 'Ferris Wheel', 'Snow Globe', 'Hot Air Balloon', 'Chess Knight', 'Candlestick', 'Bicycle',
    'Submarine', 'Paint Palette', 'Trophy', 'Stopwatch', 'Lock and Key', 'Megaphone', 'Paper Airplane', 'Sailboat',
    'Accordion', 'Alarm Clock', 'Anvil', 'Binoculars', 'Blender', 'Bookshelf', 'Briefcase', 'Broomstick',
    'Cactus Pot', 'Calculator', 'Rubber Duck', 'Cello', 'Chainsaw', 'Coffee Grinder', 'Corkscrew', 'Crayon Box',
    'Crystal Ball', 'Dice', 'Drone', 'Drum Set', 'Electric Fan', 'Fire Extinguisher', 'Fishing Rod', 'Flashlight',
    'Fountain Pen', 'Game Controller', 'Globe', 'Hammock', 'Harp', 'Helicopter', 'Jigsaw Puzzle', 'Kaleidoscope',
    'Kite', 'Lava Lamp', 'Lawnmower', 'Mailbox', 'Metronome', 'Microphone', 'Origami Crane', 'Pinata',
    'Record Player', 'Rocket Ship', 'Sewing Machine', 'Shopping Cart',
  ],
  Places: [
    'Lighthouse', 'Pyramid', 'Eiffel Tower', 'Volcano', 'Igloo', 'Treehouse', 'Castle', 'Waterfall',
    'Desert Oasis', 'Space Station', 'Colosseum', 'Windmill Farm', 'Carnival', 'Haunted House', 'Island', 'Skyscraper',
    'Aquarium', 'Suspension Bridge', 'Campfire Site', 'Observatory', 'Train Station', 'Library', 'Pirate Ship', 'Coral Reef',
    'Ski Resort', 'Greenhouse', 'Bowling Alley', 'Movie Theater', 'Roller Coaster', 'Pagoda', 'Stonehenge', 'Subway',
    'Cave', 'Harbor', 'Clock Tower', 'Stadium', 'Secret Lab', 'Bakery', 'Rooftop Garden', 'Museum',
    'Airport', 'Amusement Park', 'Art Gallery', 'Bamboo Forest', 'Barn', 'Beach Boardwalk', 'Botanical Garden', 'Statue of Liberty',
    'Canyon', 'Cathedral', 'Circus Tent', 'Coffee Shop', 'Cruise Ship', 'Dam', 'Diner', 'Drive-In Theater',
    'Farmhouse', 'Fire Station', 'Floating Market', 'Glacier', 'Golf Course', 'Hospital', 'Hot Spring', 'Ice Rink',
    'Jungle Temple', 'Log Cabin', 'Marina', 'Marketplace', 'Monastery', 'Moon Base', 'Mountain Peak', 'National Park',
    'Opera House', 'Orchard', 'Palace', 'Planetarium', 'Playground', 'Racetrack', 'Rainforest', 'Safari Park',
    'Skate Park', 'Taj Mahal', 'Zoo',
  ],
  Movies: [
    'Jurassic Park', 'Titanic', 'The Lion King', 'Jaws', 'Ghostbusters', 'Aladdin', 'The Matrix', 'Toy Story',
    'Finding Nemo', 'Up', 'Harry Potter', 'Star Wars', 'Spider-Man', 'Frozen', 'Back to the Future', 'Indiana Jones',
    'WALL-E', 'King Kong', 'Pirates of the Caribbean', 'Shrek', 'Ratatouille', 'E.T.', 'Batman', 'Moana',
    'Inception', 'Godzilla', 'The Wizard of Oz', 'Kung Fu Panda', 'Alien', 'Monsters Inc', 'Coco', 'Avatar',
    'Rocky', 'The Little Mermaid', 'Cars', 'Interstellar', 'Home Alone', 'Pinocchio', 'Zootopia', 'Gladiator',
    'Beauty and the Beast', 'Big Hero 6', 'Black Panther', 'Brave', 'Cinderella', 'Coraline', 'Despicable Me', 'Dumbo',
    'Dune', 'Encanto', 'Fantastic Mr Fox', 'Forrest Gump', 'Frankenstein', 'Gremlins', 'Hercules', 'How to Train Your Dragon',
    'Ice Age', 'Inside Out', 'Iron Man', 'James Bond', 'Jumanji', 'Karate Kid', 'Lilo and Stitch', 'Lord of the Rings',
    'Madagascar', 'Mary Poppins', 'Men in Black', 'Mulan', 'Nightmare Before Christmas', 'Paddington', 'Peter Pan', 'Puss in Boots',
    'Robin Hood', 'Scooby-Doo', 'Sleeping Beauty', 'Snow White', 'Sonic the Hedgehog', 'Spirited Away', 'Superman', 'Tangled',
    'The Incredibles', 'The Jungle Book', 'Willy Wonka',
  ],
  Sports: [
    'Archery', 'Surfing', 'Fencing', 'Basketball', 'Ice Skating', 'Bowling', 'Skateboarding', 'Badminton',
    'Rock Climbing', 'Snowboarding', 'Table Tennis', 'Golf', 'Boxing', 'Kayaking', 'Volleyball', 'Baseball',
    'Gymnastics', 'Weightlifting', 'Soccer', 'Ski Jumping', 'Cycling', 'Hockey', 'Diving', 'Polo',
    'Tennis', 'Rowing', 'Hurdles', 'Curling', 'Karate', 'Billiards', 'Bobsled', 'Paragliding',
    'Sumo Wrestling', 'Lacrosse', 'Darts', 'Cricket', 'Water Polo', 'High Jump', 'Rugby', 'Pole Vault',
    'American Football', 'Arm Wrestling', 'BMX Racing', 'Balance Beam', 'Tug of War', 'Biathlon', 'Bodyboarding', 'Bouldering',
    'Bull Riding', 'Canoeing', 'Cheerleading', 'Cross Country Skiing', 'Disc Golf', 'Discus Throw', 'Dodgeball', 'Equestrian',
    'Figure Skating', 'Foosball', 'Formula 1', 'Frisbee', 'Hammer Throw', 'Handball', 'Hang Gliding', 'Horse Racing',
    'Triathlon', 'Javelin Throw', 'Judo', 'Kitesurfing', 'Long Jump', 'Luge', 'Marathon', 'Martial Arts',
    'Motocross', 'Paddleboarding', 'Parkour', 'Pickleball', 'Roller Skating', 'Sailing', 'Scuba Diving', 'Shot Put',
    'Snorkeling', 'Synchronized Swimming',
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
