import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

/** "Book a slot" button that appears once the booking card is off screen. */
export default function FloatingBook({ onBook }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    // hidden while the booking card or the closing "Book a slot" section is on screen
    const card = document.getElementById('book');
    const end = document.getElementById('play');
    if (!card) return undefined;
    const state = { past: false, end: false };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === card) state.past = !e.isIntersecting && e.boundingClientRect.top < 0;
        else state.end = e.isIntersecting;
      }
      setShow(state.past && !state.end);
    });
    io.observe(card);
    if (end) io.observe(end);
    return () => io.disconnect();
  }, []);
  return (
    <AnimatePresence>
      {show && (
        <motion.button
          type="button"
          onClick={() => onBook()}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          className="btn fixed bottom-4 right-4 z-[60] rounded-full !px-5 shadow-xl shadow-black/50"
        >
          Book a slot
        </motion.button>
      )}
    </AnimatePresence>
  );
}
