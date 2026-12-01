import { createElement, type ReactElement, type ReactNode } from "react"
import { ChakraProvider } from "@chakra-ui/react"
import { render, type RenderOptions } from "@testing-library/react"
import { system } from "../system"

/** Renders `ui` inside the app's Chakra system (semantic tokens, recipes), as
 *  main.tsx does. Add a provider here only when a component under test
 *  genuinely needs it. A `.ts` file with `createElement` on purpose: a local
 *  component next to this non-component export trips react-refresh's lint. */
export function renderWithProviders(ui: ReactElement, options?: Omit<RenderOptions, "wrapper">) {
    return render(ui, {
        wrapper: ({ children }: { children: ReactNode }) => createElement(ChakraProvider, { value: system, children }),
        ...options,
    })
}
