require("dotenv").config();

const {
  Client, GatewayIntentBits, PermissionFlagsBits, ChannelType,
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder, Events
} = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent]
});

// Controle em memória: para persistência após reinícios, configure um banco de dados futuramente.
const activeTickets = new Map();
const PREFIX = process.env.TICKET_CHANNEL_PREFIX || "ticket";

function slug(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-")
    .replace(/^-|-$/g, "").slice(0, 35) || "usuario";
}

function panelButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("ghost:create").setLabel("Abrir ticket")
      .setEmoji("🎫").setStyle(ButtonStyle.Primary)
  );
}

function closeButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("ghost:close").setLabel("Fechar ticket")
      .setEmoji("🔒").setStyle(ButtonStyle.Danger)
  );
}

async function makeTranscript(channel) {
  const all = [];
  let before;
  for (let page = 0; page < 10; page++) {
    const batch = await channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) });
    if (!batch.size) break;
    all.push(...batch.values());
    before = batch.last().id;
    if (batch.size < 100) break;
  }
  all.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
  const lines = all.map(m => {
    const time = new Date(m.createdTimestamp).toISOString();
    const files = [...m.attachments.values()].map(a => a.url).join(" ");
    return `[${time}] ${m.author.tag}: ${m.content || ""} ${files}`.trim();
  });
  return new AttachmentBuilder(Buffer.from(lines.join("\n") || "Sem mensagens.", "utf8"), {
    name: `ticket-${channel.id}.txt`
  });
}

client.once(Events.ClientReady, ready => {
  console.log(`👻 Ghost Ticket online: ${ready.user.tag}`);
});

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (interaction.isChatInputCommand() && interaction.commandName === "ticket") {
      if (!interaction.inGuild()) {
        return interaction.reply({ content: "Use este comando dentro de um servidor.", ephemeral: true });
      }
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
        return interaction.reply({ content: "Você precisa da permissão Gerenciar servidor.", ephemeral: true });
      }

      const title = interaction.options.getString("nome", true).trim();
      const photo = interaction.options.getAttachment("foto", true);
      if (!photo.contentType?.startsWith("image/")) {
        return interaction.reply({ content: "Envie um arquivo de imagem válido no campo foto.", ephemeral: true });
      }

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle(title)
        .setDescription("Precisa de ajuda? Clique no botão abaixo para abrir um atendimento privado com nossa equipe.")
        .setImage(photo.url)
        .setFooter({ text: "Ghost Ticket • Sistema de atendimento" })
        .setTimestamp();

      await interaction.channel.send({ embeds: [embed], components: [panelButtons()] });
      return interaction.reply({ content: "✅ Seu painel de tickets foi publicado!", ephemeral: true });
    }

    if (!interaction.isButton()) return;

    if (interaction.customId === "ghost:create") {
      if (!interaction.inGuild()) {
        return interaction.reply({ content: "Este botão só funciona em servidores.", ephemeral: true });
      }

      const key = `${interaction.guildId}:${interaction.user.id}`;
      const oldId = activeTickets.get(key);
      if (oldId) {
        const oldChannel = await interaction.guild.channels.fetch(oldId).catch(() => null);
        if (oldChannel) {
          return interaction.reply({ content: `Você já possui um ticket aberto: ${oldChannel}`, ephemeral: true });
        }
        activeTickets.delete(key);
      }

      await interaction.deferReply({ ephemeral: true });

      const overwrites = [
        { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
        { id: interaction.user.id, allow: [
          PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks
        ]},
        { id: client.user.id, allow: [
          PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.AttachFiles
        ]}
      ];

      if (process.env.SUPPORT_ROLE_ID) {
        overwrites.push({
          id: process.env.SUPPORT_ROLE_ID,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory]
        });
      }

      const options = {
        name: `${slug(PREFIX)}-${slug(interaction.user.username)}`.slice(0, 90),
        type: ChannelType.GuildText,
        topic: `Ghost Ticket | Criado por ${interaction.user.tag} | ID: ${interaction.user.id}`,
        permissionOverwrites: overwrites,
        reason: `Ticket aberto por ${interaction.user.tag}`
      };
      if (process.env.TICKET_CATEGORY_ID) options.parent = process.env.TICKET_CATEGORY_ID;

      const channel = await interaction.guild.channels.create(options);
      activeTickets.set(key, channel.id);

      const welcome = new EmbedBuilder()
        .setColor(0x57F287)
        .setTitle("🎫 Atendimento iniciado")
        .setDescription(`Olá, ${interaction.user}! Conte para nossa equipe como podemos ajudar.\n\nUse o botão abaixo quando quiser encerrar este atendimento.`)
        .setFooter({ text: "Ghost Ticket • Seja respeitoso com a equipe" })
        .setTimestamp();

      await channel.send({
        content: `${interaction.user}${process.env.SUPPORT_ROLE_ID ? ` <@&${process.env.SUPPORT_ROLE_ID}>` : ""}`,
        embeds: [welcome],
        components: [closeButtons()]
      });
      return interaction.editReply({ content: `✅ Ticket criado: ${channel}` });
    }

    if (interaction.customId === "ghost:close") {
      const channel = interaction.channel;
      if (!channel || channel.type !== ChannelType.GuildText || !channel.topic?.startsWith("Ghost Ticket |")) {
        return interaction.reply({ content: "Este canal não foi criado pelo Ghost Ticket.", ephemeral: true });
      }

      const ownerId = channel.topic.match(/ID: (\d{15,})/)?.[1];
      const isOwner = ownerId === interaction.user.id;
      const hasStaffRole = Boolean(process.env.SUPPORT_ROLE_ID && interaction.member?.roles?.cache?.has(process.env.SUPPORT_ROLE_ID));
      const isAdmin = interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels);
      if (!isOwner && !hasStaffRole && !isAdmin) {
        return interaction.reply({ content: "Somente quem abriu o ticket ou a equipe pode fechá-lo.", ephemeral: true });
      }

      await interaction.reply({ content: "🔒 Ticket encerrado. O canal será removido em alguns segundos.", ephemeral: true });

      if (process.env.TICKET_LOG_CHANNEL_ID) {
        const logs = await interaction.guild.channels.fetch(process.env.TICKET_LOG_CHANNEL_ID).catch(() => null);
        if (logs?.isTextBased()) {
          try {
            const transcript = await makeTranscript(channel);
            const logEmbed = new EmbedBuilder()
              .setColor(0xED4245)
              .setTitle("Ticket encerrado")
              .addFields(
                { name: "Canal", value: channel.name, inline: true },
                { name: "Fechado por", value: interaction.user.tag, inline: true },
                { name: "ID", value: channel.id }
              ).setTimestamp();
            await logs.send({ embeds: [logEmbed], files: [transcript] });
          } catch (error) {
            console.error("Falha ao salvar transcript:", error);
          }
        }
      }

      if (ownerId) activeTickets.delete(`${interaction.guildId}:${ownerId}`);
      setTimeout(() => channel.delete("Ticket encerrado").catch(console.error), 5000);
    }
  } catch (error) {
    console.error("Erro na interação:", error);
    const response = { content: "❌ Não consegui concluir essa ação. Verifique as permissões do bot e tente novamente.", ephemeral: true };
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp(response).catch(() => {});
    } else {
      await interaction.reply(response).catch(() => {});
    }
  }
});

client.login(process.env.DISCORD_TOKEN).catch(error => {
  console.error("Falha no login. Confira DISCORD_TOKEN.", error);
  process.exit(1);
});
