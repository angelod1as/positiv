import { createContext, useContext } from "react"

/**
 * The same answer as `useNewDesign()`, handed down by `root.tsx`: whether the
 * visitor's key is on, off in the admin. For the components that also render
 * where there is no router, such as the form runtime in its tests, where it is
 * simply off. Through it every form of the Public Site follows the key without
 * each screen choosing.
 */
export const NewDesignContext = createContext(false)

export const useNewDesignContext = () => useContext(NewDesignContext)
