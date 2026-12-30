import { FormComponentsDemo } from "~/components/pages/dev/design/form-components-demo"
import { StructureComponentsDemo } from "~/components/pages/dev/design/structure-components-demo"
import { ThemePanels } from "~/components/pages/dev/design/theme-panels"
import { useRootData } from "~/lib/hooks/use-root-data"

export function meta() {
  return [{ title: "Sistema de design" }]
}

/** Internal page with every component of the new design (WEB-136). */
export default function DesignPage() {
  const { newDesign, siteSettings } = useRootData()

  if (!newDesign) {
    return (
      <main className="mx-auto flex max-w-3xl flex-col gap-4 p-6">
        <h1 className="text-2xl font-bold">Sistema de design</h1>
        <p>
          Esta página mostra os componentes do design novo, que só aparecem com
          a chave ligada.{" "}
          <a className="font-bold underline" href="?new_design=true">
            Ligar o design novo
          </a>
        </p>
      </main>
    )
  }

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-section px-4 py-section">
      <header className="flex flex-col gap-2">
        <h1>Sistema de design</h1>
        <p className="text-soft">
          Cada componente nos dois temas. Passe o mouse, clique e use só o
          teclado (Tab, setas, Espaço) para ver os outros estados.
        </p>
      </header>
      <ThemePanels title="Formulários">
        {(portalContainer) => (
          <FormComponentsDemo portalContainer={portalContainer} />
        )}
      </ThemePanels>
      <ThemePanels title="Estrutura">
        {(portalContainer) => (
          <StructureComponentsDemo
            portalContainer={portalContainer}
            siteSettings={siteSettings}
          />
        )}
      </ThemePanels>
    </main>
  )
}
