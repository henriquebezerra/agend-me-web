# CLAUDE.md

Este arquivo fornece orientações ao Claude Code (claude.ai/code) ao trabalhar com este repositório.

@AGENTS.md

## Comandos

```bash
npm run dev          # inicia o servidor de desenvolvimento (Turbopack)
npm run build        # build de produção
npm run lint         # verificação com ESLint
npm run lint:fix     # correção automática com ESLint
npm run type-check   # verificação de tipos TypeScript sem emitir arquivos
npm run format       # Prettier em src/**
```

Testes com **Vitest** — `npx vitest run` (execução única) ou `npx vitest` (watch). Suítes em `src/**/__tests__/`.

## Arquitetura

**Next.js 16 App Router** com três grupos de rotas:
- `src/app/(auth)/` — páginas públicas (login, cadastro, recuperação de senha `/esqueci-senha` e `/redefinir-senha`); o layout envolve o conteúdo em um card gradiente centralizado na tela
- `src/app/(dashboard)/` — páginas protegidas; o layout renderiza `<Header>` + `<main>`
- `src/app/(public)/` — páginas públicas sem autenticação (ex: tela de agendamento `/agendar/[slug]`); herda o root layout (ThemeProvider + I18nProvider) sem Header/Drawer do dashboard

**Proteção de rotas** fica em `src/proxy.ts` (NÃO `middleware.ts` — o Next.js 16 renomeou). Lê o cookie de sessão `agendme_session=1` (`STORAGE_KEYS.SESSION_HINT`) e redireciona requisições não autenticadas para `/login`. Rotas públicas listadas em `publicRoutes` (atualmente: `/login`, `/register`, `/esqueci-senha`, `/redefinir-senha`, `/agendar`) — incluir a rota ao adicionar novas páginas públicas.

**Estado de autenticação** é gerenciado pelo Zustand com `persist` em `src/store/auth.store.ts`. Arquitetura de tokens:
- **Access token** — vive exclusivamente em memória (Zustand). `partialize` remove `token` antes de persistir no localStorage, então o JWT nunca fica gravado em disco.
- **Cookie de sessão** — `agendme_session=1` (`STORAGE_KEYS.SESSION_HINT`), não-HttpOnly. Gravado por `login()`, apagado por `logout()`. É o único sinal que o `proxy.ts` usa para decidir se a rota está autenticada — não carrega o token em si.
- **Refresh token** — exclusivamente via cookie HttpOnly `agendme_refresh` (`Path=/auth`), gerenciado pela API. Nunca aparece no corpo das respostas nem no localStorage.
- **Restauração de sessão** — `AuthProvider` (`src/components/providers/AuthProvider.tsx`) verifica o session hint no boot; se presente, chama `refreshSession()` em `src/lib/api/refresh-session.ts` para restaurar o access token na memória via `POST /auth/refresh`. Essa função implementa single-flight: o interceptor de resposta do Axios também a chama em 401, e as duas promessas compartilham a mesma requisição.
- **Guardas defensivas** — `partialize` filtra `token` e `refreshToken` do localStorage; `AuthProvider` apaga storage antigo que continha esses campos (migração de versão anterior do contrato). Ambas as guardas devem ser preservadas mesmo que o campo `refreshToken` já não exista no tipo `User`.

**Camada de serviços** (`src/services/`) retorna tipos de domínio diretamente — não há envelope de resposta da API. A API envia os dados diretamente em `response.data`. Os serviços mapeiam os nomes dos campos do formulário para os nomes da API (ex: campo `password` → API `senha`).

**Cliente HTTP** é uma instância configurada do Axios em `src/lib/api/axios.ts`. Anexa o token Bearer via interceptor de requisição lendo do estado em memória do Zustand (`useAuthStore.getState().user?.token`). Em caso de 401, tenta renovar via `refreshSession()` (single-flight); se o refresh falhar, chama `forceLogout()` e redireciona para `/login`. O header `X-Requested-With: XMLHttpRequest` é adicionado a todas as requisições (exigido pelo backend para `/auth/refresh` e `/auth/logout`).

