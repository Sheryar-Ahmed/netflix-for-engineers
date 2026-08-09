import React from "react";
import ProductCard from "./ProductCard";
import { useProduct } from "../hooks/useProduct";

const ProductList = () => {
  const { products, isLoading, error } = useProduct();
  return (
    <div>
      {isLoading && <p>Loading...</p>}
      {products?.length > 0 && products?.map((product) => (
        <ProductCard key={product?.id} product={product} />
      ))}
      {error && <p>{error}</p>}
    </div>
  );
};

export default ProductList;
