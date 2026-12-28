/**
 * Every icon in the interface, from Phosphor (MIT). Two weights only:
 * `bold` for small inline marks that sit next to text, `duotone` for the
 * larger feature icons, where the soft second tone carries the style.
 * Always decorative here: the text beside an icon says what it means.
 */

import {
  ArrowLineDown,
  ArrowLineUp,
  ArrowRight,
  ArrowUpRight,
  CalendarX,
  ChartPieSlice,
  Check,
  CheckCircle,
  Clock,
  Code,
  DoorOpen,
  Gauge,
  Hourglass,
  Key,
  Lightning,
  List,
  ListChecks,
  MagnifyingGlass,
  Prohibit,
  Robot,
  ShieldCheck,
  TestTube,
  TrendUp,
  Wallet,
  Warning,
  X,
} from "@phosphor-icons/react";
import type { Icon as PhIcon } from "@phosphor-icons/react";

interface IconProps {
  size?: number;
}

const mark = (I: PhIcon, fallback: number) =>
  function Mark({ size = fallback }: IconProps) {
    return <I size={size} weight="bold" aria-hidden focusable={false} />;
  };

const feature = (I: PhIcon, fallback: number) =>
  function Feature({ size = fallback }: IconProps) {
    return <I size={size} weight="duotone" aria-hidden focusable={false} />;
  };

/* Inline marks. */
export const CheckMark = mark(Check, 14);
export const BarMark = mark(Prohibit, 14);
export const CloseMark = mark(X, 16);
export const OutwardMark = mark(ArrowUpRight, 12);
export const ClockMark = mark(Clock, 14);
export const ArrowMark = mark(ArrowRight, 16);
export const SearchMark = mark(MagnifyingGlass, 16);
export const MenuMark = mark(List, 18);

/* Feature icons. */
export const AllowIcon = feature(ListChecks, 22);
export const CapIcon = feature(ChartPieSlice, 22);
export const ExitIcon = feature(DoorOpen, 22);
export const GainIcon = feature(TrendUp, 22);
export const CooldownIcon = feature(Hourglass, 22);
export const ExpiryIcon = feature(CalendarX, 22);
export const WalletIcon = feature(Wallet, 22);
export const DepositIcon = feature(ArrowLineDown, 22);
export const WithdrawIcon = feature(ArrowLineUp, 22);
export const RouterIcon = feature(Robot, 22);
export const ShieldIcon = feature(ShieldCheck, 22);
export const RevokeIcon = feature(Lightning, 22);
export const CodeIcon = feature(Code, 20);
export const TestIcon = feature(TestTube, 20);
export const KeyIcon = feature(Key, 20);
export const CautionIcon = feature(Warning, 20);
export const OkIcon = feature(CheckCircle, 20);
export const GaugeIcon = feature(Gauge, 22);