**Cliente HTTP público** em `src/lib/api/publicAxios.ts` — instância Axios sem interceptor de Bearer token, para chamadas a endpoints públicos (ex: `booking.service.ts`). Usar sempre que o endpoint não exigir autenticação.

**Componentes** divididos em:
- `src/components/ui/` — primitivos: `Button`, `Card`, `Input`, `Textarea`, `TextareaWithLimit`, `TimeInput`, `Dialog`, `IconButton`, `InputFile`, `EstablishmentCard`, `FloatingActionButton`, `Tabs`, `BusinessHoursCard`, `ScrollableList`, `EmptyState`, `PublicServiceCard`, `ServiceDetailCard`, `ServiceCard`, `ScheduleCalendar`, `CalendarHeader`, `DayStrip`, `TimeStrip`, `BookingIdentificationSheet`, `PasswordStrengthMeter`, `Pagination`, `AppointmentList`, `ThemeToggleButton`
- `src/components/layout/` — `Header`, `Drawer`, `FooterDrawer`, `HeaderMobileProfile`, `BottomTabBar`
- `src/components/providers/` — `ThemeProvider` (next-themes), `I18nProvider`

**Dialog** (`src/components/ui/Dialog.tsx`) renderiza como bottom sheet no mobile e modal centralizado no desktop (breakpoint `sm:`). **Nunca renderizar um Dialog dentro de um componente aninhado em `ScrollableList` ou qualquer container com `overflow-y: auto`** — o `position: fixed` do Dialog conflita com o contexto de empilhamento criado pelo overflow, fazendo o modal não aparecer. Dialogs com formulário devem sempre ser declarados no nível da page. Dialogs de confirmação simples (sem `children`, apenas `onConfirm`) podem ficar no componente filho.

**Tabs** (`src/components/ui/Tabs.tsx`) — compound component: `<Tabs>`, `<TabList>`, `<Tab>`, `<TabPanel>`. Suporta modo não-controlado (`defaultTab`) e modo controlado (`activeTab` + `onTabChange`). `<Tab>` aceita prop `disabled`. Em formulários multi-etapa, usar sempre em modo controlado com a URL como fonte de verdade (ver padrão abaixo).

**BusinessHoursCard** (`src/components/ui/BusinessHoursCard.tsx`) — card de horários de funcionamento por dia da semana. Props: `day: BusinessDay`, `onToggle`, `onAddTurno`, `onRemoveTurno`, `onUpdateTurno`. Limite de 3 turnos por dia (botão "Adicionar turno" some ao atingir o limite).

**Navegação mobile** — visível apenas no mobile (`sm:hidden`), renderizada no `DashboardLayout`:
- `BottomTabBar` — barra fixa no rodapé (`bottom-0`), 3 abas: Home (esquerda), Appointment (centro elevado com círculo flutuante), Profile (direita). O botão Home do `Header` é `hidden sm:flex` — no mobile ele vive aqui.
- `FloatingActionButton` — FAB de 52px fixo em `bottom-20 right-4` (acima do BottomTabBar). Ícone `+` anima para `X` ao abrir; expande ações em stagger com backdrop blur. Ações atuais: Cadastrar Estabelecimento, Cadastrar Serviço. Novos atalhos rápidos devem ser adicionados aqui.
- O `<main>` usa `pb-28 sm:pb-6` para o conteúdo não ficar atrás da barra no mobile.

**Tema** é gerenciado pelo `next-themes` via `ThemeProvider`. O hook `src/hooks/useTheme.ts` encapsula e alterna entre `light → dark → system`. A classe `.dark` é aplicada no `<html>`; persiste no localStorage em `STORAGE_KEYS.THEME`.

**i18n** usa `i18next` + `react-i18next` + `i18next-browser-languagedetector`. Idiomas: `pt-BR` (fallback) e `en-US`, definidos em `src/localization/languages/`. Use `useTranslation()` do react-i18next nos componentes. Não crie mecanismos alternativos de i18n.

**Feature folders** — `src/features/appointments/` define os tipos do dashboard de agendamentos (`AppointmentListItem`, `AppointmentPage`, `AppointmentStatus`, `AppointmentCounters`, `BatchTransitionResult`, `AppointmentListParams`), ativamente usados por `AppointmentList` e `appointmentsService`. `src/features/scheduling/` guarda os tipos do agendamento público (`PublicEstablishment`, `CreateBookingRequest`, etc.). `src/features/clients/` é scaffolding para feature futura.

