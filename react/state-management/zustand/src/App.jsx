import { useState } from "react";
import Cart from "./components/Cart";
import Navbar from "./components/Navbar";
import ProductList from "./components/ProductList";
import { products } from "./data/products";

function App() {
  return (
    <>
        <Navbar />
        <ProductList products={products} />
        <Cart />
    </>
  );
}

export default App;

// client state
// two types
// --> local state (dropwon/modal open/close)
// --> global state/shared

// server state (tan stack --> save loading, refetching, caching, etc)
