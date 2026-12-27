import React, { useEffect, useState } from "react";

import ModalTemplate from "../modal/ModalTemplate";

import "./AuthForm.scss";

interface ILogin {
  isOpen: boolean;
  onClose: () => void;
}

const Login = ({ isOpen, onClose }: ILogin) => {
  const [notice, setNotice] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) setNotice(false);
  }, [isOpen]);

  /* accounts are not implemented yet: the typed values are never read */
  const handleSignIn = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(true);
  };

  return (
    <ModalTemplate label="Login" isOpen={isOpen} onClose={onClose}>
      <div className="login-modal">
        <h2 className="modal-header">LOGIN</h2>
        <form method="post" onSubmit={handleSignIn}>
          <div className="field">
            <label htmlFor="login-email">Email</label>
            <input
              type="email"
              id="login-email"
              name="email"
              autoComplete="username"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="login-password">Password</label>
            <input
              type="password"
              id="login-password"
              name="password"
              autoComplete="current-password"
              required
            />
          </div>
          <button type="submit">Sign in</button>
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

export default Login;
