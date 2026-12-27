import React, { useState } from "react";

/* components */
import Login from "../../auth/Login";
import Register from "../../auth/Register";

/* icons */
import { JoinIcon } from "./icons/JoinIcon";
import { RegisterIcon } from "./icons/RegisterIcon";

import "./ProfileMenu.scss";

const ProfileMenu = () => {
  const [openLogin, setOpenLogin] = useState<boolean>(false);
  const [openRegister, setOpenRegister] = useState<boolean>(false);

  return (
    <div className="profile-menu">
      <div className="login-register">
        <button
          type="button"
          className="action-container unstyled-button login"
          onClick={() => setOpenLogin(true)}
        >
          <span className="action-title">LOGIN</span>
          <JoinIcon />
        </button>
        <button
          type="button"
          className="action-container unstyled-button register"
          onClick={() => setOpenRegister(true)}
        >
          <span className="action-title">REGISTER</span>
          <RegisterIcon />
        </button>
      </div>
      <Login isOpen={openLogin} onClose={() => setOpenLogin(false)} />
      <Register isOpen={openRegister} onClose={() => setOpenRegister(false)} />
    </div>
  );
};

export default ProfileMenu;
