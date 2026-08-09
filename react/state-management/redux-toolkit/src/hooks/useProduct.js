import { useQuery } from "@tanstack/react-query";
import { fetchProducts } from "../api/products";

export const useProduct = () => {
  const { data, isLoading, error } = useQuery({
    queryKey: ["products"],
    queryFn: fetchProducts,
  });

  return {
    products: data,
    isLoading,
    error,
  };
};
