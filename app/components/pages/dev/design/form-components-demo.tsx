import { ArrowRightIcon } from "lucide-react"
import type { ReactNode } from "react"
import { Button } from "~/components/design/button"
import { Checkbox } from "~/components/design/checkbox"
import { RadioGroup } from "~/components/design/radio-group"
import { SelectField } from "~/components/design/select-field"
import { Switch } from "~/components/design/switch"
import { TextField } from "~/components/design/text-field"
import { TextareaField } from "~/components/design/textarea-field"

const cities = [
  { value: "sp", label: "São Paulo" },
  { value: "rj", label: "Rio de Janeiro" },
  { value: "bh", label: "Belo Horizonte" },
  { value: "poa", label: "Porto Alegre", disabled: true },
]

const sources = [
  { value: "instagram", label: "Instagram" },
  { value: "amigues", label: "Amigues" },
  { value: "outro", label: "Outro jeito" },
]

const visits = [
  { value: "sim", label: "Sim, já fui" },
  { value: "nao", label: "Ainda não" },
  { value: "talvez", label: "Não lembro", disabled: true },
]

/** Every form component of the new design, in each state it can show. */
export function FormComponentsDemo({
  portalContainer,
}: {
  portalContainer: HTMLElement | null
}) {
  return (
    <>
      <Group title="Botão">
        <div className="flex flex-wrap gap-3">
          <Button>Enviar candidatura</Button>
          <Button variant="outlined">Voltar</Button>
          <Button variant="outlined" asChild>
            <a href="/eventos">
              Ver eventos <ArrowRightIcon aria-hidden />
            </a>
          </Button>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button disabled>Enviar candidatura</Button>
          <Button variant="outlined" disabled>
            Voltar
          </Button>
        </div>
      </Group>

      <Group title="Campo de texto">
        <TextField label="Nome" placeholder="Como quer ser chamade" />
        <TextField
          label="E-mail"
          type="email"
          hint="Usamos para mandar o ingresso"
          defaultValue="ana@exemplo.com"
        />
        <TextField
          label="Celular"
          type="tel"
          defaultValue="11 9"
          error="Escreva o celular com DDD, como 11 91234-5678"
        />
        <TextField label="CPF" defaultValue="123.456.789-00" disabled />
      </Group>

      <Group title="Texto longo">
        <TextareaField
          label="Conte sobre você"
          hint="Duas ou três frases bastam"
        />
        <TextareaField
          label="Por que quer vir?"
          error="Escreva ao menos uma frase"
        />
      </Group>

      <Group title="Lista de opções">
        <SelectField
          label="Cidade"
          placeholder="Escolha uma cidade"
          options={cities}
          container={portalContainer}
        />
        <SelectField
          label="Cidade do evento"
          options={cities}
          defaultValue="rj"
          container={portalContainer}
        />
        <SelectField
          label="Onde você mora"
          placeholder="Escolha uma cidade"
          options={cities}
          error="Escolha a cidade onde você mora"
          container={portalContainer}
        />
        <SelectField
          label="Cidade de nascimento"
          options={cities}
          defaultValue="bh"
          disabled
          container={portalContainer}
        />
      </Group>

      <Group title="Caixa de marcar">
        <Checkbox label="Quero receber a newsletter" />
        <Checkbox label="Li e aceito as regras" defaultChecked />
        <Checkbox
          label="Tenho 18 anos ou mais"
          error="Marque para continuar: o evento é só para maiores de idade"
        />
        <Checkbox label="Conta verificada" disabled />
        <Checkbox label="E-mail confirmado" defaultChecked disabled />
      </Group>

      <Group title="Opção única">
        <RadioGroup
          label="Você já foi a algum evento?"
          options={visits}
          defaultValue="sim"
        />
        <RadioGroup
          label="Como ficou sabendo?"
          hint="Escolha a principal"
          options={sources}
          error="Escolha uma das opções"
        />
      </Group>

      <Group title="Chave">
        <Switch label="Mostrar meu nome na lista" />
        <Switch
          label="Avisos por WhatsApp"
          hint="Só quando abrir um evento"
          defaultChecked
        />
        <Switch label="Modo de teste" disabled />
        <Switch label="Conta ativa" defaultChecked disabled />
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
