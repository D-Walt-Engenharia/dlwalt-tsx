'use client';
import { useEffect } from 'react';

export function HomeMotion() {
  useEffect(() => {
    const root = document.getElementById('dwalt-home');
    if (!root || !('IntersectionObserver' in window)) return;
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const animations = new Set<Animation>();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        if (preference.matches || typeof entry.target.animate !== 'function') return;
        const animation = entry.target.animate([
          { opacity: 0, transform: 'translateY(18px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ], { duration: 650, easing: 'cubic-bezier(.2,.65,.3,1)' });
        animations.add(animation);
        animation.onfinish = () => { animations.delete(animation); };
      });
    }, { threshold: 0.12 });
    const stop = () => {
      observer.disconnect();
      animations.forEach(animation => animation.cancel());
      animations.clear();
    };
    const watch = () => {
      stop();
      if (preference.matches) return;
      root.querySelectorAll('section h1, section h2, section h3, section p, [data-home-card]').forEach(element => {
        if (!element.parentElement?.closest('[data-home-card]')) observer.observe(element);
      });
    };
    watch();
    preference.addEventListener('change', watch);
    return () => { stop(); preference.removeEventListener('change', watch); };
  }, []);
  return null;
}