**Tipos de horário de funcionamento** vivem em `src/types/businessHours.ts`: `Shift` (`horaInicio`, `horaFim`), `BusinessHours` (shape da API — `id: number | null`, `idEstabelecimento`, `diaSemana`, `ativo`, `turnos: Shift[]`), `BusinessDay` (estado local da tela — `id: number | null`, `diaSemana`, `ativo`, `turnos: Shift[]`). `id: null` representa registros ainda não persistidos. Mock padrão dos 7 dias exportado como `DEFAULT_BUSINESS_HOURS` em `src/lib/utils/index.ts` (todos com `id: null`).

**Service de horários** em `src/services/businessHours.service.ts`: `getByEstabelecimento(id)` — GET `/horario-funcionamento/estabelecimento/{id}`; `save(id, horarios)` — POST (criação); `update(id, horarios)` — PUT (edição). A página controla qual chamar via flag `horariosExistentes` (true quando o GET retornou registros). Ao salvar, exibe toast de sucesso e volta para a tela anterior com `router.back()`.

**Edição inline de perfil** em `src/app/(dashboard)/profile/page.tsx`: modo edição ativado pelo botão lápis (canto inferior esquerdo do card), botão Save (disquete, canto inferior direito). Em `handleSave`, o fluxo é **serial e ordenado**:
1. `usuarioService.update` → persiste imediatamente o novo user no store: se retornar `token`, chamar `login(merged)` (Zustand store em memória + session hint cookie); senão `setUser(merged)`
2. `usuarioService.uploadAvatar` (se houver arquivo) → depois `setUser(merged)` com o avatar

O `login`/`setUser` **deve ocorrer antes do `uploadAvatar`** porque o interceptor de request lê o token do estado em memória do Zustand (`useAuthStore.getState().user?.token`) a cada chamada — se o `update` rotacionar o token e ele não for persistido no store antes, o upload dispara com o token antigo e recebe 401. **Não usar `Promise.all`** para `update` + `uploadAvatar` — as requisições precisam ser seriais por essa dependência.

**Slug do estabelecimento** — cada estabelecimento tem um `slug` único e amigável para URL (ex: `salao-amor-proprio`), gerado automaticamente a partir do nome via `generateSlug()` em `src/lib/utils/index.ts`. Regras:
- Gerado no formulário de cadastro com debounce de 600ms para validação de unicidade via `establishmentService.checkSlug(slug, excludeId?)`
- `excludeId` é o ID do estabelecimento em edição — o backend ignora esse registro na verificação de unicidade, permitindo que o prestador salve sem alterar o próprio slug
- O link de agendamento público é `${APP_URL}/agendar/${slug}` e deve ser construído sempre com `APP_URL` (nunca hardcoded)
- O submit do formulário fica desabilitado enquanto o status do slug for `checking` ou `unavailable`

**Tipos de estabelecimento** vivem em `src/types/establishment.ts`: `Address` (`rua`, `bairro`, `numero: number`, `cidade`, `estado`, `complemento?`), `Establishment` (tipo de leitura/resposta da API — `id`, `nome`, `slug?`, `star`, `avatar?`, `endereco: Address`, `uuidStorage?`), `EstablishmentRequest` (payload de criação e edição — apenas campos editáveis, sem `id`/`star`/`avatar`/`uuidStorage`, com `endereco: Address`). `EstablishmentFormData` (inferido via `z.infer` em `src/lib/validations/index.ts`) é o tipo do formulário — estrutura flat com `logradouro`, `numero: string` e `avatar?: File` opcional. O `onSubmit` converte `EstablishmentFormData` → `EstablishmentRequest`: `logradouro → endereco.rua`, `numero: string → parseInt`, `avatar` enviado separadamente via `establishmentService.uploadAvatar`. Os dois tipos têm formas distintas por propósito — não são redundantes.

