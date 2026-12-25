export interface ArtistAvatar {
  id: string;
  name: string;
  title: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
  accessory: 'beret' | 'mask' | 'monocle' | 'crown' | 'cat' | 'cyber' | 'halo' | 'fedora' | 'horns' | 'headphones' | 'wizard' | 'hood';
}

export const ARTIST_AVATARS: ArtistAvatar[] = [
  { id: 'beret', name: 'Monet', title: 'Velvet Beret', bgFrom: '#7C3AED', bgTo: '#4F46E5', accent: '#DDD6FE', accessory: 'beret' },
  { id: 'mask', name: 'Phantom', title: 'Masquerade', bgFrom: '#E11D48', bgTo: '#9F1239', accent: '#FECDD3', accessory: 'mask' },
  { id: 'monocle', name: 'Sherlock', title: 'Golden Monocle', bgFrom: '#0284C7', bgTo: '#1D4ED8', accent: '#BAE6FD', accessory: 'monocle' },
  { id: 'cat', name: 'Neko', title: 'Midnight Sketcher', bgFrom: '#9333EA', bgTo: '#DB2777', accent: '#FBCFE8', accessory: 'cat' },
  { id: 'cyber', name: 'Glitch', title: 'Neon Visor', bgFrom: '#0891B2', bgTo: '#0F766E', accent: '#99F6E4', accessory: 'cyber' },
  { id: 'fedora', name: 'Noir', title: 'Ink Detective', bgFrom: '#475569', bgTo: '#1E293B', accent: '#E2E8F0', accessory: 'fedora' },
  { id: 'crown', name: 'Basquiat', title: 'Street Royalty', bgFrom: '#D97706', bgTo: '#B45309', accent: '#FDE68A', accessory: 'crown' },
  { id: 'headphones', name: 'Tempo', title: 'Lo-Fi Painter', bgFrom: '#059669', bgTo: '#047857', accent: '#A7F3D0', accessory: 'headphones' },
  { id: 'wizard', name: 'Merlin', title: 'Arcane Brush', bgFrom: '#4338CA', bgTo: '#312E81', accent: '#C7D2FE', accessory: 'wizard' },
  { id: 'horns', name: 'Loki', title: 'Trickster', bgFrom: '#DC2626', bgTo: '#7F1D1D', accent: '#FCA5A5', accessory: 'horns' },
  { id: 'halo', name: 'Seraph', title: 'Innocent Muse', bgFrom: '#2563EB', bgTo: '#7C3AED', accent: '#E0E7FF', accessory: 'halo' },
  { id: 'hood', name: 'Cipher', title: 'Shadow Forger', bgFrom: '#6D28D9', bgTo: '#1E1B4B', accent: '#C4B5FD', accessory: 'hood' },
];

export const PLAYER_SIGNATURE_COLORS = [
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#10B981',
  '#F59E0B',
  '#F43F5E',
  '#3B82F6',
  '#A855F7',
  '#14B8A6',
  '#FB923C',
];

export const CANVAS_PALETTE = [
  { name: 'Chalk White', hex: '#F8FAFC' },
  { name: 'Obsidian Ink', hex: '#0F172A' },
  { name: 'Crimson', hex: '#F43F5E' },
  { name: 'Tangerine', hex: '#FB923C' },
  { name: 'Amber Gold', hex: '#FACC15' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Cyan', hex: '#06B6D4' },
  { name: 'Royal Blue', hex: '#3B82F6' },
  { name: 'Electric Violet', hex: '#8B5CF6' },
  { name: 'Hot Magenta', hex: '#EC4899' },
  { name: 'Warm Sienna', hex: '#A16207' },
  { name: 'Slate Mist', hex: '#94A3B8' },
];

export const BRUSH_SIZES = [
  { label: 'Fine', size: 3 },
  { label: 'Medium', size: 7 },
  { label: 'Bold', size: 13 },
  { label: 'Marker', size: 22 },
];

export function getAvatarById(id: string): ArtistAvatar {
  return ARTIST_AVATARS.find((a) => a.id === id) ?? ARTIST_AVATARS[0];
}
