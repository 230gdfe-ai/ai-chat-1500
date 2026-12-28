import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function QuickReplies({ replies, onSelect, disabled }) {
  const trackRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollButtons = () => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  };

  useEffect(() => {
    updateScrollButtons();
    const timer = window.setTimeout(updateScrollButtons, 50);
    return () => window.clearTimeout(timer);
  }, [replies]);

  if (!replies || replies.length === 0) return null;

  const handleSlide = (direction) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 180, behavior: 'smooth' });
  };

  const handleWheel = (event) => {
    const el = trackRef.current;
    if (!el || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    event.preventDefault();
    el.scrollLeft += event.deltaY;
  };

  return (
    <div className="jivo-quick-replies-slider" aria-label="Быстрые вопросы">
      <button
        type="button"
        className="jivo-slider-btn"
        onClick={() => handleSlide(-1)}
        disabled={!canScrollLeft}
        aria-label="Прокрутить вопросы влево"
      >
        <ChevronLeft size={15} />
      </button>

      <div
        ref={trackRef}
        className="jivo-quick-replies-track"
        onScroll={updateScrollButtons}
        onWheel={handleWheel}
      >
        {replies.map((reply) => (
          <button
            key={reply}
            type="button"
            className="jivo-chip"
            disabled={disabled}
            onClick={() => onSelect(reply)}
          >
            {reply}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="jivo-slider-btn"
        onClick={() => handleSlide(1)}
        disabled={!canScrollRight}
        aria-label="Прокрутить вопросы вправо"
      >
        <ChevronRight size={15} />
      </button>
    </div>
  );
}
