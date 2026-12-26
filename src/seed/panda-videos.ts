// Vídeos que estavam hospedados na Curseduca e foram copiados para o Panda em
// dezembro de 2026: id do vídeo na Curseduca -> id no Panda. Ver ADR-0019.
export const PANDA_VIDEOS: Readonly<Record<string, string>> = {
  // DevQuest 2.0 Back-end/Projeto com Node e PostgreSQL/06 - ESLint - NOVA ATUALIZAÇÃO
  'f5486e98-bb78-4845-9afd-dcb521a85c48': '1d368db0-e6d4-47d6-bf23-72879eef8977',
  // DevQuest 2.0 Back-end/Projeto com Node e PostgreSQL/09 - Atualização de versão do Prisma
  'd2f7a34e-957d-4510-bdeb-a03486807daa': 'dcc95c9c-f4e7-404d-937c-f5cbdca89205',
  // DevQuest 2.0 Back-end/Projeto com Node e PostgreSQL/12 - Models do Prisma - ATUALIZAÇÃO - Leiam a descrição
  '882922b4-c993-453a-93f5-5aa696b4e3e8': 'b35663ee-681c-4c20-bd54-3593138ecf70',
  // DevQuest 2.0 Front-end/Arrays e objetos/01 - Arrays
  'ba8846a9-e79a-4bb5-844c-5f8839b53abb': '0d857ac6-d343-4235-8d2e-99079b8481c0',
  // DevQuest 2.0 Front-end/Arrays e objetos/02 - Objetos
  '24447443-53c7-48c3-bfa6-11c6226e0987': '0141ad9e-c904-4725-8628-783061a68e3b',
  // DevQuest 2.0 Front-end/Arrays e objetos/04 - Usando map, filter e spread operator
  '760cbd6f-d217-440b-acc6-055530e70959': '73dcc250-d3f3-4971-a9fb-ca4514f23787',
  // DevQuest 2.0 Front-end/Arrays e objetos/05 - Find e reduce
  '61b042a5-c1b2-4416-8bee-0dbe1b473da4': '96222f2a-620b-4604-9543-a61f505d7d71',
  // DevQuest 2.0 Front-end/Arrays e objetos/06 - Desestruturação de objetos - extraindo dados facilmente
  'abfd8f99-4606-48c6-af1b-950e0deb21e9': '049287a5-d358-4cdf-8651-b6dbfdd0b75b',
  // DevQuest 2.0 Front-end/Assíncrono e Integração com API e localStorage/01 - APIs e JSON - Como o JavaScript conversa com o mundo
  'a269defd-23b7-451c-84e1-2395b4209aee': '84617b1b-27ee-4988-8959-3dc38489e781',
  // DevQuest 2.0 Front-end/Assíncrono e Integração com API e localStorage/02 - Promises e async-await - Como lidar com código assíncrono no JavaScript
  'ff134708-d490-4fc4-b8ca-1106ddd13e26': 'b2cd4e65-5821-49f3-a9bc-41eb8d2be7c1',
  // DevQuest 2.0 Front-end/Assíncrono e Integração com API e localStorage/03 - Try-Catch - Lidando com erros e carregamento de dados
  '6809ec7c-621b-45a3-9a9a-6d4d9d600a8e': 'ec7d6f97-6d63-4989-bb86-a544d122d2ad',
  // DevQuest 2.0 Front-end/Assíncrono e Integração com API e localStorage/04 - Buscando múltiplos filmes com Promise.all e Promise.allSettled (API Studio Ghibli)
  'ab9f9f2d-3a52-4bae-9005-0a94766cf9c7': '9e7e4f49-14b1-4985-860e-aedec843f638',
  // DevQuest 2.0 Front-end/Assíncrono e Integração com API e localStorage/05 - O que é o localStorage
  'cce51bea-632b-446f-8735-469f6736047b': '54cb961c-79bf-4eb6-8468-9ead93145701',
  // DevQuest 2.0 Front-end/Assíncrono e Integração com API e localStorage/06 - Criando modo escuro com toggle + localStorage
  '72ae90d6-7356-4178-b29e-94a677798044': 'dc1e2d1b-0da7-41d1-a8ac-e9f108d0adb8',
  // DevQuest 2.0 Front-end/DOM e Eventos/01 - Introdução ao DOM e seletores
  '5496b872-2a22-4e6e-a99b-5083fe29c5c9': 'dabfe0fd-b6d2-4daa-a61b-80b8a0935e92',
  // DevQuest 2.0 Front-end/DOM e Eventos/02 - Eventos no JS - clique, input e submit no formulário de busca
  '6b9cb604-f287-4e2f-b81d-39c758ba0ff7': 'c7b9f04f-4213-4010-a5d9-caca30b2d185',
  // DevQuest 2.0 Front-end/DOM e Eventos/03 - Alterando classes e atributos com JS
  '19203cfd-4a3a-4094-93f0-777207943cb7': '8f8857be-69b9-4e68-bf8d-e67863c73c77',
  // DevQuest 2.0 Front-end/DOM e Eventos/04 - Renderizando arrays dinamicamente no DOM
  '1825d38d-a1c6-4f50-8da1-bdf0fcc1ef25': '4d090d3b-1a51-4002-8a5f-e429e3437d44',
  // DevQuest 2.0 Front-end/Fundamentos CSS/01 - DevTools - inspecionando elementos e debug visual
  '435f6702-19af-452d-b4f7-3cfa6103bf15': '381afd31-704a-4693-ae5f-826e99ec1713',
  // DevQuest 2.0 Front-end/Fundamentos CSS/02 - IA no DevTools
  '595d00e2-436b-4380-a78e-cfea99bfa8d9': '4ab513ac-0f6d-4b32-9d99-8fd9c81102e0',
  // DevQuest 2.0 Front-end/Fundamentos CSS/03 - O que é CSS e como conectar ao HTML
  'c4cdab4f-1eb8-4bc1-920e-33b36f9977cd': '2165ef67-0267-44b8-99e5-cfdf8801f1a5',
  // DevQuest 2.0 Front-end/Fundamentos CSS/04 - Display - block, inline, inline-block, none
  '81a6a14a-b3de-44bc-81ef-7d29d9c8ab49': '991b5ffe-b179-4b1b-8aff-e521709827a1',
  // DevQuest 2.0 Front-end/Fundamentos CSS/06 - Seletores, classes e IDs
  'f9e14924-3a08-41c7-935c-b7ecde1787f1': '9bea8fcf-0f5d-4494-97b2-1d6e9e5fd836',
  // DevQuest 2.0 Front-end/Fundamentos CSS/08 - Cores, fontes e estilização de texto
  '0727f215-a5dc-4adf-be2d-bc511f36f11d': '58bf0d8c-cec5-4ba9-9093-c9af45495914',
  // DevQuest 2.0 Front-end/Fundamentos CSS/11 - Box model padding, margin e border
  '1acd5d05-be7f-4e11-a0e2-da836f0d12c7': '926a4f22-6343-41de-a4e8-2b3a50dc10e4',
  // DevQuest 2.0 Front-end/Fundamentos do HTML/01 - O que é HTML e como funciona
  'abe9027b-41ba-4491-880e-361c941fbd02': 'e2d18d81-59a3-4ec9-bc36-de7a0f1d2726',
  // DevQuest 2.0 Front-end/Fundamentos do HTML/02 - Meta tags e favicon
  '9cfb8951-0798-499e-9f92-32b09af15bbe': '4baa630e-7a0f-4382-8be3-26beaec937f3',
  // DevQuest 2.0 Front-end/Fundamentos do HTML/03 - Tags essenciais - headings, parágrafos, listas
  'fa89bf11-1986-4ed1-ae16-96479b095a6a': 'b63c0b3e-eb69-453f-82dd-22fb68d8b037',
  // DevQuest 2.0 Front-end/Fundamentos do HTML/08 - Atributos, links e imagens
  'd1910b67-0866-4871-a4c7-f228accf5952': '24a382dd-8f0c-4ecd-9220-f094332f54cc',
  // DevQuest 2.0 Front-end/Fundamentos do HTML/12 - Comentários
  '5924b631-d53e-4a04-8e9a-af889f7747a2': '67d70ffb-f6e2-4fbf-8a19-86418f2753f3',
  // DevQuest 2.0 Front-end/Fundamentos do HTML/14 - Tabelas em HTML
  '87b73b83-ffe3-48a9-94a4-8e2af125c51b': 'be580d45-2236-45fa-bf0f-e62340ce55b5',
  // DevQuest 2.0 Front-end/Fundamentos do HTML/17 - Semântica no HTML - main, nav, section, header e footer
  'e3939b61-d047-4d70-9588-593591090df0': '5fd42bb9-acf4-4133-a7f5-40532864d884',
  // DevQuest 2.0 Front-end/Fundamentos JavaScript/01 - Variáveis, console e template literal
  '143a30e5-de77-4e9a-a8a1-fffd2b7d3d52': 'eca5fc53-ade6-40f9-a2ab-800e02dcfdeb',
  // DevQuest 2.0 Front-end/Fundamentos JavaScript/03 - Tipos primitivos
  'e94896c6-df6b-4f77-9cb3-bce4a7fc3c85': 'f1b96843-a824-480a-bb0e-da41976f5b26',
  // DevQuest 2.0 Front-end/Fundamentos JavaScript/05 - Operadores lógicos - Parte 1
  '60c22831-40d8-4435-93d4-365d68dbef38': '03892d8f-57cc-4bf1-bc11-d0861b193470',
  // DevQuest 2.0 Front-end/Fundamentos JavaScript/06 - Operadores lógicos - Parte 2
  '0956ef70-abdc-4f0f-a96d-58ce35ccd635': '22ee787a-0c6e-4be3-9592-7574453bfb61',
  // DevQuest 2.0 Front-end/Fundamentos JavaScript/08 - Operadores matemáticos
  '8fe4c572-e0a1-4b9f-94dd-f3728f50e163': '7c13b68b-70c8-458c-9276-12ba4729add6',
  // DevQuest 2.0 Front-end/Fundamentos JavaScript/10 - Condicionais (if else e switch)
  '66bb9e50-52e0-4e69-b182-207eb6681ae5': 'b445b442-f519-450e-8e72-18b274e0ada8',
  // DevQuest 2.0 Front-end/Fundamentos JavaScript/12 - Loops (for, while e do while)
  '67c7d3f1-f7ea-4168-b1ec-00f27ce68828': 'fd8a4f06-e62e-4a35-affd-8d3444dfcdec',
  // DevQuest 2.0 Front-end/Fundamentos JavaScript/14 - Funções - Um dos conceitos mais importantes do JavaScript
  'ecd744f2-1567-4bf7-9827-6c71621695e0': 'b2a84213-79ec-499a-9474-5156adaec364',
  // DevQuest 2.0 Front-end/Fundamentos JavaScript/16 - Funções anônimas e arrow functions
  '7299ef2e-fa4f-4f1c-82d8-d361fd500df4': '0631169d-0544-45ef-8779-9b6ea1ea0c4b',
  // DevQuest 2.0 Front-end/Grid/01 - O que é começando layout com grid
  '81f6d0f1-ff68-45b4-8262-5a53d93328c1': 'b661e2f5-b56f-4d96-a434-00abe326c7c2',
  // DevQuest 2.0 Front-end/Grid/02 - Propriedades grid - grid-template-columns, grid-template-rows, gap
  '237368a7-c0c6-4d7e-a8c8-5d6d857c1823': '1089520d-44f9-4655-a770-2e837708d2b4',
  // DevQuest 2.0 Front-end/Grid/04 - Grid - ocupando espaços
  '6e57d554-04eb-422d-a1df-7b61f4d64063': '60a46ca3-63f6-4a68-9997-5d3d485cea09',
  // DevQuest 2.0 Front-end/Grid/05 - grid area
  '0ef83bdc-8a40-4fae-9e4f-895f1319c401': 'b7d994c3-fa05-4871-8a67-6b3a726423d2',
  // DevQuest 2.0 Front-end/Grid/06 - grid template area
  '75868f00-e9cd-4ffe-bf0a-672549bcdb04': '786f1d79-633b-4d8d-9b0c-84ac221c9716',
  // DevQuest 2.0 Front-end/Grid/08 - grid auto-fill e auto-fit
  'b4457e4c-a2c9-4103-ba7b-02d52f779ae3': '0fe76ca5-aa87-4f93-88ba-c60d8af4bda6',
  // DevQuest 2.0 Front-end/Projeto E-commerce HTML e CSS/01 - Explicação do projeto e Planejameto do projeto com IA
  '4b68e4e6-0625-43ab-b9fd-1a8fccb9f953': 'dda4831d-16b5-49c9-8913-b98b606aff3f',
  // DevQuest 2.0 Front-end/Projeto E-commerce HTML e CSS/02 - Setup do projeto + GitHub
  '9f4162e3-1c71-4ba6-aa0f-82f3680bd125': 'f64b6f22-2225-4fce-a1ba-7155d04fbb99',
  // DevQuest 2.0 Front-end/Projeto E-commerce HTML e CSS/03 - Estrutura base com HTML semântico
  'a0cfe867-fe49-4269-b803-eebf10773bd2': '44a29436-d264-481d-ac72-2cc01fb579d6',
  // DevQuest 2.0 Front-end/Projeto E-commerce HTML e CSS/04 - Estilização inicial com CSS global
  '3c71378e-62a6-44d8-ad6b-0d558dc03210': '086a6aed-fe87-412e-a663-564b2ec9a351',
  // DevQuest 2.0 Front-end/Projeto E-commerce HTML e CSS/05 - Criando o HTML do menu
  '2dee6360-e911-4138-99dc-d356cee898e6': '7a628a72-3e52-489a-8f99-e5a3c26611be',
  // DevQuest 2.0 Front-end/Projeto E-commerce HTML e CSS/06 - Estilizando o menu
  'c0c732fe-0b66-4e09-8bf7-00a3c5abfd5d': '9d448676-217f-44f4-840d-f6804e49f69f',
  // DevQuest 2.0 Front-end/Projeto E-commerce HTML e CSS/07 - Correção do Menu
  '052eb429-4225-4693-864f-2a4256c7b753': '65cdfabe-1206-4b44-aceb-3adda3d242b1',
  // DevQuest 2.0 Front-end/Projeto E-commerce HTML e CSS/08 - Criando Banner-Hero
  '8ded0ee1-6bb0-402a-9eb5-3e87fc7a2fc0': 'eb8a76b3-26ac-4448-bb2d-b5783f5ea05e',
  // DevQuest 2.0 Front-end/Projeto E-commerce HTML e CSS/09 - Layout com Flexbox nos cards
  '91ab24a5-6132-4ae4-9e9f-3d85f17b77f4': 'f49482e2-feca-4966-b5e3-4162680b1a55',
  // DevQuest 2.0 Front-end/Projeto E-commerce HTML e CSS/10 - Galeria com Grid responsivo
  'fc2a0b23-c0d7-4913-8b4a-1bdfdbda3ff9': '306df53e-7e66-40eb-9198-1fabfa70af0e',
  // DevQuest 2.0 Front-end/Projeto E-commerce HTML e CSS/11 - Rodapé
  '54de1e09-3d35-4246-8feb-ed7e1f833545': '6880711c-7f3c-415b-a379-8f92942a082b',
  // DevQuest 2.0 Front-end/Projeto E-commerce HTML e CSS/12 - Responsividade do menu
  '60e1f9e4-2130-46bf-9b98-5676f9f6be9e': 'e3a6c518-634b-46dc-ad38-252ece524dcd',
  // DevQuest 2.0 Front-end/Projeto E-commerce HTML e CSS/13 - Responsividade das demais seções
  '90eb5bfd-4d2e-454c-92f5-bf6b38fa1e82': 'bd1a1696-1701-431f-9acf-ef42c3bba490',
  // DevQuest 2.0 Front-end/Projeto E-commerce HTML e CSS/14 - Deploy no Pages
  '305529c3-86f3-40bf-827a-56706c437d2c': '08a49972-e106-4519-a838-f1f60c054fe1',
  // DevQuest 2.0 Front-end/Projeto pra consolidar o JS/01 - Apresentando o projeto e a estrutura inicial
  '410a57b2-a3c4-4ef5-adb5-15d133093186': '26416f47-5170-43ae-ae37-d17a66c808ac',
  // DevQuest 2.0 Front-end/Projeto pra consolidar o JS/02 - Buscando os dados do usuário pela API do GitHub
  '55cad049-24a9-44e4-90a0-9a9c14cbbac3': '69226001-16ae-4995-bacb-bfcf915ff3d9',
  // DevQuest 2.0 Front-end/Projeto pra consolidar o JS/03 - Renderizando total de seguidores e seguindo e refatoração
  '6724049e-a53c-43f6-92ce-c3fbcc0ab03f': '99045f3e-c2e0-40ac-aba4-3a719ce8321f',
  // DevQuest 2.0 Front-end/Projeto pra consolidar o JS/04 - Buscando os repositórios do usuário pela API do GitHub
  'f01e6712-9431-46b7-86bd-8c91daf9c2fb': 'aacf9cde-0fcc-4cfc-8acc-2d6691820ec9',
  // DevQuest 2.0 Front-end/Projeto pra consolidar o JS/05 - Subindo o projeto para o GitHub Pages
  'd41bf536-8b42-4e54-9510-ac1a65882260': '957ba118-23b2-44dc-8e5d-3680d3b6747f',
  // DevQuest 2.0 Front-end/React Avançado/01 - useEffect
  '3606224b-649c-4081-a65e-677385c2e9c3': 'ca76d491-90c5-4ea4-a7a6-c32bdaa12a3d',
  // DevQuest 2.0 Front-end/React Avançado/03 - Gerenciamento de formulários com Zod
  'c642689c-77d1-4c0d-be75-2922c49803a1': '52c52168-59fa-4a34-8664-f30594b8f959',
  // DevQuest 2.0 Front-end/React Avançado/04 - React Hook Form
  'e10ddf3d-4db6-47b3-be71-5387d7a19c87': '543c0a51-515e-4e05-a592-3af2162c703c',
  // DevQuest 2.0 Front-end/React Avançado/06 - React Router Dom
  'f0ba0d5f-9201-4d6f-ae68-65ff7c51d905': 'a4b10186-c40b-495a-b69a-45df63f73053',
  // DevQuest 2.0 Front-end/React Avançado/07 - useParams
  'dd876078-c95a-40e5-a890-dc06a2ae4306': '85fe75a7-47e2-4884-87f8-6cc0330236a1',
  // DevQuest 2.0 Front-end/React Avançado/08 - Client Side Rendering (CSR)
  'd78c3cb1-2f08-4aee-acbf-bf37d404423b': 'a92c830d-8556-4b55-bb18-dd82123c91c1',
  // DevQuest 2.0 Front-end/React Avançado/09 - Ciclo de Vida no React
  '261898df-0388-4b65-99b8-03619215960c': 'db77a191-f400-4924-ad7d-74bba7840908',
  // DevQuest 2.0 Front-end/React Avançado/10 - Code Splitting, Lazy Loading e Suspense
  '55aa905d-ebbc-4305-a37a-032249fe85c8': 'dc2182c5-0d50-4296-a03b-d155a759f593',
  // DevQuest 2.0 Front-end/React Avançado/11 - TanStack Query - O Jeito Inteligente de Buscar Dados no React
  'bba23826-19ca-4d9e-ae86-6d198c70d0ab': 'b61e4bff-0dac-404b-b10a-2f288fa77261',
  // DevQuest 2.0 Front-end/Responsividade/01 - O que é responsividade
  '4fdaadd4-0c45-40af-bb9e-dc9d5d65ce13': 'b147072c-cfce-4573-a5fd-d53aa4ffe7e0',
  // DevQuest 2.0 Front-end/Responsividade/02 - O que é media query
  '71ee5aac-bf81-4ce4-8056-5772c61a5d45': '4b0b3e3a-3d8a-44ef-a191-35e475bed91e',
  // DevQuest 2.0 Front-end/Terminal, Git, GitHub/01 - Introdução ao Terminal e comandos básicos
  '510f533e-488a-4784-85cc-f7213098e1ec': '79797c70-0582-460f-8fff-3baa8cc0813e',
  // DevQuest 2.0 Front-end/Terminal, Git, GitHub/02 - Introdução Git-GitHub
  '0a536cf4-1a47-43f5-8d92-a5d5ced69793': '76a6eab4-17e2-4669-9db7-4367905ca136',
  // DevQuest 2.0 Front-end/Terminal, Git, GitHub/03 - Configurando git
  'eb7a330f-884a-49ea-ba9b-4ae9807d8f73': '11e15006-5983-4425-934e-f797969129aa',
  // DevQuest 2.0 Front-end/Terminal, Git, GitHub/04 - Estado dos arquivos na prática
  '29e5969b-49aa-40d6-bf1d-337a4051a6d4': '01967987-497a-4816-b521-9579887033cd',
  // DevQuest 2.0 Front-end/Terminal, Git, GitHub/05 - Como gerar token de acesso pessoal no Github
  '2f07845f-d921-4ad6-b73b-174db323032d': 'dbaed1fa-78f3-4178-8a1a-63cc4380bc10',
  // DevQuest 2.0 Front-end/Terminal, Git, GitHub/06 - Git no VS Code
  '4bf83836-647d-41b0-b643-7f3b32e305a7': '8ceae23e-cdb7-4525-bc89-f0ea1b50edc1',
  // DevQuest 2.0 Front-end/Terminal, Git, GitHub/07 - GitHub Pages
  '262c0326-32a4-4017-87e6-90d7d7c98bde': '2578483f-d343-4063-9305-a8a51c5e59a7',
  // Freela com IA/7 Projetos em 7 dias/01 - Ganhando dinheiro com 7 projetos em 7 dias
  '13b972c4-7990-4d13-9f64-593ee03a1d0b': 'a8d0a3b7-3120-4af8-b660-9bcf9a3785b5',
  // Freela com IA/7 Projetos em 7 dias/02 - Criando sites profissionais sem ser designer
  'a89844b4-dbc6-4059-a72b-7a1219880c0a': '13f10e23-a346-43d2-9287-c77e04ad83bd',
  // Freela com IA/7 Projetos em 7 dias/03 - Criando seu primeiro site
  '09875309-53fd-4ed0-a426-5fa9a83bf7e0': '3485e391-89d7-4b5a-b75f-b37d1436b3e3',
  // Freela com IA/7 Projetos em 7 dias/04 - Economizando muita grana com as ferramentas
  '1d148b14-f1c3-4756-bd1e-7c27c027168b': '4f1516f4-f5ae-407b-9f55-88f2fbc7c092',
  // Freela com IA/7 Projetos em 7 dias/05 - Mudando o estilo do site
  '0bc17fd4-3474-48fa-9add-f421ac0befb9': '96b171fc-e4cf-4224-849d-61cf1caaaa4f',
  // Freela com IA/7 Projetos em 7 dias/06 - Fazendo melhorias
  '978a8983-78d4-4082-a4ee-248c1c7ec8b5': '81f81458-4614-46f0-8d9c-c8b36622efaf',
  // Freela com IA/7 Projetos em 7 dias/07 - Hospedando no lovable
  '18aa4368-57b5-4a7b-89c2-b0d4ecc5a367': '377f3557-dfd8-45c2-80c3-136c9b63fa51',
  // Freela com IA/7 Projetos em 7 dias/08 - Usando biblioteca pra alterar icones
  '24188bb0-790a-40b7-9afe-f042d34c3962': '1e11437a-e6f3-494e-a003-61c0f8c9737c',
  // Freela com IA/7 Projetos em 7 dias/09 - Proximos passos e aumentando os ganhos
  '6b983e07-2f18-406d-ae70-26f66dfe6f55': '17f728c2-4c60-46c9-b4d0-6b6182658c85',
  // Primeiros Passos/Comece por aqui/01 - Boas-vindas + Visão Geral AI-Driven-AI First
  'c5b32651-ecb2-4c74-ba92-1bf8865bf814': '9b6770c6-a423-452d-a7cb-37fe66451f13',
  // Primeiros Passos/Comece por aqui/03 - Como usar os devquest agents do Devquest e modo Socrático
  '9dc2b36e-1508-4963-b9bd-18d8ca6d9a62': 'e30ef314-f3d0-40ef-905d-55ec9e7b9f84',
  // Primeiros Passos/Comece por aqui/04 - Conhecendo o VS Code para criação de código
  'cd4f838b-a6c5-4713-858b-e1945b567c8d': '9105b4c3-03da-460d-b9c2-d8d7ca899196',
  // Primeiros Passos/Comece por aqui/08 - Como usar a plataforma de aulas
  '70a8bfef-dece-464e-9ed6-636467d8ca25': '1295bcf1-3d46-4605-a956-211db961d9f1',
  // Primeiros Passos/Comece por aqui/09 - Como usar o Discord
  '6480eb8f-b049-4d4b-aa61-2268dcdc3454': '56948ab1-a24c-44ae-a02a-9f11d918eb85',
  // Projeto Botflix/Projeto/01 - Bootcamp Dia 1
  '4eff5809-7244-4888-ba72-e17d7eb9f8cc': 'df252bfe-3128-4b2e-91f1-ddb0e2432b89',
  // Projeto Fundo Mágico/Projeto/01 - HTML
  '422aa574-0ee0-4944-8c72-1e36073159bb': '5a5c1a97-0a44-491b-a09c-e677c5d2ac79',
  // Projeto Fundo Mágico/Projeto/02 - CSS
  'e4afdb43-872b-4d13-9502-c35cbcd95697': '199333ae-ec28-4e4a-8ca2-caba7f153783',
  // Projeto Fundo Mágico/Projeto/03 - JavaScript
  '1ee62887-6158-4c3b-93d8-4ea259978897': 'c4a2e265-7991-4792-998f-a8f8affdb60d',
  // Projeto Syntax Wear/Integração Frontend e Backend/01 - Como buscar e paginar produtos de forma otimizada
  'a197fe65-3b1c-4f17-b105-19c89d50f50f': 'faa15d78-db12-4fb2-9f12-25c438637ab5',
  // Projeto Syntax Wear/Integração Frontend e Backend/02 - Integrando produtos filtrados por categoria
  'd3c88c3e-4e6e-4eec-b970-f64704e23155': '2640b29f-8bae-4e50-9e92-96082aa6ae33',
  // Projeto Syntax Wear/Integração Frontend e Backend/03 - Criando novo endpoint pra buscar o perfil do usuário (BACKEND)
  '0806f04c-8fb4-452f-9228-0602befc09e8': '9aab1afd-913f-4938-b5f0-ef944b91875a',
  // Projeto Syntax Wear/Integração Frontend e Backend/04 - Autenticação com Cookies no Fastify
  '08673117-0da3-45a7-adc3-db4415dd273f': '78a66126-3c65-431b-9dfc-9a7402895863',
  // Projeto Syntax Wear/Integração Frontend e Backend/05 - Autenticação no React
  'e9d52754-a6f3-46c9-bdcd-968a246b59da': 'b365e6cd-9d23-4688-9819-04311184b67e',
  // Projeto Syntax Wear/Integração Frontend e Backend/06 - Integrando LoginPage com AuthContext
  'ddf1abf5-fa7e-4bbb-92a3-8d9a92ee6d66': 'b0d5272d-9068-4f23-96f2-89908c27806b',
  // Projeto Syntax Wear/Integração Frontend e Backend/07 - Autenticação com Google O’Auth 2.0
  '05c4d7cc-d572-402f-b4f1-8e431c313c48': '47496f66-a695-4615-9e20-b46d56d7b5a6',
  // Projeto Syntax Wear/Integração Frontend e Backend/08 - Criando a funcionalidade de signOut na aplicação
  'e34610b8-192f-4bd6-ac40-e7c68509d0ce': '30492f20-9448-4fb3-afe9-e67680b529c3',
  // Projeto Syntax Wear/Integração Frontend e Backend/09 - Criando a conta do usuário
  '2bbe894a-dae3-4c9b-84cd-23bff62ea5b7': '0d9db952-dae1-4819-8ef1-77d8841a57f6',
  // Projeto Syntax Wear/Integração Frontend e Backend/10 - Buscando dados de um produto
  'bdf822d2-d5cb-430e-8b19-53d86c8eae3c': '7ef4a84e-e989-4849-9c5b-ed90d99dcffa',
};
