import { Variants } from "framer-motion";

export const sidebarVariant: Variants = {
  hidden: { opacity: 0, x: "-100%" },
  visible: {
    opacity: 1,
    x: 0,
    transition: { type: "spring", stiffness: 50 },
  },
};

export const cardVariant: Variants = {
  hidden: { scale: 0.25, opacity: 0 },
  display: (delay: number) => ({
    scale: 1,
    opacity: 1,
    transition: { type: "spring", stiffness: 100, damping: 15, delay },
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
