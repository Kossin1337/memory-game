import React, { useState } from "react";
import ModalTemplate from "../modal/ModalTemplate";

import "./Register.scss";

interface IRegister {
  isOpen: boolean;
  onClose: () => void;
}

type RegisterFormData = {
  name: string;
  email: string;
  password: string;
};

const Register: React.FC<IRegister> = ({ isOpen, onClose }: IRegister) => {
  const [form, setForm] = useState<RegisterFormData>({
    name: "",
    email: "",
    password: "",
  });
  const [notice, setNotice] = useState<boolean>(false);

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  /* accounts are not implemented yet */
  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setNotice(true);
  };

  return (
    <ModalTemplate label="Register" isOpen={isOpen} onClose={onClose}>
      <div className="register-modal">
        <h2 className="modal-header">REGISTER</h2>
        <form onSubmit={handleFormSubmit}>
          <label>
            Name:
            <input
              type="text"
              name="name"
              value={form.name}
              onChange={handleFormChange}
            />
          </label>
          <br />
          <label>
            Email:
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleFormChange}
            />
          </label>
          <br />
          <label>
            Password:
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={handleFormChange}
            />
          </label>
          <br />
          <button type="submit">Register</button>
        </form>
        <button type="button" className="close-btn" onClick={onClose}>
          EXIT
        </button>
        {notice && <p role="status">Accounts are coming soon.</p>}
      </div>
    </ModalTemplate>
  );
};

export default Register;
