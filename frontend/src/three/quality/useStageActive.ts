import { useEffect, useRef, useState, type RefObject } from 'react';

/**
 * True while the element is on screen and the browser tab is in front. 3D scenes use it to
 * stop drawing frames nobody can see, which saves battery and keeps the page responsive.
 */
export function useStageActive<T extends Element>(): { ref: RefObject<T>; active: boolean } {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(() => typeof document === 'undefined' || !document.hidden);

  useEffect(() => {
    const onVisibility = (): void => setTabVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    let observer: IntersectionObserver | null = null;
    const node = ref.current;
    if (node && typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver(
        (entries) => setInView(entries.some((entry) => entry.isIntersecting)),
        { threshold: 0.05 },
      );
      observer.observe(node);
    }
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      observer?.disconnect();
    };
  }, []);

  return { ref, active: inView && tabVisible };
}
