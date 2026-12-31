import type { StepKind } from './actions.ts';
import {
  GitBranch,
  MessageSquareCode,
  Monitor,
  FileCheck2,
  CalendarDays,
  Pause,
  Globe,
  NotebookPen,
  ClipboardCopy,
  FileDown,
  TextQuote,
  type LucideIcon,
} from 'lucide-react';
export const symbols: Record<StepKind, LucideIcon> = {
  write: NotebookPen,
  export: FileDown,
  format: TextQuote,
  web: Globe,
  copy: ClipboardCopy,
  report: CalendarDays,
  prepare: GitBranch,
  editor: Monitor,
  manual: Pause,
  check: FileCheck2,
  review: MessageSquareCode,
};
