document.addEventListener('DOMContentLoaded', () => {
    initializeFeaturedCarousel();
});

function initializeFeaturedCarousel() {
    const track = document.getElementById('featured-track');
    const previous = document.getElementById('btn-carousel-prev');
    const next = document.getElementById('btn-carousel-next');
    if (!track || !previous || !next) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    function getScrollStep() {
        const firstCard = track.firstElementChild;
        if (!firstCard) return Math.max(track.clientWidth * 0.8, 1);
        const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
        return firstCard.getBoundingClientRect().width + gap;
    }

    function updateControls() {
        const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
        previous.setAttribute('aria-disabled', String(track.scrollLeft <= 1));
        next.setAttribute('aria-disabled', String(track.scrollLeft >= maxScroll - 1));
    }

    function scroll(direction) {
        const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
        const atBoundary = direction < 0 ? track.scrollLeft <= 1 : track.scrollLeft >= maxScroll - 1;
        if (atBoundary) return;
        track.scrollBy({
            left: direction * getScrollStep(),
            behavior: reducedMotion.matches ? 'auto' : 'smooth',
        });
    }

    previous.addEventListener('click', () => scroll(-1));
    next.addEventListener('click', () => scroll(1));
    track.addEventListener('scroll', updateControls, { passive: true });
    window.addEventListener('resize', updateControls);
    updateControls();
}
