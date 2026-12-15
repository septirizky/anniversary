// Picture for each seafood character. There is no character artwork yet (assetKey is empty
// in the catalogue), so each name maps to a matching emoji; when a character gets an image
// (assetKey = absolute URL or /path), that image is shown instead.
const EMOJI = {
  // Fish
  Clownfish: '🐠', 'Blue Tang': '🐟', Lionfish: '🐡', Seahorse: '🐉', 'Manta Ray': '🐟', 'Whale Shark': '🦈', Pufferfish: '🐡',
  Moonfish: '🌕', Butterflyfish: '🦋', 'Flying Fish': '🐟', Angelfish: '🐠', Parrotfish: '🦜', Sardine: '🐟', Tuna: '🐟', Koi: '🎏',
  Goby: '🐟', Eel: '🐍', Grouper: '🐟', Salmon: '🍣', Goldfish: '🐠', Barracuda: '🦈', Stingray: '🐟', Dolphinfish: '🐬', Betta: '🐠',
  // Crustaceans
  'Blue Crab': '🦀', 'Hermit Crab': '🐚', Lobster: '🦞', Shrimp: '🦐', 'Mantis Shrimp': '🦐', 'King Crab': '🦀', Krill: '🦐',
  Barnacle: '🐚', Crayfish: '🦞', 'Snow Crab': '🦀', 'Fiddler Crab': '🦀', Prawn: '🦐', 'Coconut Crab': '🥥', 'Decorator Crab': '🦀',
  'Spider Crab': '🕷️', 'Ghost Crab': '👻', 'Rock Lobster': '🦞', 'Sand Crab': '🦀', 'Spiny Lobster': '🦞', 'Pea Crab': '🦀',
  'Yeti Crab': '🦀', 'Red Crab': '🦀', 'Horseshoe Crab': '🦀', 'Porcelain Crab': '🦀',
  // Molluscs
  Octopus: '🐙', Squid: '🦑', Nautilus: '🐚', Cuttlefish: '🦑', 'Sea Slug': '🐌', Clam: '🐚', Oyster: '🦪', Scallop: '🐚', Mussel: '🦪',
  Conch: '🐚', Abalone: '🐚', 'Garden Snail': '🐌', 'Sea Butterfly': '🦋', 'Blue Dragon': '🐉', 'Flamingo Tongue': '🐚',
  'Moon Snail': '🐌', 'Giant Clam': '🐚', 'Chambered Nautilus': '🐚', 'Dumbo Octopus': '🐙', 'Vampire Squid': '🦑', 'Sea Hare': '🐰',
  Limpet: '🐚', Whelk: '🐚', 'Paper Nautilus': '🐚',
  // Other sea life
  'Sea Turtle': '🐢', Jellyfish: '🪼', Starfish: '⭐', 'Sea Urchin': '🌰', 'Sea Cucumber': '🥒', Dolphin: '🐬', 'Blue Whale': '🐋',
  Seal: '🦭', 'Sea Lion': '🦭', Penguin: '🐧', Coral: '🪸', 'Sea Anemone': '🌺', 'Sea Otter': '🦦', Manatee: '🦭', Orca: '🐋',
  'Sea Sponge': '🧽', 'Sea Dragon': '🐉', Walrus: '🦭', Narwhal: '🦄', Flamingo: '🦩', Pelican: '🐦', Albatross: '🕊️', 'Sea Snake': '🐍',
  'Pangolin of the Sea': '🦔',
  // Fantasy
  'Pearl Guardian': '🔱', 'Coral Wizard': '🧙', 'Tide Sprite': '🧚', 'Moon Jelly Spirit': '🪼', 'Neptune Fox': '🦊', 'Reef Dragon': '🐲',
  'Bubble Knight': '🛡️', 'Sapphire Mermaid': '🧜‍♀️', 'Abyssal Phoenix': '🔥', 'Kelp Golem': '🗿', 'Trident Cat': '🐱', 'Crystal Whale': '💎',
  'Tsunami Turtle': '🐢', 'Starcurrent Ray': '🌠', 'Lagoon Unicorn': '🦄', 'Deepsea Griffin': '🦅', 'Aurora Seahorse': '🌌',
  'Singing Shell': '🎶', 'Tempest Shark': '🦈', 'Rainbow Kraken': '🐙', 'Sunken Treasure Crab': '🦀', 'Cloudfin Dragon': '🐉',
  'Prism Medusa': '🪼', 'Mythic Manta': '✨',
};

const CATEGORY_EMOJI = { FISH: '🐟', CRUSTACEAN: '🦀', MOLLUSK: '🐚', OTHER: '🌊', FANTASY: '✨' };

export const CHARACTER_CATEGORIES = [
  ['ALL', 'All'], ['FISH', 'Fish'], ['CRUSTACEAN', 'Crustaceans'], ['MOLLUSK', 'Molluscs'], ['OTHER', 'Sea life'], ['FANTASY', 'Fantasy'],
];

export function characterImage(character) {
  const key = character?.assetKey || '';
  return /^(https?:\/\/|\/)/.test(key) ? key : null;
}

// Variants such as "Golden Clownfish" use the emoji of their base character.
const EMOJI_KEYS_LONGEST_FIRST = Object.keys(EMOJI).sort((a, b) => b.length - a.length);
export function characterEmoji(character) {
  const name = character?.name || '';
  const base = EMOJI[name] ? name : EMOJI_KEYS_LONGEST_FIRST.find((key) => name.endsWith(` ${key}`));
  return EMOJI[base] || CATEGORY_EMOJI[character?.category] || '🌊';
}

export function CharacterArt({ character, className = '' }) {
  const image = characterImage(character);
  return <span className={`character-art is-${(character?.category || 'other').toLowerCase()} ${className}`} aria-hidden="true">
    {image ? <img src={image} alt="" loading="lazy" /> : characterEmoji(character)}
  </span>;
}
