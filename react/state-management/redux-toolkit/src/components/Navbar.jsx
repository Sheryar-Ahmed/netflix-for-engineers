import React from "react";
import { CiShoppingCart } from "react-icons/ci";
import { useSelector } from "react-redux";

const Navbar = () => {
  const cart = useSelector((state) => state.cart.items);

  return (
    <nav style={{display: 'flex', justifyContent: 'space-between', padding: 12, borderBottom: '1px solid #ddd'}}>
      <strong>ShopEasy</strong>
      <span>
        <CiShoppingCart /> {cart?.length}
      </span>
    </nav>
  );
};

export default Navbar;
