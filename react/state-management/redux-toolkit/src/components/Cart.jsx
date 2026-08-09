import React from 'react'
import { useDispatch, useSelector } from 'react-redux';
import { removeItem } from '../store/cartSlice';

const Cart = () => {

    const cart = useSelector((state) => state.cart.items);
    const dispatch = useDispatch();

    return (
    <div>
        <div>
            <h2>Your cart</h2>
            {cart?.length === 0 && <p>Cart is empty</p>}
            {cart?.map((item) => (
                <div key={item.id}>
                    <h3>{item.name}</h3>
                    <p>{item.price}</p>
                    <button onClick={() => dispatch(removeItem(item.id))}>Remove From cart</button>
                </div>
            ))}
        </div>
    </div>
  )
}

export default Cart