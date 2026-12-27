import React, {
  MouseEvent,
  PointerEvent,
  SyntheticEvent,
  useEffect,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";

import { CloseIcon } from "../game/icons/CloseIcon";
import { backdropVariants, modalVariants } from "../../motion";
import { useDialog } from "./useDialog";

import "./ModalTemplate.scss";

interface IModalTemplate {
  children: React.ReactNode;
  label: string;
  isOpen: boolean;
  onClose: () => void;
}

/* a finger or mouse that travels further than this is a drag, not a tap */
const TAP_SLOP = 10;

/* events bubble through portals, keep them away from the parents (e.g. a drawer) */
const stop = (e: SyntheticEvent) => e.stopPropagation();

const ModalTemplate = ({ children, label, isOpen, onClose }: IModalTemplate) => {
  const { backdrop, content, body } = useDialog(isOpen, onClose);
  const press = useRef<{ x: number; y: number } | null>(null);
  const tapped = useRef(false);

  useEffect(() => {
    press.current = null;
    tapped.current = false;
  }, [isOpen]);

  if (!isOpen) return null;

  /* closing takes a press and a release on the backdrop itself */
  const handlePointerDown = (e: PointerEvent) => {
    e.stopPropagation();
    tapped.current = false;
    press.current =
      e.target === e.currentTarget && e.button === 0
        ? { x: e.clientX, y: e.clientY }
        : null;
  };

  const handlePointerUp = (e: PointerEvent) => {
    e.stopPropagation();
    const start = press.current;
    press.current = null;
    tapped.current =
      start !== null &&
      e.target === e.currentTarget &&
      Math.hypot(e.clientX - start.x, e.clientY - start.y) <= TAP_SLOP;
  };

  const handleBackdropClick = (e: MouseEvent) => {
    e.stopPropagation();
    if (tapped.current && e.target === e.currentTarget) onClose();
    tapped.current = false;
  };

  return createPortal(
    <motion.div
      ref={backdrop}
      className="modal-backdrop"
      variants={backdropVariants}
      initial="hidden"
      animate="visible"
      onClick={handleBackdropClick}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerMove={stop}
      onTouchStart={stop}
      onTouchMove={stop}
      onTouchEnd={stop}
      onKeyDown={stop}
    >
      <motion.div
        ref={content}
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        variants={modalVariants}
        initial="hidden"
        animate="visible"
      >
        <button
          type="button"
          className="modal-close unstyled-button"
          aria-label="Close"
          onClick={onClose}
        >
          <CloseIcon />
        </button>
        <div ref={body} className="modal-body">
          {children}
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
};

export default ModalTemplate;
