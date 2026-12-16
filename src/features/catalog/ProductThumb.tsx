import React, { useState } from "react";
import {
  Baby, Bandage, CakeSlice, Coffee, Cookie, Croissant, CupSoda, Droplet, Gem, Glasses, IceCreamCone, Milk, Package, Pill,
  Pizza, Salad, Sandwich, Shirt, ShoppingBag, Soup, Sparkles, Syringe, Watch, Footprints,
} from "lucide-react";
import { Glyph, glyphHue, productGlyph } from "./glyph";

const ICONS: Record<Glyph, React.FC<{ className?: string; style?: React.CSSProperties }>> = {
  shirt: Shirt, shoe: Footprints, bag: ShoppingBag, watch: Watch, glasses: Glasses, jewel: Gem, baby: Baby, pill: Pill,
  syringe: Syringe, drop: Droplet, bandage: Bandage, coffee: Coffee, drink: CupSoda, cake: CakeSlice, sandwich: Sandwich,
  croissant: Croissant, icecream: IceCreamCone, cookie: Cookie, pizza: Pizza, salad: Salad, soup: Soup, milk: Milk,
  beauty: Sparkles, package: Package,
};

/**
 * A product's photo, or — when it has none or the link is broken — a picture
 * chosen from what it is (see glyph.ts). Square; size it with className.
 */
export const ProductThumb: React.FC<{ name: string; image?: string | null; collection?: string | null; className?: string }> = ({ name, image, collection, className = "w-12 h-12" }) => {
  const [broken, setBroken] = useState<string | null>(null);
  if (image && broken !== image) {
    return (
      <img src={image} alt="" loading="lazy" decoding="async" onError={() => setBroken(image)}
        className={`${className} rounded-xl object-cover bg-white/5 shrink-0`} />
    );
  }
  const Icon = ICONS[productGlyph(name, collection)];
  const hue = glyphHue(name);
  return (
    <span aria-hidden className={`${className} rounded-xl shrink-0 grid place-items-center`}
      style={{ background: `linear-gradient(135deg, hsl(${hue} 70% 55% / .22), hsl(${(hue + 40) % 360} 70% 45% / .12))` }}>
      <Icon className="w-1/2 h-1/2" style={{ color: `hsl(${hue} 65% 58%)` }} />
    </span>
  );
};
