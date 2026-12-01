import React from 'react';
import {
  Utensils,
  ShoppingCart,
  ShoppingBag,
  Bus,
  Fuel,
  Home,
  Zap,
  Droplets,
  Smartphone,
  Wifi,
  HeartPulse,
  Tv,
  Plane,
  GraduationCap,
  Wrench,
  Sparkles,
  ShieldCheck,
  CreditCard,
  MoreHorizontal,
  Briefcase,
  Gift,
  RotateCcw,
  TrendingUp,
  Landmark,
  Coins,
} from 'lucide-react';

interface CategoryIconProps {
  name: string;
  className?: string;
  color?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({ name, className = 'w-5 h-5', color }) => {
  const iconProps = { className, style: color ? { color } : undefined };

  switch (name.toLowerCase()) {
    case 'food & drinks':
    case 'utensils':
      return <Utensils {...iconProps} />;
    case 'grocery':
    case 'shoppingcart':
      return <ShoppingCart {...iconProps} />;
    case 'shopping':
    case 'shoppingbag':
      return <ShoppingBag {...iconProps} />;
    case 'transportation':
    case 'bus':
      return <Bus {...iconProps} />;
    case 'fuel':
      return <Fuel {...iconProps} />;
    case 'rent':
    case 'home':
      return <Home {...iconProps} />;
    case 'electricity':
    case 'zap':
      return <Zap {...iconProps} />;
    case 'water bill':
    case 'droplets':
      return <Droplets {...iconProps} />;
    case 'mobile recharge':
    case 'smartphone':
      return <Smartphone {...iconProps} />;
    case 'internet':
    case 'wifi':
      return <Wifi {...iconProps} />;
    case 'medical':
    case 'heartpulse':
      return <HeartPulse {...iconProps} />;
    case 'entertainment':
    case 'tv':
      return <Tv {...iconProps} />;
    case 'travel':
    case 'plane':
      return <Plane {...iconProps} />;
    case 'education':
    case 'graduationcap':
      return <GraduationCap {...iconProps} />;
    case 'household':
    case 'wrench':
      return <Wrench {...iconProps} />;
    case 'personal care':
    case 'sparkles':
      return <Sparkles {...iconProps} />;
    case 'insurance':
    case 'shieldcheck':
      return <ShieldCheck {...iconProps} />;
    case 'emi':
    case 'creditcard':
      return <CreditCard {...iconProps} />;
    case 'monthly salary':
    case 'freelancing':
    case 'business income':
    case 'briefcase':
      return <Briefcase {...iconProps} />;
    case 'investment returns':
    case 'trendingup':
      return <TrendingUp {...iconProps} />;
    case 'gift received':
    case 'gift':
      return <Gift {...iconProps} />;
    case 'refund':
    case 'rotateccw':
      return <RotateCcw {...iconProps} />;
    case 'lending':
    case 'coins':
      return <Coins {...iconProps} />;
    case 'borrowing':
    case 'landmark':
      return <Landmark {...iconProps} />;
    default:
      return <MoreHorizontal {...iconProps} />;
  }
};
