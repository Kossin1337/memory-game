import { Variants } from "framer-motion";

export const sidebarVariant: Variants = {
  hidden: { opacity: 0, x: "-100%" },
  visible: {
    opacity: 1,
    x: 0,
    transition: { type: "spring", stiffness: 50 },
  },
};

export interface IDeal {
  delay: number;
  /* degrees a card is turned by while it is thrown onto the board */
  spin: number;
}

export const cardVariant: Variants = {
  hidden: { scale: 0.25, opacity: 0 },
  display: ({ delay }: IDeal) => ({
    scale: 1,
    opacity: 1,
    transition: { type: "spring", stiffness: 100, damping: 15, delay },
  }),
};

/* thrown in from above, spinning, and it bounces when it lands */
export const wildCardVariant: Variants = {
  hidden: ({ spin }: IDeal) => ({
    scale: 0.1,
    opacity: 0,
    rotate: spin,
    y: -90,
  }),
  display: ({ delay }: IDeal) => ({
    scale: 1,
    opacity: 1,
    rotate: 0,
    y: 0,
    transition: { type: "spring", stiffness: 210, damping: 13, delay },
  }),
};

export const backdropVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { type: "spring", stiffness: 75 } },
};

export const modalVariants: Variants = {
  hidden: { y: "-100vh", opacity: 0 },
  visible: { y: "0vh", opacity: 1 },
};
