import { useState, useEffect } from "react";

const QUERY = "(min-width: 1000px)";

/* True on computer-sized windows. Phones (also sideways) and upright tablets stay false and
   keep the original single-column screens. Keep in sync with the media query in index.css. */
export function useIsDesktop() {
  const [is, setIs] = useState(() => window.matchMedia(QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const on = () => setIs(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return is;
}
