/** Fingers instead of a mouse. Decides which instructions the world shows. */
export const isTouch = () => window.matchMedia('(pointer: coarse)').matches;
