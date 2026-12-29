import { createContext } from 'react';

/** Search fields can use local results while the shared health check is pending. */
export const ServerReady = createContext(true);
