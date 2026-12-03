/**
 * Scanlines, film grain and vignette over the whole store. Purely decorative:
 * it ignores the pointer, is hidden from assistive tech, and is kept light
 * enough that text contrast stays above WCAG AA. Grain stops moving under
 * prefers-reduced-motion (see globals.css).
 */
export function Effects() {
  return (
    <div className="fx-layer" aria-hidden="true">
      <div className="fx-vignette" />
      <div className="fx-noise" />
      <div className="fx-scanlines" />
    </div>
  );
}
