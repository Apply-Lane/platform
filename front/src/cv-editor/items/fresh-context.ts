'use client';

import { createContext, useContext } from 'react';

/** Si el elemento se acaba de agregar y todavía no se salió de él: lo que le falta no se marca. */
export const FreshContext = createContext(false);
export const useFresh = () => useContext(FreshContext);
