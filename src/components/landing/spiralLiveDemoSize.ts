const DESKTOP_LIVE_ASPECT = 16 / 9;
const DESKTOP_LIVE_HEADER = 40;
const COMPACT_LIVE_HEADER = 48;
const LIVE_BORDER_TOTAL = 3;

export function spiralLiveHeader(compact: boolean): number {
  return compact ? COMPACT_LIVE_HEADER : DESKTOP_LIVE_HEADER;
}

export function spiralLiveDemoSize(input: {
  viewportW: number;
  viewportH: number;
  compact: boolean;
  reserveSidePanel: boolean;
}): { demoW: number; demoH: number } {
  const viewportW = Math.max(1, input.viewportW);
  const viewportH = Math.max(1, input.viewportH);

  if (input.compact) {
    const header = COMPACT_LIVE_HEADER;
    const availH = Math.max(1, viewportH - header);
    const demoW = Math.max(
      1,
      Math.min(viewportW, Math.round(availH * DESKTOP_LIVE_ASPECT))
    );
    return { demoW, demoH: Math.round(demoW / DESKTOP_LIVE_ASPECT) };
  }

  const header = DESKTOP_LIVE_HEADER;
  const side = input.reserveSidePanel ? (viewportW >= 1200 ? 320 : 288) : 0;
  const padX = viewportW >= 960 ? 20 : 14;
  const padY = viewportW >= 960 ? 18 : 14;
  const border = LIVE_BORDER_TOTAL;
  const maxDemoW = Math.max(320, viewportW - padX * 2 - side - border);
  const maxDemoH = Math.max(240, viewportH - padY * 2 - header - border);
  const demoW = Math.min(maxDemoW, Math.round(maxDemoH * DESKTOP_LIVE_ASPECT));
  return { demoW, demoH: Math.round(demoW / DESKTOP_LIVE_ASPECT) };
}

export function spiralLiveDemoBox(input: {
  viewportW: number;
  viewportH: number;
  compact: boolean;
  reserveSidePanel: boolean;
}): {
  demoW: number;
  demoH: number;
  demoCx: number;
  demoCy: number;
  frameLeft: number;
  frameTop: number;
  frameW: number;
  frameH: number;
} {
  const viewportW = Math.max(1, input.viewportW);
  const viewportH = Math.max(1, input.viewportH);
  const { demoW, demoH } = spiralLiveDemoSize(input);
  const header = spiralLiveHeader(input.compact);

  if (input.compact) {
    const liveH = Math.max(1, viewportH - header);
    return {
      demoW,
      demoH,
      demoCx: viewportW / 2,
      demoCy: header + liveH / 2,
      frameLeft: 0,
      frameTop: 0,
      frameW: viewportW,
      frameH: viewportH,
    };
  }

  const padX = viewportW >= 960 ? 20 : 14;
  const padY = viewportW >= 960 ? 18 : 14;
  const frameW = demoW + LIVE_BORDER_TOTAL;
  const frameH = demoH + header + LIVE_BORDER_TOTAL;
  const frameLeft = Math.max(padX, Math.round((viewportW - frameW) / 2));
  const frameTop = Math.max(padY, Math.round((viewportH - frameH) / 2));
  return {
    demoW,
    demoH,
    demoCx: frameLeft + frameW / 2,
    // Header hanya di atas, jadi pusat area demo lebih rendah dari pusat jendela.
    demoCy: frameTop + LIVE_BORDER_TOTAL / 2 + header + demoH / 2,
    frameLeft,
    frameTop,
    frameW,
    frameH,
  };
}

export function spiralLiveReservesSidePanel(input: {
  compact: boolean;
  hasDetails: boolean;
  viewportW: number;
}): boolean {
  return !input.compact && input.hasDetails && input.viewportW >= 960;
}
