import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ReactLenis, useLenis, type LenisRef } from "lenis/react";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger);

function ScrollTriggerSync() {
  useLenis(ScrollTrigger.update);
  return null;
}

/**
 * SmoothScroll
 * Lenis on the document root, driven by the GSAP ticker so ScrollTrigger
 * (used by React Bits ScrollReveal) reads the same frame. Mounted only by
 * public marketing pages; the app shell never smooth-scrolls.
 */
export function SmoothScroll() {
  const lenisRef = useRef<LenisRef>(null);
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (reduce) return;
    function update(time: number) {
      lenisRef.current?.lenis?.raf(time * 1000);
    }
    gsap.ticker.add(update);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(update);
      // Leave the native page clean for the app routes.
      window.scrollTo(0, 0);
    };
  }, [reduce]);

  // Reduced motion: native scrolling only, no Lenis root at all.
  if (reduce) return null;

  return (
    <ReactLenis root ref={lenisRef} options={{ autoRaf: false, anchors: { offset: -72 }, lerp: 0.11 }}>
      <ScrollTriggerSync />
    </ReactLenis>
  );
}