**Service de agendamento público** em `src/services/booking.service.ts`: `getBySlug(slug)` — GET `/estabelecimento/public/{slug}` via `publicAxios` (sem auth); `create(data)` — POST `/agendamento` via `publicAxios` (sem auth), recebe `CreateBookingRequest`. Tipos em `src/features/scheduling/types/index.ts`: `PublicEstablishment` (id, nome, slug, foto?, endereco?, servicos, horarioFuncionamento), `PublicService` (id, titulo, descricao?, valor, duracaoMinutos), `PublicEstablishmentAddress` (rua, numero, cidade, estado), `CreateBookingRequest` (estabelecimento, servico, nome, contato, observacao?, status, horaInicio, dataAgendamento — **sem `horaFim`**: o backend calcula a partir de `Servico.duracaoMinutos`).

**Tela de agendamento público — fase 1** (`/agendar/[slug]`): exibe cabeçalho do estabelecimento (foto, nome, endereço) e lista de serviços via `PublicServiceCard`. Ao clicar em um serviço, navega para `/agendar/[slug]/servico/[serviceId]`.

**Tela de agendamento público — fase 2 e 3** (`/agendar/[slug]/servico/[serviceId]`): exibe `ServiceDetailCard`, `ScheduleCalendar` e botão "Continuar" (desabilitado até data e hora selecionadas). Ao clicar em "Continuar", abre `BookingIdentificationSheet`. Ao confirmar os dados, abre um `Dialog` de confirmação com resumo (serviço, estabelecimento, data, hora e preço). O clique em "Confirmar" chama `bookingService.create`, exibe toast de sucesso e navega para `/agendar/[slug]`. O campo `whatsapp` do formulário é mapeado para `contato` no payload da API.

**ScheduleCalendar** (`src/components/ui/ScheduleCalendar.tsx`) — compõe `CalendarHeader` + `DayStrip` + `TimeStrip`. Recebe `horarioFuncionamento`, `duracaoMinutos`, `selectedDate`, `selectedTime`, `onSelectDate`, `onSelectTime`. Ao trocar de dia, reseta a hora selecionada. Exibe `EmptyState` se não houver horários configurados ou nenhum dia ativo.

**DayStrip** (`src/components/ui/DayStrip.tsx`) — scroll horizontal de dias do mês corrente. Dias passados e dias sem `horarioFuncionamento` ativo ficam desabilitados (`opacity-40 cursor-not-allowed`). Dia de hoje recebe borda teal. Ao mudar o mês (`currentMonth`), faz `scrollIntoView` no dia de hoje se ele estiver no mês; caso contrário, volta ao início. Usa `Intl.DateTimeFormat` com `i18n.language` para abreviação do dia da semana.

**TimeStrip** (`src/components/ui/TimeStrip.tsx`) — scroll horizontal de horários gerados por `generateTimeSlots`. Slot selecionado em teal. Exibe mensagem de "sem disponibilidade" quando `slots` for vazio.

**`generateTimeSlots`** em `src/lib/utils/scheduleUtils.ts` — gera slots a partir dos turnos do dia da semana correspondente, incrementando `duracaoMinutos` a cada iteração. **Para o dia corrente, filtra automaticamente os slots cujo horário já passou** (compara `current > now.getHours() * 60 + now.getMinutes()`). Para dias futuros, nenhum slot é filtrado. Nunca alterar essa lógica de filtragem no `TimeStrip` ou na page — ela pertence exclusivamente a esta função. Os helpers `timeToMinutes(time)` e `minutesToTime(minutes)` também são exportados por este módulo.

**ServiceDetailCard** (`src/components/ui/ServiceDetailCard.tsx`) — card com título, descrição (opcional), valor formatado em BRL e duração do serviço.

**PublicServiceCard** (`src/components/ui/PublicServiceCard.tsx`) — card clicável de serviço para a tela de listagem. Exibe título, valor em BRL e duração. Recebe `onClick: (service: PublicService) => void`.

