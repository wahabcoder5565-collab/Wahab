import {
  Smartphone,
  Car,
  Laptop,
  Building2,
  Bike,
  Sofa,
  Watch,
  Briefcase,
  Tag,
} from "lucide-react";

const ICON_MAP = {
  Smartphone,
  Car,
  Laptop,
  Building2,
  Bike,
  Sofa,
  Watch,
  Briefcase,
  Tag,
} as const;

export default function CategoryIcon({
  name,
  className = "h-5 w-5",
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name as keyof typeof ICON_MAP] ?? Tag;
  return <Icon className={className} />;
}
