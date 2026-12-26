require("dotenv").config();
const { REST, Routes, SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");

const commands = [
  new SlashCommandBuilder()
    .setName("ticket")
    .setDescription("Cria um painel de tickets personalizado.")
    .addStringOption(option =>
      option.setName("nome")
        .setDescription("Nome que aparecerá no painel.")
        .setRequired(true)
        .setMaxLength(100)
    )
    .addAttachmentOption(option =>
      option.setName("foto")
        .setDescription("Imagem do painel de tickets.")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .toJSON()
];

async function main() {
  const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;
  if (!DISCORD_TOKEN || !CLIENT_ID) {
    throw new Error("Configure DISCORD_TOKEN e CLIENT_ID no arquivo .env.");
  }
  const rest = new REST({ version: "10" }).setToken(DISCORD_TOKEN);
  const route = GUILD_ID
    ? Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID)
    : Routes.applicationCommands(CLIENT_ID);
  await rest.put(route, { body: commands });
  console.log("Comando /ticket registrado com sucesso.");
}

main().catch(error => {
  console.error("Erro ao registrar comandos:", error);
  process.exit(1);
});
