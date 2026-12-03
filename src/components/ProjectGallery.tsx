'use client';
import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function ProjectGallery({ photos, name }: { photos: string[]; name: string }) {
    const track = useRef<HTMLDivElement>(null);
    const [index, setIndex] = useState(0);
    const images = photos.length ? photos : ['https://images.unsplash.com/photo-1548613053-220d938b8ca7?w=800&q=80'];
    function step(delta: number) {
        const el = track.current;
        if (el) el.scrollTo({ left: (index + delta) * el.clientWidth, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    return <section aria-label={'Fotos de ' + name} className="relative min-w-0 rounded-3xl overflow-hidden shadow-2xl shadow-primary/10 border border-white/10 aspect-[4/3] lg:aspect-auto lg:h-full">
        <div ref={track} data-lenis-prevent-horizontal className="absolute inset-0 flex overflow-x-auto snap-x snap-mandatory overscroll-x-contain [scrollbar-width:none]"
            onScroll={e => { const el = e.currentTarget; if (el.clientWidth) setIndex(Math.max(0, Math.min(images.length - 1, Math.round(el.scrollLeft / el.clientWidth)))); }}>
            {images.map((src, i) => <img key={i} src={src} alt={name + ' — foto ' + (i + 1)} width={1200} height={900}
                loading={i ? 'lazy' : 'eager'} fetchPriority={i ? 'auto' : 'high'} className="w-full h-full shrink-0 snap-start object-cover" />)}
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        {images.length > 1 && <div className="pointer-events-none absolute inset-x-4 bottom-3 flex items-center justify-between text-white">
            <button aria-label="Foto anterior" disabled={index === 0} onClick={() => step(-1)} className="pointer-events-auto grid size-11 place-items-center rounded-full bg-black/65 disabled:opacity-40"><ChevronLeft /></button>
            <span aria-live="polite" className="rounded-full bg-black/65 px-3 py-1 text-sm">{index + 1} de {images.length}</span>
            <button aria-label="Próxima foto" disabled={index === images.length - 1} onClick={() => step(1)} className="pointer-events-auto grid size-11 place-items-center rounded-full bg-black/65 disabled:opacity-40"><ChevronRight /></button>
        </div>}
    </section>;
}