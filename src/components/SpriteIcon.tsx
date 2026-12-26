import type { CSSProperties } from 'react';
import {
  assetUrl,
  LOCATION_ATLAS_PATH,
  LOCATION_FRAMES,
  SPRITE_ATLAS_PATH,
  SPRITE_FRAMES,
  type SpriteName,
} from '../game/assets';
import type { LocationKey } from '../engine/types';

interface SpriteIconProps {
  name: SpriteName;
  className?: string;
  size?: number;
  label?: string;
}

export function SpriteIcon({ name, className = '', size, label }: SpriteIconProps) {
  const frame = SPRITE_FRAMES[name];
  const posX = (frame.col / 3) * 100;
  const posY = (frame.row / 2) * 100;

  const style: CSSProperties = {
    backgroundImage: `url(${assetUrl(SPRITE_ATLAS_PATH)})`,
    backgroundSize: '400% 300%',
    backgroundPosition: `${posX}% ${posY}%`,
    backgroundRepeat: 'no-repeat',
    ...(size ? { width: `${size}px`, height: `${size}px` } : {}),
  };

  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`inline-block shrink-0 ${className}`}
      style={style}
    />
  );
}

interface LocationThumbnailProps {
  location: LocationKey;
  className?: string;
  label?: string;
}

export function LocationThumbnail({
  location,
  className = '',
  label,
}: LocationThumbnailProps) {
  const frame = LOCATION_FRAMES[location];
  const posX = (frame.col / 2) * 100;
  const posY = frame.row * 100;

  const style: CSSProperties = {
    backgroundImage: `url(${assetUrl(LOCATION_ATLAS_PATH)})`,
    backgroundSize: '302% 202%',
    backgroundPosition: `${posX}% ${posY}%`,
    backgroundRepeat: 'no-repeat',
  };

  return (
    <div
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`overflow-hidden ${className}`}
      style={style}
    />
  );
}
