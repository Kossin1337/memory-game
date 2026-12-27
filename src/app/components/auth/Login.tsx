import React, { useState } from "react";

import ModalTemplate from "../modal/ModalTemplate";

import "./Login.scss";

interface ILogin {
  isOpen: boolean;
  onClose: () => void;
}

const Login: React.FC<ILogin> = ({ isOpen, onClose }: ILogin) => {
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [notice, setNotice] = useState<boolean>(false);

  /* accounts are not implemented yet */
  const handleSignIn = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(true);
  };

  return (
    <ModalTemplate label="Login" isOpen={isOpen} onClose={onClose}>
      <div className="login-modal">
        <h2 className="modal-header">LOGIN</h2>
        <form onSubmit={handleSignIn}>
          <div>
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          <button type="submit">Sign in</button>
        </form>
        {notice && <p role="status">Accounts are coming soon.</p>}
        <button type="button" className="close-btn" onClick={onClose}>
          EXIT
        </button>
      </div>
    </ModalTemplate>
  );
};

export default Login;