**BookingIdentificationSheet** (`src/components/ui/BookingIdentificationSheet.tsx`) — bottom sheet no mobile / modal centralizado no desktop para coleta de nome, WhatsApp e observação (opcional) antes de confirmar o agendamento. Comportamentos:
- Sempre declarado na page (nunca dentro de container com `overflow-y: auto`)
- Persiste `{ nome, whatsapp }` em `STORAGE_KEYS.BOOKING_CLIENT_INFO` (`'agendme_cliente_info'`) via `useLocalStorage` para pré-preenchimento em agendamentos futuros
- Mascara o campo WhatsApp dinamicamente com `maskPhone()` (formato `(DD) DDDDD-DDDD` ou `(DD) DDDD-DDDD`)
- Campo observação oculto por padrão, exibido por toggle
- Fecha com ESC e bloqueia scroll do body enquanto aberto
- Schema Zod criado via factory `createBookingClientSchema(t)` para suportar mensagens i18n

**`useLocalStorage` hook** (`src/hooks/useLocalStorage.ts`) — hook tipado com SSR safety. Retorna `[value, setValue, removeValue]`. Sincroniza entre abas via `StorageEvent`. Usar sempre que precisar de localStorage tipado fora do Zustand.

**Serviço de estabelecimento** em `src/services/servico.service.ts`: todos os endpoints usam `/estabelecimento/{id}/servicos` como base. `getByEstabelecimento(id)` — GET; `create(estabelecimentoId, data)` — POST; `update(estabelecimentoId, id, data)` — PUT `/estabelecimento/{id}/servicos/{idServico}`; `delete(estabelecimentoId, id)` — DELETE `/estabelecimento/{id}/servicos/{idServico}`. O `estabelecimentoId` é sempre o primeiro parâmetro nos métodos que precisam dele.

**ServiceForm** (`src/components/ui/ServiceForm.tsx`) aceita `editMode?: boolean` (muda label do botão para "Salvar alterações") e `initialData?: Partial<ServiceFormData>` (pré-preenche os campos). Usar `key={recurso.id}` ao renderizar em modo edição para garantir remount ao trocar de item. Validações Zod: `z.number()` + `{ valueAsNumber: true }` nos campos numéricos — nunca `z.coerce.number()`.

**Recuperação de senha** — duas rotas no grupo `(auth)`, ambas públicas via `publicAxios` (sem Bearer token):
- `/esqueci-senha` — coleta e-mail, chama `authService.forgotPassword(email)` → POST `/auth/esqueci-senha`. Sempre exibe estado de sucesso ao finalizar, mesmo em erro, para evitar enumeração de e-mails.
- `/redefinir-senha?token=...` — recebe o token por query string, exibe `PasswordStrengthMeter` ao digitar nova senha. Chama `authService.resetPassword(token, novaSenha)` → POST `/auth/redefinir-senha`. Link inválido ou ausente exibe estado de erro com link para `/esqueci-senha`.

**PasswordStrengthMeter** (`src/components/ui/PasswordStrengthMeter.tsx`) — barra de força de senha com checklist dos critérios obrigatórios (mínimo 8 chars, maiúscula, número). Usa `calculatePasswordStrength` de `src/lib/utils/passwordStrength.ts`, que retorna `{ level: 0–4, criteria }`. Tokens CSS `bg-strength-weak/fair/strong/excellent` e `text-strength-*` definidos em `globals.css`.

**Dashboard de agendamentos** (`src/components/ui/AppointmentList.tsx`) — componente autônomo que gerencia listagem, filtros, paginação e transições de status de agendamentos de um estabelecimento. Recebe apenas `estabelecimentoId`. Filtros: status (aba), período (semana atual por padrão, range até 180 dias) e busca textual. Transições individuais (confirmar/concluir/cancelar) e em lote por seleção com checkbox. `appointmentsService` em `src/services/appointments.service.ts` expõe: `list`, `confirmar`, `concluir`, `cancelar`, `confirmarLote`, `concluirLote`, `cancelarLote` e helpers de permissão `canConfirm`/`canComplete`/`canCancel`/`isActionable`. Regras de negócio: `canConfirm` aceita apenas `PENDING`; `canComplete` aceita `PENDING` ou `CONFIRMED`; `canCancel` aceita `PENDING` ou `CONFIRMED`.

**Pagination** (`src/components/ui/Pagination.tsx`) — paginador numérico com elipses. Usa `buildPageWindow(current, total)` de `src/lib/utils/paginationUtils.ts`, que retorna array de números e `'...'` para montar a janela de páginas visíveis.

