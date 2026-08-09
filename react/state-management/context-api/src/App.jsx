import { useState } from "react";
import Cart from "./components/Cart";
import Navbar from "./components/Navbar";
import ProductList from "./components/ProductList";
import { products } from "./data/products";
import { CartProvider } from "./context/cartContext";

function App() {
  return (
    <>
      <CartProvider>

        <Navbar />
        <ProductList products={products} />
        <Cart />
      </CartProvider>
    </>
  );
}

export default App;

// client state
// two types
// --> local state (dropwon/modal open/close)
// --> global state/shared

// server state (tan stack --> save loading, refetching, caching, etc)
