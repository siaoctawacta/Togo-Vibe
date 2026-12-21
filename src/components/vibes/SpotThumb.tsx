import type { SubcategoryId } from '../../data/categories';
import { subColors, subIcons } from './icons';
import { VibeBadge } from './VibeBadge';

/** Square thumbnail for a spot (spots have no photos): its subcategory icon on the category tint. */
export function SpotThumb({ sub, size = 56, radius = 16, enterDelay }: { sub: SubcategoryId; size?: number; radius?: number; enterDelay?: number }) {
  const c = subColors(sub);
  return <VibeBadge Icon={subIcons[sub]} bg={c.tint} color={c.solid} size={size} radius={radius} enterDelay={enterDelay} />;
}