**Specs** de funcionalidades ficam em `.claude/specs/`. Criar uma spec antes de implementar features complexas.

**Padrão de URL como fonte de verdade em formulários multi-etapa:** a aba ativa e o ID do recurso vivem na URL (`?id=<id>&tab=<tab>`), nunca em `useState`. Após criar um recurso, usar `router.replace` com o novo ID para gravar na URL atomicamente — isso previne duplicação no F5 e habilita a aba seguinte. Em create mode, o submit navega para a próxima aba; em edit mode, o submit exibe o toast e volta para a tela anterior com `router.back()` (aba de horários).

## Convenções principais

- Cor da marca: `#268596` (teal), gradiente: `from-[#268596] to-[#1f6377]`
- URL base da API vem da variável de ambiente `NEXT_PUBLIC_API_URL`; padrão: `http://localhost:8082`
- `src/constants/index.ts` é a fonte única para `ROUTES`, `STORAGE_KEYS`, `APP_NAME`, `APP_URL`, `APPOINTMENT_STATUS` e configurações da API. `APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'` — usar sempre para montar links públicos, nunca hardcodar o host. `STORAGE_KEYS` inclui: `AUTH_TOKEN` (`@agend-me-web:token` — chave do store Zustand no localStorage), `SESSION_HINT` (`agendme_session` — cookie não-HttpOnly de presença de sessão lido pelo proxy), `THEME`, `LANGUAGE` e `BOOKING_CLIENT_INFO` (`'agendme_cliente_info'` — dados do cliente para pré-preenchimento no agendamento público)
- `src/types/index.ts` define `User` e `UserRole` (`'Admin'` — papel único emitido pelo backend no JWT)
- Validações usam schemas Zod em `src/lib/validations/index.ts`, consumidos via `@hookform/resolvers/zod`
- Alias de caminho `@/` aponta para `src/`

**Convenção de CSS / Estilos** — valores brutos de `rgba`/`hsl` e sombras complexas pertencem a tokens CSS (`src/app/globals.css`), nunca como valores arbitrários do Tailwind inline no JSX. Padrão:
1. Adicionar `--nome-token` em `:root` (light) e sobrescrever em `.dark`
2. Expor via utility class em `@layer utilities`
3. Usar a utility class no JSX

Tokens existentes: `--shadow-sm/md/lg`, `--shadow-float`, `--border-float`, `--color-brand`, `--color-brand-hover`. Utilities existentes: `.text-token-*`, `.bg-token-surface-raised`, `.card-floating`, `.btn-brand`.

**`.btn-brand`** é a utility do botão primário da marca (teal). O `<Button variant="primary">` já a usa internamente — nunca passar `bg-[#268596] hover:bg-[#1f6377]` inline. Os tokens `--color-brand` e `--color-brand-hover` **não são sobrescritos no `.dark`** (o botão permanece teal em ambos os modos).

**Arquivos de ambiente:**
- `.env.local` — valores de desenvolvimento local; não commitado no git
- `.env.prod` — template com chaves e valores vazios; serve apenas como referência para configurar as variáveis diretamente na plataforma AWS (EB / ECS / Amplify); não é carregado automaticamente por nenhum runtime
- `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_API_URL` e `NEXT_PUBLIC_APP_NAME` são as três variáveis públicas do projeto

**PWA — Service Worker** (`src/app/sw.ts`, compilado pelo `@serwist/turbopack` via Route Handler em `src/app/serwist/[path]/route.ts`). O SW é servido em `/serwist/sw.js` (sub-caminho para não sombrear rotas de um segmento). Regras de cache:
- **Sempre pela rede (NetworkOnly):** todas as navegações (HTML/RSC). Offline fallback: `/offline` (pré-cacheada).
- **CacheFirst (64 entradas / 30 dias):** somente `/icons/**` e fontes (nunca avatares dinâmicos nem `/_next/image`).
- **Pré-cache:** `_next/static/**` (hashed), `/icons/**`, `/offline` (revisão = hash do commit git).
- **NUNCA cachear:** requisições cross-origin (API), métodos não-GET, rotas autenticadas (`/dashboard`, `/profile`, `/establishment/**`), booking (`/agendar/**`), páginas de auth, payloads RSC (`?_rsc=`), URLs com `?token=`.
- O SW só é registrado em produção (`NODE_ENV === 'production'`). `skipWaiting: false` — o novo SW aguarda aceitação do usuário via banner.
- Componentes PWA: `SerwistRegistrar` (root layout — banner de atualização) e `InstallPrompt` (somente na página `/dashboard`, mobile `< sm`, posição `fixed bottom-20`).
- `esbuild-wasm` (não `esbuild` nativo): vite 5.x declara `esbuild ^0.21.3` como dependência direta, incompatível com o `>=0.25.0` que o `@serwist/turbopack` exige. `esbuild-wasm@^0.25.x` resolve o conflito sem criar nesting desnecessário.
- Ícones gerados com `node scripts/generate-icons.mjs` (requer `sharp`).

