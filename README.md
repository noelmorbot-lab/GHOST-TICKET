# 👻 Ghost Ticket

Bot de tickets para Discord com painel personalizável, canais privados e transcript.

## Recursos
- `/ticket nome foto`: publica um painel usando o nome e a imagem que você escolher.
- Botão para abrir atendimento privado.
- Um ticket aberto por usuário (controle em memória).
- Cargo de suporte opcional com acesso automático.
- Fechamento por quem abriu o ticket, equipe de suporte ou moderadores.
- Transcript em TXT enviado ao canal de logs, se configurado.

## Requisitos
- Node.js 20+
- Aplicação/bot criado no [Discord Developer Portal](https://discord.com/developers/applications).

## Configuração
1. Clone/baixe este repositório e execute `npm install`.
2. Copie `.env.example` para `.env`.
3. Preencha `DISCORD_TOKEN` e `CLIENT_ID`. Os demais IDs são opcionais:
   - `GUILD_ID`: servidor de teste; faz o comando aparecer mais rápido.
   - `TICKET_CATEGORY_ID`: categoria onde os tickets serão criados.
   - `SUPPORT_ROLE_ID`: cargo que poderá ver e responder aos tickets.
   - `TICKET_LOG_CHANNEL_ID`: canal privado para receber transcripts.
4. Convide o bot com os escopos `bot` e `applications.commands`. Dê permissões para gerenciar canais, ver canais, enviar mensagens, ler histórico e anexar arquivos.
5. Registre o comando com `npm run deploy`.
6. Inicie com `npm start`.

## Uso
No Discord, use `/ticket`, preencha **nome** e anexe uma **foto**. O painel será enviado no canal em que o comando foi executado.

## Importante
- O bot precisa ficar online para responder aos botões.
- Os tickets ativos ficam em memória e o controle de tickets abertos é reiniciado quando o processo reinicia.
- O transcript inclui texto e links de anexos, não baixa os arquivos anexados.
- Nunca publique ou compartilhe seu token. Se ele vazar, gere outro no Developer Portal.
