import { useEffect, type RefObject } from 'react';

const ROWS = '[role="tablist"], .overflow-x-auto, .table-wrap, .kd-tabrow, .kt-tabs > div, .kt-slides, .kt-slip';

/**
 * Rows too wide for the screen (tabs, filters, tables): drag them with a mouse as well as a finger,
 * fade the side that has more, and start with the chosen tab in view.
 */
export default function useSlidingRows(ref: RefObject<HTMLElement>, page: string) {
  useEffect(() => {
    const root: HTMLElement | null = ref.current;
    if (!root) return;
    const seen = new WeakMap<Element, Element | null>();
    let frame = 0;

    const slides = (el: Element) => el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX);

    function mark(el: HTMLElement) {
      const left = el.scrollLeft > 4;
      const right = el.scrollLeft < el.scrollWidth - el.clientWidth - 4;
      el.dataset.more = !slides(el) ? '' : left && right ? 'both' : left ? 'left' : right ? 'right' : '';
    }

    function refresh() {
      frame = 0;
      root!.querySelectorAll<HTMLElement>(ROWS).forEach((el) => {
        if (slides(el)) {
          const chosen = el.querySelector<HTMLElement>('[aria-selected="true"], [aria-current="page"], [aria-current="true"], [aria-pressed="true"]');
          if (chosen && seen.get(el) !== chosen) {
            const row = el.getBoundingClientRect();
            const tab = chosen.getBoundingClientRect();
            el.scrollLeft += tab.left + tab.width / 2 - (row.left + row.width / 2);
          }
          seen.set(el, chosen);
        }
        mark(el);
      });
    }
    const queue = () => { if (!frame) frame = requestAnimationFrame(refresh); };

    let row: HTMLElement | null = null;
    let startX = 0;
    let startLeft = 0;
    let dragged = false;

    function down(e: PointerEvent) {
      dragged = false;
      const target = e.target as HTMLElement;
      if (e.pointerType !== 'mouse' || e.button !== 0 || target.closest('input, textarea, select')) return;
      let el = target.closest<HTMLElement>(ROWS);
      while (el && !slides(el)) el = el.parentElement?.closest<HTMLElement>(ROWS) ?? null;
      row = el;
      startX = e.clientX;
      startLeft = el?.scrollLeft ?? 0;
    }
    function move(e: PointerEvent) {
      if (!row) return;
      const by = e.clientX - startX;
      if (!dragged && Math.abs(by) < 6) return;
      dragged = true;
      row.dataset.dragging = '';
      window.getSelection()?.removeAllRanges();
      row.scrollLeft = startLeft - by;
    }
    function up() {
      if (row) delete row.dataset.dragging;
      row = null;
    }
    // A drag that ends on a tab must not open it.
    function click(e: MouseEvent) {
      if (!dragged) return;
      dragged = false;
      e.preventDefault();
      e.stopPropagation();
    }
    const scrolled = (e: Event) => { if ((e.target as Element).matches?.(ROWS)) mark(e.target as HTMLElement); };
    const noGhost = (e: DragEvent) => { if (row) e.preventDefault(); };

    const changes = new MutationObserver(queue);
    changes.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected', 'aria-current'] });
    const size = new ResizeObserver(queue);
    size.observe(root);
    root.addEventListener('pointerdown', down);
    root.addEventListener('click', click, true);
    root.addEventListener('scroll', scrolled, true);
    root.addEventListener('dragstart', noGhost);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    queue();

    return () => {
      cancelAnimationFrame(frame);
      changes.disconnect();
      size.disconnect();
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('click', click, true);
      root.removeEventListener('scroll', scrolled, true);
      root.removeEventListener('dragstart', noGhost);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [ref, page]);
}
