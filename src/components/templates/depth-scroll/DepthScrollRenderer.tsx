/**
 * Renderer template Depth Scroll Effects.
 *
 * Demo asli (12 variasi dalam satu situs statis) disalin apa adanya ke
 * `public/depth-scroll/` agar seluruh efek scroll/WebGPU berjalan identik
 * dengan sumbernya. Komponen ini hanya membingkai demo tersebut dalam
 * iframe full-viewport; navigasi antarvariasi sudah tersedia di header demo
 * (`index.html` → `index2.html` … `index12.html`).
 */
export default function DepthScrollRenderer() {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: '#000',
        overflow: 'hidden',
      }}
    >
      <iframe
        src="/depth-scroll/index.html"
        title="Depth Scroll Effects — demo 12 variasi"
        style={{
          width: '100%',
          height: '100%',
          border: 0,
          display: 'block',
          background: '#000',
        }}
      />
    </div>
  );
}
