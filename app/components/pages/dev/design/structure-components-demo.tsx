import { CalendarIcon, EllipsisIcon, LogOutIcon, TicketIcon } from "lucide-react"
import { type ReactNode, useId, useState } from "react"
import { toast } from "sonner"
import type { SiteSettings } from "~/business/cms/site-settings.schema"
import { Button } from "~/components/design/button"
import { Card } from "~/components/design/card"
import { ConfirmDialog } from "~/components/design/confirm-dialog"
import { Dialog, DialogContent, DialogTrigger } from "~/components/design/dialog"
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "~/components/design/menu"
import { Tabs } from "~/components/design/tabs"
import { Toaster } from "~/components/design/toaster"
import { NewDesignFooter } from "~/components/organisms/footer/new-design-footer"

/**
 * Every structure component of the new design (WEB-142). Each panel has its
 * own Toaster, so a notice opens in that panel's theme.
 */
export function StructureComponentsDemo({
  portalContainer,
  siteSettings,
}: {
  portalContainer: HTMLElement | null
  siteSettings?: SiteSettings | null
}) {
  const toasterId = useId()
  const [lastAction, setLastAction] = useState<string | null>(null)

  return (
    <>
      <Group title="Card">
        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="flex flex-col gap-2">
            <h4 className="font-dm text-card-title font-black">Preenchido</h4>
            <p>Para passos e grupos calmos, sobre a cor de card.</p>
          </Card>
          <Card variant="outlined" asChild>
            <article className="flex flex-col gap-3">
              <h4 className="font-dm text-card-title font-black">Contornado</h4>
              <p>Para eventos e chamadas, com uma ação.</p>
              <Button className="self-start">Quero ir</Button>
            </article>
          </Card>
        </div>
      </Group>

      <Group title="Diálogo">
        <div className="flex flex-wrap gap-3">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outlined">Ver regras</Button>
            </DialogTrigger>
            <DialogContent
              container={portalContainer}
              title="Regras da festa"
              description="Leia antes de se candidatar."
            >
              <ul className="list-disc pl-5">
                <li>Consentimento sempre, em tudo.</li>
                <li>Celular guardado na pista.</li>
              </ul>
            </DialogContent>
          </Dialog>
          <ConfirmDialog
            container={portalContainer}
            trigger={<Button variant="outlined">Cancelar candidatura</Button>}
            title="Cancelar a candidatura?"
            description="Você pode se candidatar de novo enquanto houver vagas."
            confirmLabel="Sim, cancelar"
            cancelLabel="Manter"
            onConfirm={() => setLastAction("Candidatura cancelada")}
          />
        </div>
      </Group>

      <Group title="Menu">
        <div className="flex flex-wrap items-center gap-3">
          <Menu
            container={portalContainer}
            trigger={
              <Button variant="outlined">
                Opções <EllipsisIcon aria-hidden />
              </Button>
            }
          >
            <MenuLabel>Candidatura</MenuLabel>
            <MenuItem onSelect={() => setLastAction("Ingresso aberto")}>
              <TicketIcon aria-hidden /> Ver ingresso
            </MenuItem>
            <MenuItem onSelect={() => setLastAction("Agenda aberta")}>
              <CalendarIcon aria-hidden /> Pôr na agenda
            </MenuItem>
            <MenuItem disabled>Trocar de lote</MenuItem>
            <MenuSeparator />
            <MenuItem onSelect={() => setLastAction("Saiu")}>
              <LogOutIcon aria-hidden /> Sair
            </MenuItem>
          </Menu>
          <p aria-live="polite" className="text-soft">
            {lastAction ?? "Nenhuma ação ainda"}
          </p>
        </div>
      </Group>

      <Group title="Abas">
        <Tabs
          label="Eventos"
          tabs={[
            {
              value: "proximos",
              label: "Próximos",
              content: <p>Festa de verão, 18 de janeiro.</p>,
            },
            {
              value: "passados",
              label: "Passados",
              content: <p>Festa de inverno, 20 de julho.</p>,
            },
            {
              value: "rascunhos",
              label: "Rascunhos",
              content: <p>Nada por aqui.</p>,
              disabled: true,
            },
          ]}
        />
      </Group>

      <Group title="Aviso">
        <div className="flex flex-wrap gap-3">
          <Button
            variant="outlined"
            onClick={() =>
              toast.success("Candidatura enviada", {
                toasterId,
                description: "Avisamos por e-mail quando sair o resultado.",
              })
            }
          >
            Aviso de sucesso
          </Button>
          <Button
            variant="outlined"
            onClick={() =>
              toast.info("Faltam 3 dias para a festa", { toasterId })
            }
          >
            Aviso de informação
          </Button>
          <Button
            variant="outlined"
            onClick={() =>
              toast.error("Não deu para salvar. Tente de novo.", {
                toasterId,
                closeButton: true,
              })
            }
          >
            Aviso de erro
          </Button>
        </div>
        <Toaster id={toasterId} />
      </Group>

      <Group title="Rodapé">
        <NewDesignFooter
          isThereAnyNews={false}
          siteSettings={siteSettings}
          instagramFallbackUrl="https://instagram.com/positivparty"
          repositoryUrl="https://github.com/angelod1as/positiv"
        />
      </Group>
    </>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <h3>{title}</h3>
      {children}
    </div>
  )
}
