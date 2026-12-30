declare module 'lucide-react' {
  import type { ForwardRefExoticComponent, RefAttributes, SVGProps } from 'react';
  export type LucideProps = SVGProps<SVGSVGElement> & {
    size?: string | number;
    strokeWidth?: string | number;
    absoluteStrokeWidth?: boolean;
  };
  export type LucideIcon = ForwardRefExoticComponent<
    Omit<LucideProps, 'ref'> & RefAttributes<SVGSVGElement>
  >;
  const Icon: LucideIcon;
  export const LayoutDashboard: LucideIcon;
  export const FileText: LucideIcon;
  export const PlusCircle: LucideIcon;
  export const ClipboardList: LucideIcon;
  export const Package: LucideIcon;
  export const Users: LucideIcon;
  export const Settings: LucideIcon;
  export const ChevronLeft: LucideIcon;
  export const ChevronRight: LucideIcon;
  export const Sun: LucideIcon;
  export const Moon: LucideIcon;
  export const Layers: LucideIcon;
  export const CheckCircle2: LucideIcon;
  export const AlertCircle: LucideIcon;
  export const Info: LucideIcon;
  export const X: LucideIcon;
  export const Clock: LucideIcon;
  export const TrendingUp: LucideIcon;
  export const DollarSign: LucideIcon;
  export const Search: LucideIcon;
  export const Plus: LucideIcon;
  export const Edit3: LucideIcon;
  export const Download: LucideIcon;
  export const Trash2: LucideIcon;
  export const Phone: LucideIcon;
  export const Building2: LucideIcon;
  export const MapPin: LucideIcon;
  export const Save: LucideIcon;
  export const Upload: LucideIcon;
  export const Ruler: LucideIcon;
  export const Sparkles: LucideIcon;
  export const Grid3X3: LucideIcon;
  export const ClipboardCheck: LucideIcon;
  export const Copy: LucideIcon;
  export const Eye: LucideIcon;
  export const Printer: LucideIcon;
  export const Calendar: LucideIcon;
  export const ArrowUpRight: LucideIcon;
  export const Circle: LucideIcon;
  export const Type: LucideIcon;
  export const Undo2: LucideIcon;
  export const Check: LucideIcon;
  export const LayoutGrid: LucideIcon;
  export const List: LucideIcon;
  export const Pencil: LucideIcon;
  export const UserPlus: LucideIcon;
  export const ArrowRight: LucideIcon;
}
