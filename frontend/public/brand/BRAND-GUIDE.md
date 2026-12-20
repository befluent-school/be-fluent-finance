# Be Fluent Financeiro — Guia de Marca

## Monograma BF

O logo usa o monograma "BF" — letras B e F lado a lado, com a haste vertical do F
alinhada ao limite direito do B, criando unidade. O B tem dois bowls geometricos
(superior e inferior) com recortes internos. O F tem haste vertical + braco superior
e braco do meio (sem braco inferior, diferenciando do E).

## Arquivos

| Arquivo | Uso |
|---------|-----|
| `logo-symbol.svg` | Monograma BF com gradiente ambar + linha de crescimento verde — uso principal |
| `logo-horizontal.svg` | BF + "Be Fluent FINANCEIRO" para fundo escuro |
| `logo-horizontal-light.svg` | Idem para fundo claro |
| `logo-symbol-light.svg` | BF em ambar escuro para fundo claro |
| `logo-mono-dark.svg` | BF branco para fundos escuros (watermarks, loading) |
| `logo-mono-light.svg` | BF grafite para fundos claros |

Favicon: `src/app/icon.svg` (BF sobre fundo grafite arredondado, auto-detectado pelo Next.js)
Apple Icon: `src/app/apple-icon.tsx` (gerado por code route, 180x180)

## Area de respiro

Minimo: metade da largura do monograma em todos os lados.
Tamanho minimo: simbolo 24px, horizontal 120px largura.

## Cores (design tokens em globals.css)

### Fundos (ink)
- `ink-950` (#0f0e0d) — fundo de pagina
- `ink-900` (#171513) — cards
- `ink-800` (#201d1a) — cards em destaque, header
- `ink-700` (#2b2723) — bordas
- `ink-600` (#3a352f) — hover

### Texto
- `ink-50` (#f3f0e9) — enfase maxima
- `ink-100` (#d8d2c6) — primario
- `ink-300` (#8a8175) — secundario
- `ink-500` (#5c554c) — placeholder

### Acento (ambar)
- `amber-500` (#f0a520) — principal
- `amber-400` (#f6bc4d) — hover
- `amber-300` (#f9cd74) — destaque
- `amber-700` (#b06f0f) — tom escuro do gradiente

### Semanticos (nunca cor sozinha para status)
- Verde `status-paid` (#6fbf94) — somente positivo/pago/crescimento
- Vermelho `status-overdue` (#e08877) — somente negativo/atraso
- Ambar `status-pending` — pendente/aguardando
- Azul `status-info` (#7ba7d1) — informativo/link
- Vermelho vivo `destructive` (#d4453a) — acoes destrutivas (excluir)
- Laranja `warning` (#e8973f) — alerta

Contraste AA: todo texto sobre qualquer fundo deve ter ratio >= 4.5:1.

## Tipografia

- Display: Plus Jakarta Sans (headings) — 600/700/800
- Body: Manrope (texto corrido)
- Numeros monetarios: classe `font-money` (tabular-nums + lining)
- Formato brasileiro: R$ 1.234,56 / 25/12/2026 / 15,3%

## Regras

1. Nunca usar cor sozinha para comunicar status — sempre acompanhar com icone ou texto
2. Verde = positivo, vermelho = negativo — nunca o inverso
3. Azul/roxo somente com significado definido (info, link)
4. Fundo sempre grafite escuro, nunca preto puro (#000)
5. Bee assistente nao pode cobrir tabela nem conteudo, recolhivel no mobile
