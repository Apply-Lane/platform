'use client';

import { createContext, useContext } from 'react';

/** De qué elemento es lo que está adentro: «puesto 2». Lo dicen los botones de una lista dentro de otra. */
export const OwnerContext = createContext<string | undefined>(undefined);
export const useOwner = () => useContext(OwnerContext);
