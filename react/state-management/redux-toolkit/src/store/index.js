import {configureStore} from '@reduxjs/toolkit';
import cartReducer from './cartSlice';

//thunks createasyncthunk

export const store = configureStore({
  reducer: {
    cart: cartReducer,
    // user: userReducer,
  },
});