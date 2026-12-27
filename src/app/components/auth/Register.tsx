import React, { useEffect, useState } from "react";

import ModalTemplate from "../modal/ModalTemplate";

import "./AuthForm.scss";

interface IRegister {
  isOpen: boolean;
  onClose: () => void;
}

const Register = ({ isOpen, onClose }: IRegister) => {
  const [notice, setNotice] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) setNotice(false);
  }, [isOpen]);

  /* accounts are not implemented yet: the typed values are never read */
  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(true);
  };

  return (
    <ModalTemplate label="Register" isOpen={isOpen} onClose={onClose}>
      <div className="register-modal">
        <h2 className="modal-header">REGISTER</h2>
        <form method="post" onSubmit={handleFormSubmit}>
          <div className="field">
            <label htmlFor="register-name">Name</label>
            <input
              type="text"
              id="register-name"
              name="name"
              autoComplete="name"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="register-email">Email</label>
            <input
              type="email"
              id="register-email"
              name="email"
              autoComplete="email"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="register-password">Password</label>
            <input
              type="password"
              id="register-password"
              name="password"
              autoComplete="new-password"
              required
            />
          </div>
          <button type="submit">Register</button>
        </form>
        {notice && (
          <p className="notice" role="status">
            Accounts are coming soon.
          </p>
        )}
        <button type="button" className="close-btn" onClick={onClose}>
          EXIT
        </button>
      </div>
    </ModalTemplate>
  );
};

export default Register;
