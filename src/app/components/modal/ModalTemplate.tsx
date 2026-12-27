import React, { MouseEvent, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";

import { CloseIcon } from "../game/icons/CloseIcon";
import { backdropVariants, modalVariants } from "../../motion";

import "./ModalTemplate.scss";

interface IModalTemplate {
  children: React.ReactNode;
  label: string;
  isOpen: boolean;
  onClose: () => void;
}

const ModalTemplate = ({ children, label, isOpen, onClose }: IModalTemplate) => {
  const content = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    const opener = document.activeElement as HTMLElement | null;
    content.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
    };
    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("keydown", handleKey);
      opener?.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  /* events bubble through portals, keep the click away from the parents */
  const handleBackdropClick = (e: MouseEvent) => {
    e.stopPropagation();
    onClose();
  };

  return createPortal(
    <motion.div
      className="modal-backdrop"
      variants={backdropVariants}
      initial="hidden"
      animate="visible"
      onClick={handleBackdropClick}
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
        onClick={(e: MouseEvent) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close unstyled-button"
          aria-label="Close"
          onClick={onClose}
        >
          <CloseIcon />
        </button>
        {children}
      </motion.div>
    </motion.div>,
    document.body
  );
};

export default ModalTemplate;
