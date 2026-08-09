import React from 'react'
import { useCartStore } from '../store/useCartStore';

const Cart = () => {
    const cart = useCartStore((s) => s.cart);
    const removeFromCart = useCartStore((s) => s.removeFromCart);
  return (
    <div>
        <div>
            <h2>Your cart</h2>
            {cart?.length === 0 && <p>Cart is empty</p>}
            {cart?.map((item) => (
                <div key={item.id}>
                    <h3>{item.name}</h3>
                    <p>{item.price}</p>
                    <button onClick={() => removeFromCart(item.id)}>Remove From cart</button>
                </div>
            ))}
        </div>
    </div>
  )
}

export default Cart