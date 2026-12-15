// Tipe + konstanta sticky notes untuk `CanvasLeftDrawer`.
// Dipindah apa adanya dari `CanvasLeftDrawer.tsx`.

export interface QuickNote {
  id: string;
  text: string;
  date: string;
  color: string;
}

export const NOTE_COLORS = [
  'bg-amber-100 border-amber-300 text-amber-950',
  'bg-yellow-100 border-yellow-300 text-yellow-950',
  'bg-blue-100 border-blue-300 text-blue-950',
  'bg-emerald-100 border-emerald-300 text-emerald-950',
];
