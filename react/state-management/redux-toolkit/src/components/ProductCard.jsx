import React from "react";
import { useDispatch } from "react-redux";
import { addItem } from "../store/cartSlice";

const ProductCard = ({ product }) => {
  const dispatch = useDispatch();

  return (
    <div style={{ border: "1px solid #ddd", padding: 12, marginBottom: 12 }}>
      <img
        src={product?.image}
        alt={product?.name}
        style={{ width: 100, height: 100 }}
      />
      <h3>{product?.name}</h3>
      <p>{product?.price}</p>
      <button onClick={() => dispatch(addItem(product))}>Add to Cart</button>
    </div>
  );
};

export default ProductCard;
