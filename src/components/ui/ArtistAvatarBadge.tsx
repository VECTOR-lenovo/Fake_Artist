import { useId } from 'react';
import { getAvatarById } from '../../data/avatars';

interface ArtistAvatarBadgeProps {
  avatarId: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  ringColor?: string;
  isOnline?: boolean;
  showStatusDot?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-8 h-8',
  sm: 'w-10 h-10',
  md: 'w-14 h-14',
  lg: 'w-20 h-20',
  xl: 'w-24 h-24',
};

export function ArtistAvatarBadge({
  avatarId,
  size = 'md',
  ringColor,
  isOnline = true,
  showStatusDot = false,
  className = '',
}: ArtistAvatarBadgeProps) {
  const gradId = useId();
  const avatar = getAvatarById(avatarId);

  return (
    <div
      className={`relative inline-flex shrink-0 select-none items-center justify-center rounded-2xl ${SIZE_MAP[size]} ${className}`}
      style={
        ringColor
          ? {
              boxShadow: `0 0 0 2px #0B0E1A, 0 0 0 4px ${ringColor}`,
            }
          : undefined
      }
    >
      <svg
        viewBox="0 0 80 80"
        className="h-full w-full overflow-hidden rounded-2xl shadow-md"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="80" y2="80" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={avatar.bgFrom} />
            <stop offset="100%" stopColor={avatar.bgTo} />
          </linearGradient>
        </defs>

        <rect width="80" height="80" rx="18" fill={`url(#${gradId})`} />
        <circle cx="65" cy="14" r="18" fill="white" fillOpacity="0.08" />

        {/* Shoulders */}
        <path d="M16 78C18 61 28 56 40 56C52 56 62 61 64 78Z" fill="#0F172A" fillOpacity="0.45" />

        {/* Head */}
        <circle cx="40" cy="42" r="17" fill="#F8FAFC" />

        {/* Cheeks */}
        <circle cx="30" cy="45" r="2.6" fill="#FDA4AF" fillOpacity="0.7" />
        <circle cx="50" cy="45" r="2.6" fill="#FDA4AF" fillOpacity="0.7" />

        {/* Eyes & Smile */}
        <circle cx="34" cy="40" r="2.3" fill="#0F172A" />
        <circle cx="46" cy="40" r="2.3" fill="#0F172A" />
        <path
          d="M35 47.5C37 50 43 50 45 47.5"
          stroke="#0F172A"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />

        {/* Bespoke Persona Accessory */}
        {avatar.accessory === 'beret' && (
          <g>
            <ellipse cx="39" cy="24" rx="19" ry="7.5" transform="rotate(-10 39 24)" fill="#1E1B4B" />
            <path d="M38 16L40 12" stroke="#1E1B4B" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        )}

        {avatar.accessory === 'mask' && (
          <path
            d="M23 36C27 33 34 34 40 37C46 34 53 33 57 36C57 43 50 45 45 43C42 42 41 40 40 40C39 40 38 42 35 43C30 45 23 43 23 36Z"
            fill="#1E1B4B"
            fillOpacity="0.88"
          />
        )}

        {avatar.accessory === 'monocle' && (
          <g>
            <circle cx="46" cy="40" r="5.5" stroke="#FACC15" strokeWidth="2.2" fill="none" />
            <path d="M51.5 41V53" stroke="#FACC15" strokeWidth="1.6" />
          </g>
        )}

        {avatar.accessory === 'cat' && (
          <g>
            <polygon points="24,31 27,16 36,26" fill="#1E1B4B" />
            <polygon points="56,31 53,16 44,26" fill="#1E1B4B" />
            <polygon points="27,28 29,20 34,26" fill={avatar.accent} />
            <polygon points="53,28 51,20 46,26" fill={avatar.accent} />
          </g>
        )}

        {avatar.accessory === 'cyber' && (
          <rect x="24" y="35" width="32" height="8.5" rx="4" fill="#06B6D4" stroke="#0F172A" strokeWidth="1.8" />
        )}

        {avatar.accessory === 'fedora' && (
          <g>
            <ellipse cx="40" cy="27" rx="22" ry="4.5" fill="#0F172A" />
            <path d="M26 27L30 16H50L54 27Z" fill="#1E293B" />
            <rect x="28.5" y="23.5" width="23" height="2.8" fill={avatar.accent} />
          </g>
        )}

        {avatar.accessory === 'crown' && (
          <polygon
            points="25,27 27,15 35,22 40,13 45,22 53,15 55,27"
            fill="#FACC15"
            stroke="#92400E"
            strokeWidth="1.5"
          />
        )}

        {avatar.accessory === 'headphones' && (
          <g>
            <path
              d="M21 41C21 27 30 21 40 21C50 21 59 27 59 41"
              stroke="#1E1B4B"
              strokeWidth="4"
              fill="none"
            />
            <rect x="17" y="35" width="7" height="13" rx="3.5" fill={avatar.accent} />
            <rect x="56" y="35" width="7" height="13" rx="3.5" fill={avatar.accent} />
          </g>
        )}

        {avatar.accessory === 'wizard' && (
          <g>
            <ellipse cx="40" cy="27" rx="21" ry="4.5" fill="#1E1B4B" />
            <polygon points="27,27 41,8 53,27" fill="#312E81" />
          </g>
        )}

        {avatar.accessory === 'horns' && (
          <g>
            <path d="M27 28C22 21 23 15 28 14C28 19 30 22 33 25Z" fill="#FCA5A5" />
            <path d="M53 28C58 21 57 15 52 14C52 19 50 22 47 25Z" fill="#FCA5A5" />
          </g>
        )}

        {avatar.accessory === 'halo' && (
          <ellipse
            cx="40"
            cy="16"
            rx="14"
            ry="4"
            stroke="#FDE047"
            strokeWidth="3"
            fill="none"
          />
        )}

        {avatar.accessory === 'hood' && (
          <path
            d="M20 44C20 26 29 18 40 18C51 18 60 26 60 44C57 32 50 26 40 26C30 26 23 32 20 44Z"
            fill="#1E1B4B"
          />
        )}
      </svg>

      {showStatusDot ? (
        <span
          title={isOnline ? 'Connected' : 'Disconnected'}
          className={`absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-obsidian-900 ${
            isOnline ? 'bg-emerald-400' : 'bg-amber-400'
          }`}
        />
      ) : null}
    </div>
  );
}
