import { useEffect } from 'react';

export default function usePageScrollbar() {
  useEffect(() => {
    const root = document.documentElement;
    let timer;

    const onScroll = () => {
      root.classList.add('is-scrolling');
      clearTimeout(timer);
      timer = setTimeout(() => root.classList.remove('is-scrolling'), 900);
    };
    const onPointerMove = (event) => {
      const nearEdge = event.pointerType !== 'touch' && event.clientX >= window.innerWidth - 40;
      root.classList.toggle('near-scrollbar', nearEdge);
    };
    const onLeave = () => root.classList.remove('near-scrollbar');

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    root.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      root.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
      root.classList.remove('is-scrolling', 'near-scrollbar');
    };
  }, []);
}
