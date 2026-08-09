import React from "react";
import { CiShoppingCart } from "react-icons/ci";
import {useCartStore} from '../store/useCartStore'

const Navbar = () => {
  const count  = useCartStore((s) => s.count);
  return (
    <nav style={{display: 'flex', justifyContent: 'space-between', padding: 12, borderBottom: '1px solid #ddd'}}>
      <strong>ShopEasy</strong>
      <span>
        <CiShoppingCart /> {count}
      </span>
    </nav>
  );
};

export default Navbar;
