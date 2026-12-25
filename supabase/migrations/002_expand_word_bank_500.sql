-- ============================================================================
-- FAKE ARTIST — Expand Built-In Word Bank to 500 Unique Prompts
-- ============================================================================

INSERT INTO public.word_bank (category, word) VALUES
  -- Animals (+44 => 84 total)
  ('Animals', 'Elephant'), ('Animals', 'Gorilla'), ('Animals', 'Moose'), ('Animals', 'Rhinoceros'),
  ('Animals', 'Hippopotamus'), ('Animals', 'Zebra'), ('Animals', 'Cobra'), ('Animals', 'Pufferfish'),
  ('Animals', 'Bald Eagle'), ('Animals', 'Puffin'), ('Animals', 'Ostrich'), ('Animals', 'Woodpecker'),
  ('Animals', 'Hummingbird'), ('Animals', 'Praying Mantis'), ('Animals', 'Ladybug'), ('Animals', 'Tarantula'),
  ('Animals', 'Caterpillar'), ('Animals', 'Butterfly'), ('Animals', 'Clownfish'), ('Animals', 'Starfish'),
  ('Animals', 'Hermit Crab'), ('Animals', 'Killer Whale'), ('Animals', 'Swordfish'), ('Animals', 'Manatee'),
  ('Animals', 'Red Panda'), ('Animals', 'Fox'), ('Animals', 'Wolf'), ('Animals', 'Grizzly Bear'),
  ('Animals', 'Reindeer'), ('Animals', 'Bison'), ('Animals', 'Yak'), ('Animals', 'Skunk'),
  ('Animals', 'Otter'), ('Animals', 'Badger'), ('Animals', 'Chimpanzee'), ('Animals', 'Orangutan'),
  ('Animals', 'Hyena'), ('Animals', 'Komodo Dragon'), ('Animals', 'Iguana'), ('Animals', 'Tree Frog'),
  ('Animals', 'Axolotl'), ('Animals', 'Rooster'), ('Animals', 'Manta Ray'), ('Animals', 'Albatross'),

  -- Food (+44 => 84 total)
  ('Food', 'Bagel'), ('Food', 'Baguette'), ('Food', 'Cheesecake'), ('Food', 'Chocolate Bar'),
  ('Food', 'Fortune Cookie'), ('Food', 'Grilled Cheese'), ('Food', 'Lasagna'), ('Food', 'Meatball Sub'),
  ('Food', 'Muffin'), ('Food', 'Onion Rings'), ('Food', 'Omelette'), ('Food', 'Paella'),
  ('Food', 'Peanut Butter Jar'), ('Food', 'Pecan Pie'), ('Food', 'Pickle'), ('Food', 'Pomegranate'),
  ('Food', 'Pumpkin Pie'), ('Food', 'Quesadilla'), ('Food', 'Ravioli'), ('Food', 'Roast Turkey'),
  ('Food', 'Salad Bowl'), ('Food', 'Samosa'), ('Food', 'Sandwich'), ('Food', 'Sausage'),
  ('Food', 'Shrimp Cocktail'), ('Food', 'Smoothie'), ('Food', 'Spring Roll'), ('Food', 'Steak'),
  ('Food', 'Swiss Cheese'), ('Food', 'Tiramisu'), ('Food', 'Toast'), ('Food', 'Tomato Soup'),
  ('Food', 'Udon'), ('Food', 'Veggie Burger'), ('Food', 'Walnut'), ('Food', 'Whipped Cream'),
  ('Food', 'Yogurt Parfait'), ('Food', 'Zucchini'), ('Food', 'Churros'), ('Food', 'Falafel'),
  ('Food', 'Gnocchi'), ('Food', 'Guacamole'), ('Food', 'Honeycomb'), ('Food', 'Mochi'),

  -- Objects (+44 => 84 total)
  ('Objects', 'Accordion'), ('Objects', 'Alarm Clock'), ('Objects', 'Anvil'), ('Objects', 'Binoculars'),
  ('Objects', 'Blender'), ('Objects', 'Bookshelf'), ('Objects', 'Briefcase'), ('Objects', 'Broomstick'),
  ('Objects', 'Cactus Pot'), ('Objects', 'Calculator'), ('Objects', 'Rubber Duck'), ('Objects', 'Cello'),
  ('Objects', 'Chainsaw'), ('Objects', 'Coffee Grinder'), ('Objects', 'Corkscrew'), ('Objects', 'Crayon Box'),
  ('Objects', 'Crystal Ball'), ('Objects', 'Dice'), ('Objects', 'Drone'), ('Objects', 'Drum Set'),
  ('Objects', 'Electric Fan'), ('Objects', 'Fire Extinguisher'), ('Objects', 'Fishing Rod'), ('Objects', 'Flashlight'),
  ('Objects', 'Fountain Pen'), ('Objects', 'Game Controller'), ('Objects', 'Globe'), ('Objects', 'Hammock'),
  ('Objects', 'Harp'), ('Objects', 'Helicopter'), ('Objects', 'Jigsaw Puzzle'), ('Objects', 'Kaleidoscope'),
  ('Objects', 'Kite'), ('Objects', 'Lava Lamp'), ('Objects', 'Lawnmower'), ('Objects', 'Mailbox'),
  ('Objects', 'Metronome'), ('Objects', 'Microphone'), ('Objects', 'Origami Crane'), ('Objects', 'Pinata'),
  ('Objects', 'Record Player'), ('Objects', 'Rocket Ship'), ('Objects', 'Sewing Machine'), ('Objects', 'Shopping Cart'),

  -- Places (+43 => 83 total)
  ('Places', 'Airport'), ('Places', 'Amusement Park'), ('Places', 'Art Gallery'), ('Places', 'Bamboo Forest'),
  ('Places', 'Barn'), ('Places', 'Beach Boardwalk'), ('Places', 'Botanical Garden'), ('Places', 'Statue of Liberty'),
  ('Places', 'Canyon'), ('Places', 'Cathedral'), ('Places', 'Circus Tent'), ('Places', 'Coffee Shop'),
  ('Places', 'Cruise Ship'), ('Places', 'Dam'), ('Places', 'Diner'), ('Places', 'Drive-In Theater'),
  ('Places', 'Farmhouse'), ('Places', 'Fire Station'), ('Places', 'Floating Market'), ('Places', 'Glacier'),
  ('Places', 'Golf Course'), ('Places', 'Hospital'), ('Places', 'Hot Spring'), ('Places', 'Ice Rink'),
  ('Places', 'Jungle Temple'), ('Places', 'Log Cabin'), ('Places', 'Marina'), ('Places', 'Marketplace'),
  ('Places', 'Monastery'), ('Places', 'Moon Base'), ('Places', 'Mountain Peak'), ('Places', 'National Park'),
  ('Places', 'Opera House'), ('Places', 'Orchard'), ('Places', 'Palace'), ('Places', 'Planetarium'),
  ('Places', 'Playground'), ('Places', 'Racetrack'), ('Places', 'Rainforest'), ('Places', 'Safari Park'),
  ('Places', 'Skate Park'), ('Places', 'Taj Mahal'), ('Places', 'Zoo'),

  -- Movies (+43 => 83 total)
  ('Movies', 'Beauty and the Beast'), ('Movies', 'Big Hero 6'), ('Movies', 'Black Panther'), ('Movies', 'Brave'),
  ('Movies', 'Cinderella'), ('Movies', 'Coraline'), ('Movies', 'Despicable Me'), ('Movies', 'Dumbo'),
  ('Movies', 'Dune'), ('Movies', 'Encanto'), ('Movies', 'Fantastic Mr Fox'), ('Movies', 'Forrest Gump'),
  ('Movies', 'Frankenstein'), ('Movies', 'Gremlins'), ('Movies', 'Hercules'), ('Movies', 'How to Train Your Dragon'),
  ('Movies', 'Ice Age'), ('Movies', 'Inside Out'), ('Movies', 'Iron Man'), ('Movies', 'James Bond'),
  ('Movies', 'Jumanji'), ('Movies', 'Karate Kid'), ('Movies', 'Lilo and Stitch'), ('Movies', 'Lord of the Rings'),
  ('Movies', 'Madagascar'), ('Movies', 'Mary Poppins'), ('Movies', 'Men in Black'), ('Movies', 'Mulan'),
  ('Movies', 'Nightmare Before Christmas'), ('Movies', 'Paddington'), ('Movies', 'Peter Pan'), ('Movies', 'Puss in Boots'),
  ('Movies', 'Robin Hood'), ('Movies', 'Scooby-Doo'), ('Movies', 'Sleeping Beauty'), ('Movies', 'Snow White'),
  ('Movies', 'Sonic the Hedgehog'), ('Movies', 'Spirited Away'), ('Movies', 'Superman'), ('Movies', 'Tangled'),
  ('Movies', 'The Incredibles'), ('Movies', 'The Jungle Book'), ('Movies', 'Willy Wonka'),

  -- Sports (+42 => 82 total)
  ('Sports', 'American Football'), ('Sports', 'Arm Wrestling'), ('Sports', 'BMX Racing'), ('Sports', 'Balance Beam'),
  ('Sports', 'Tug of War'), ('Sports', 'Biathlon'), ('Sports', 'Bodyboarding'), ('Sports', 'Bouldering'),
  ('Sports', 'Bull Riding'), ('Sports', 'Canoeing'), ('Sports', 'Cheerleading'), ('Sports', 'Cross Country Skiing'),
  ('Sports', 'Disc Golf'), ('Sports', 'Discus Throw'), ('Sports', 'Dodgeball'), ('Sports', 'Equestrian'),
  ('Sports', 'Figure Skating'), ('Sports', 'Foosball'), ('Sports', 'Formula 1'), ('Sports', 'Frisbee'),
  ('Sports', 'Hammer Throw'), ('Sports', 'Handball'), ('Sports', 'Hang Gliding'), ('Sports', 'Horse Racing'),
  ('Sports', 'Triathlon'), ('Sports', 'Javelin Throw'), ('Sports', 'Judo'), ('Sports', 'Kitesurfing'),
  ('Sports', 'Long Jump'), ('Sports', 'Luge'), ('Sports', 'Marathon'), ('Sports', 'Martial Arts'),
  ('Sports', 'Motocross'), ('Sports', 'Paddleboarding'), ('Sports', 'Parkour'), ('Sports', 'Pickleball'),
  ('Sports', 'Roller Skating'), ('Sports', 'Sailing'), ('Sports', 'Scuba Diving'), ('Sports', 'Shot Put'),
  ('Sports', 'Snorkeling'), ('Sports', 'Synchronized Swimming')
ON CONFLICT (category, word) DO NOTHING;
