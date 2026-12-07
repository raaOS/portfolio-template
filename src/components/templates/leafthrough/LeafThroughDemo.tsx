'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Code2, Github, Leaf, SlidersHorizontal, X } from 'lucide-react';
import {
  LeafThrough,
  type LeafThroughHandle,
  type LeafThroughOptions,
  type PageChangeDetail,
} from 'leafthrough/react';
import { LEAFTHROUGH_PAGES } from './artwork';
import './leafthrough.css';

type ReaderLayout = 'auto' | 'spread' | 'single';
type ReaderPaper = 'on' | 'off';
type ReaderMotion = 'auto' | 'true' | 'false';
type ReaderInteraction = 'focused' | 'global' | 'false';

export default function LeafThroughDemo() {
  const readerRef = useRef<LeafThroughHandle>(null);
  const [view, setView] = useState({ page: 0, pages: [] as number[], count: LEAFTHROUGH_PAGES.length });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [layout, setLayout] = useState<ReaderLayout>('auto');
  const [paper, setPaper] = useState<ReaderPaper>('on');
  const [motion, setMotion] = useState<ReaderMotion>('auto');
  const [interaction, setInteraction] = useState<ReaderInteraction>('focused');
  const [aspect, setAspect] = useState(1.377);
  const [preload, setPreload] = useState(6);
  const [lighting, setLighting] = useState(2048);
  const [codeOpen, setCodeOpen] = useState(false);
  const [tipsVisible, setTipsVisible] = useState(true);

  const onPageChange = useCallback(
    (detail: PageChangeDetail) => setView({ page: detail.page, pages: detail.visiblePages, count: detail.pageCount }),
    [],
  );
  const update = (options: Partial<LeafThroughOptions>) => readerRef.current?.instance?.update(options);

  useEffect(() => {
    if (!settingsOpen && !codeOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (codeOpen) {
        setCodeOpen(false);
      } else if (settingsOpen) {
        setSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [codeOpen, settingsOpen]);

  const firstPage = view.pages.length ? view.pages[0] + 1 : view.page + 1;
  const lastPage = view.pages.length ? view.pages[view.pages.length - 1] + 1 : firstPage;
  const pageLabel = firstPage === lastPage ? `${firstPage} / ${view.count}` : `${firstPage}–${lastPage} / ${view.count}`;
  const atStart = view.page <= 0;
  const atEnd = lastPage >= view.count;
  const showTips = tipsVisible && !settingsOpen && view.page === 0;

  return (
    <main className="leafthrough-demo">
      <header className="leafthrough-header">
        <a className="leafthrough-brand" href="/preview/leafthrough" aria-label="LeafThrough home">
          <span className="leafthrough-mark"><Leaf size={20} strokeWidth={2.3} /></span>
          <strong>LeafThrough</strong>
        </a>
        <nav className="leafthrough-frameworks" aria-label="Framework examples">
          <a className="is-active" href="#reader">Vanilla</a>
          <a href="#reader">React</a>
          <a href="#reader">Vue</a>
          <a href="#reader">Svelte</a>
          <a href="#reader">Web Component</a>
          <a href="#reader">three.js</a>
        </nav>
        <div className="leafthrough-header-actions">
          <a className="leafthrough-utility" href="https://github.com/dmtrbrl/leafthrough" target="_blank" rel="noreferrer">
            <Github size={16} /><span>GitHub</span>
          </a>
          <button className="leafthrough-utility" type="button" onClick={() => setCodeOpen(true)}>
            <Code2 size={16} /><span>View code</span>
          </button>
          <button
            className="leafthrough-utility"
            type="button"
            aria-expanded={settingsOpen}
            onClick={() => setSettingsOpen((open) => !open)}
          >
            <SlidersHorizontal size={16} /><span>{settingsOpen ? 'View preview' : 'Customize'}</span>
          </button>
        </div>
      </header>

      <div className={`leafthrough-workspace${settingsOpen ? ' has-settings' : ''}`}>
        <section className="leafthrough-stage" id="reader" aria-label="LeafThrough / Issue 01">
            <div className="leafthrough-reader-wrap">
              <LeafThrough
                ref={readerRef}
                className="leafthrough-reader"
                pages={LEAFTHROUGH_PAGES}
                label="LeafThrough / Issue 01"
                layout={layout}
                pageAspect={aspect}
                preload={preload}
                paper={{ grain: paper === 'on', backColor: '#fcfcf9', wrinkles: paper === 'on' ? 1 : 0, bulge: paper === 'on' ? 1 : 0 }}
                lighting={{ shadowMapSize: lighting, shadows: true, floorShadow: 0.15 }}
                motion={{ reducedMotion: motion === 'auto' ? 'auto' : motion === 'true' }}
                interaction={{ keyboard: interaction === 'focused' ? true : interaction === 'global' ? 'global' : false }}
                onPageChange={onPageChange}
                onError={(error, pageIndex) => console.error('[LeafThrough demo] Page failed:', pageIndex, error)}
                style={{ height: 'min(72vh, 690px)', minHeight: 330, width: '100%' }}
              />
            </div>
            <div className="leafthrough-navigation" aria-label="Magazine controls">
              <button type="button" aria-label="Previous pages" onClick={() => readerRef.current?.prev()} disabled={atStart}>
                <ArrowLeft size={18} />
              </button>
              <span aria-live="polite">{pageLabel}</span>
              <button type="button" aria-label="Next pages" onClick={() => readerRef.current?.next()} disabled={atEnd}>
                <ArrowRight size={18} />
              </button>
            </div>
            {showTips && (
              <aside className="leafthrough-tips">
                <button type="button" className="leafthrough-dismiss" aria-label="Dismiss tips" onClick={() => setTipsVisible(false)}>
                  <X size={17} />
                </button>
                <p>Drag a page to turn it, or use the arrows below.</p>
                <p>Press and hold a page to flip through several pages.</p>
                <p>Use View code to copy the React setup.</p>
              </aside>
            )}
          </section>

        {settingsOpen && (
          <>
          <button className="leafthrough-settings-backdrop" type="button" aria-label="View preview" onClick={() => setSettingsOpen(false)} />
          <aside className="leafthrough-settings" aria-label="Reader settings">
            <div className="leafthrough-settings-top">
              <div><span>Reader settings</span><h1>Customize the reader</h1></div>
              <button type="button" aria-label="Close settings" onClick={() => setSettingsOpen(false)}><X size={18} /></button>
            </div>
            <p className="leafthrough-settings-intro">Tune the pages, materials, and motion. Changes update the reader immediately.</p>

            <details open>
              <summary>Content <span>−</span></summary>
              <label>Page count<select value="12" disabled><option value="12">12 (magazine)</option></select></label>
              <label>Page artwork<select value="original" disabled><option value="original">image URLs (issue 01)</option></select></label>
              <label>Starting page<input type="range" min="0" max="11" value={view.page} onChange={(event) => readerRef.current?.goTo(Number(event.target.value))} /><output>{view.page}</output></label>
              <label>Page aspect ratio<input type="range" min="1.1" max="1.6" step="0.01" value={aspect} onChange={(event) => { const value = Number(event.target.value); setAspect(value); update({ pageAspect: value }); }} /><output>{aspect.toFixed(3)}</output></label>
              <label>Preload distance<input type="range" min="1" max="12" value={preload} onChange={(event) => { const value = Number(event.target.value); setPreload(value); update({ preload: value }); }} /><output>{preload}</output></label>
            </details>
            <details open>
              <summary>Reading experience <span>+</span></summary>
              <label>Layout<select value={layout} onChange={(event) => { const value = event.target.value as ReaderLayout; setLayout(value); update({ layout: value }); }}><option value="auto">auto</option><option value="spread">spread</option><option value="single">single</option></select></label>
            </details>
            <details>
              <summary>Paper &amp; print <span>+</span></summary>
              <label>Paper texture<select value={paper} onChange={(event) => { const value = event.target.value as ReaderPaper; setPaper(value); update({ paper: { grain: value === 'on', wrinkles: value === 'on' ? 1 : 0, bulge: value === 'on' ? 1 : 0 } }); }}><option value="on">on</option><option value="off">off</option></select></label>
            </details>
            <details>
              <summary>Lighting &amp; shadows <span>+</span></summary>
              <label>Shadow map<select value={lighting} onChange={(event) => { const value = Number(event.target.value); setLighting(value); update({ lighting: { shadowMapSize: value } }); }}><option value="512">512</option><option value="1024">1024</option><option value="2048">2048</option><option value="4096">4096</option></select></label>
            </details>
            <details>
              <summary>Page motion <span>+</span></summary>
              <label>Reduced motion<select value={motion} onChange={(event) => { const value = event.target.value as ReaderMotion; setMotion(value); update({ motion: { reducedMotion: value === 'auto' ? 'auto' : value === 'true' } }); }}><option value="auto">auto</option><option value="true">true</option><option value="false">false</option></select></label>
            </details>
            <details>
              <summary>Input &amp; interaction <span>+</span></summary>
              <label>Keyboard controls<select value={interaction} onChange={(event) => { const value = event.target.value as ReaderInteraction; setInteraction(value); update({ interaction: { keyboard: value === 'focused' ? true : value === 'global' ? 'global' : false } }); }}><option value="focused">true (on focus)</option><option value="global">global</option><option value="false">false</option></select></label>
            </details>
            <details><summary>Accessibility <span>+</span></summary><p className="leafthrough-note">The reader supports keyboard navigation and a plain-page fallback when WebGL is unavailable.</p></details>
            <details><summary>Developer tools <span>+</span></summary><button className="leafthrough-reset" type="button" onClick={() => { setLayout('auto'); setPaper('on'); setMotion('auto'); setInteraction('focused'); setAspect(1.377); setPreload(6); setLighting(2048); readerRef.current?.goTo(0); readerRef.current?.instance?.setOptions({ pages: LEAFTHROUGH_PAGES, layout: 'auto', pageAspect: 1.377, preload: 6, paper: { grain: true, backColor: '#fcfcf9', wrinkles: 1, bulge: 1 }, lighting: { shadowMapSize: 2048, shadows: true, floorShadow: 0.15 }, motion: { reducedMotion: 'auto' }, interaction: { keyboard: true } }); }}>Reset settings</button></details>
            <p className="leafthrough-attribution">Flipbook powered by <a href="https://github.com/dmtrbrl/leafthrough" target="_blank" rel="noreferrer">LeafThrough</a> · MIT License</p>
          </aside>
          </>
        )}
      </div>

      {codeOpen && (
        <div className="leafthrough-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCodeOpen(false); }}>
          <section className="leafthrough-code-dialog" role="dialog" aria-modal="true" aria-labelledby="leafthrough-code-title">
            <button type="button" aria-label="Close code example" onClick={() => setCodeOpen(false)}><X size={18} /></button>
            <h2 id="leafthrough-code-title">React setup</h2>
            <pre><code>{`import { LeafThrough } from 'leafthrough/react'\n\n<LeafThrough\n  pages={pages}\n  layout="auto"\n  paper={{ grain: true }}\n  interaction={{ keyboard: true }}\n  style={{ height: '72vh' }}\n/>`}</code></pre>
            <p>Example adapted from LeafThrough documentation. Magazine artwork from the LeafThrough demo (MIT).</p>
          </section>
        </div>
      )}
    </main>
  );
}
