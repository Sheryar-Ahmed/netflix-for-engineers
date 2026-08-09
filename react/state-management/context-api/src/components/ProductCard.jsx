import React from "react";
import { useCart } from "../context/cartContext";

const ProductCard = ({ product }) => {
  const { addToCart } = useCart();
  console.log('re render for context api')
  return (
    <div style={{ border: "1px solid #ddd", padding: 12, marginBottom: 12 }}>
      <h3>{product?.name}</h3>
      <p>{product?.price}</p>
      <button onClick={() => addToCart(product)}>Add to Cart</button>
    </div>
  );
};

export default ProductCard;