**Varredura de código morto** — a cada alteração (feature, correção, refatoração, spec), antes de concluir, identificar e remover o que ficou morto:
- Tipos, interfaces e aliases sem nenhum uso (ex.: tipo de payload antigo após criar um tipo de requisição novo)
- Funções, componentes e hooks sem chamador; imports não usados; constantes órfãs
- Chaves i18n (`pt-BR` e `en-US`) de telas ou mensagens que deixaram de existir
- Testes que testam código removido — remover junto, não deixar quebrando nem comentado
- Código comentado "para depois": remover; o git guarda o histórico

Como verificar: `grep` por cada símbolo removido/renomeado (zero referências = morto), `npm run type-check`, `npm run lint`, suíte Vitest verde. A remoção entra no mesmo commit da alteração. Não remover por precaução sem confirmar — falso positivo quebra funcionalidade. Faxina geral do repositório fora do escopo da alteração requer pedido explícito.

## Código morto — registro da varredura de 21/12/2026

Executada no topo `648d3bc` (branch `dev`). Regressão limpa (type-check, lint, Vitest).

### Removido

| Commit | O que saiu |
|---|---|
| `1211966` | `auth.service.ts`: função `me()` e export de `LoginCredentials` |
| `f70b3d1` | `constants/index.ts`: `APP_VERSION`, constantes de paginação/formatação (`DEFAULT_PAGE`, `DEFAULT_PAGE_SIZE`, `DATE_FORMAT`, `TIME_FORMAT`, `DATETIME_FORMAT`), `STORAGE_KEYS.REFRESH_TOKEN`, `STORAGE_KEYS.USER`, `ROUTES.HOME/SCHEDULING/CLIENTS/SETTINGS/BOOKING`; `types/index.ts`: `PaginatedResponse<T>`, `ApiError`, `SelectOption`, `Status` |
| `78c8943` | `lib/utils/index.ts`: `formatCurrency`, `formatPhone`, `formatCPF`, `truncate`, `getInitials`, `sleep`, `isServer`; `hooks/useAsync.ts`: arquivo completo |
| `4f6fe83` | i18n (`pt-BR.json`, `en.json`): chaves `layout.navAppointments`, `layout.navClients`, `layout.navSettings` |

### Mantido por framework

- **`page.tsx` / `layout.tsx` / `error.tsx`** (todos) — roteamento App Router do Next.js; nenhum arquivo os importa; registrados pelo file system
- **`src/proxy.ts`** — carregado pelo Next.js como edge middleware pelo nome de arquivo convencional, sem `import` explícito no código da aplicação
- **`ROUTES.APPOINTMENTS`** — mantido em `constants`; referenciado por `BottomTabBar.tsx` mesmo sem `page.tsx` em `/dashboard/appointments`; a rota existe como destino de navegação planejada

### Duvidosos

- **`features/appointments/types/index.ts`** (`Appointment`, `Service`, `TimeSlot`) e **`features/clients/types/index.ts`** (`Client`, `ClientListFilters`) — zero importadores. Scaffolding de features futuras (consultas/clientes do lado do prestador). Decisão pendente: manter até a feature ser cancelada explicitamente ou a pasta descartada.

### Áreas varridas sem remoção

Foram olhadas e estavam limpas: horários de funcionamento, serviços, perfil/dashboard, agendamento público, validações Zod, infraestrutura de testes.