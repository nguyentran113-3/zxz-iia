// bot/index.js — Discord verify bot + HTTP API
// Node 20+, discord.js v14
import {
  Client, GatewayIntentBits, Events, SlashCommandBuilder, REST, Routes,
  ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits
} from 'discord.js';
import express from 'express';
import crypto from 'crypto';

const DISCORD_BOT_TOKEN   = process.env.DISCORD_BOT_TOKEN;
const DISCORD_CLIENT_ID   = process.env.DISCORD_CLIENT_ID;
const BOT_SHARED_SECRET   = process.env.BOT_SHARED_SECRET;
const PORT                = process.env.PORT || 8080;

// state -> { guild_id, user_id, role_id, expires, step1_done }
const states = new Map();
const STATE_TTL = 10 * 60 * 1000;

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of states) if (v.expires < now) states.delete(k);
}, 60_000);

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, async (c) => {
  console.log('[bot] ready as', c.user.tag);
  const rest = new REST({ version: '10' }).setToken(DISCORD_BOT_TOKEN);
  const commands = [new SlashCommandBuilder()
    .setName('verify-setup')
    .setDescription('Đăng bảng xác minh trong kênh này')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addRoleOption(o => o.setName('role').setDescription('Role trao sau khi xác minh').setRequired(true))
    .toJSON()];
  try {
    await rest.put(Routes.applicationCommands(DISCORD_CLIENT_ID), { body: commands });
    console.log('[bot] slash registered');
  } catch (e) { console.error('[bot] register error', e); }
});

client.on(Events.InteractionCreate, async (i) => {
  try {
    if (i.isChatInputCommand() && i.commandName === 'verify-setup') {
      const role = i.options.getRole('role');
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('verify:' + role.id)
          .setLabel('Xác minh')
          .setStyle(ButtonStyle.Success)
          .setEmoji('✅')
      );
      await i.channel.send({
        content: `### 🔐 Xác minh thành viên\nBấm nút bên dưới để xác minh và nhận role <@&${role.id}>`,
        components: [row]
      });
      await i.reply({ content: 'Đã đăng bảng xác minh.', ephemeral: true });
      return;
    }

    if (i.isButton() && i.customId.startsWith('verify:')) {
      const role_id = i.customId.slice('verify:'.length);
      const state = crypto.randomBytes(20).toString('hex');
      states.set(state, {
        guild_id: i.guildId,
        user_id: i.user.id,
        role_id,
        expires: Date.now() + STATE_TTL,
        step1_done: false
      });

      const verify_url = `${process.env.WEB_URL}/verify?state=${state}`;
      await i.reply({
        content:
          `**Bước 1/2 — Mở liên kết xác minh:**\n${verify_url}\n\n` +
          `**Bước 2/2 — Làm theo hướng dẫn trên trang.**\n\n` +
          `_Liên kết có hiệu lực 10 phút. Không chia sẻ cho người khác._`,
        ephemeral: true
      });
      return;
    }
  } catch (e) { console.error('[bot] interaction err', e); }
});

// === HTTP API ===
const app = express();
app.use(express.json({ limit: '5mb' }));

app.get('/health', (_req, res) => res.type('text').send('ok'));

function auth(req, res) {
  if (req.headers['x-bot-secret'] !== BOT_SHARED_SECRET) {
    res.status(403).json({ ok: false, reason: 'forbidden' });
    return false;
  }
  return true;
}

// Web gọi để kiểm tra state còn hợp lệ không + lấy metadata
app.post('/api/verify-check', (req, res) => {
  if (!auth(req, res)) return;
  const { state } = req.body || {};
  const st = states.get(state);
  if (!st) return res.json({ ok: false, reason: 'invalid_state' });
  if (st.expires < Date.now()) { states.delete(state); return res.json({ ok: false, reason: 'expired' }); }
  st.step1_done = true;
  res.json({ ok: true, guild_id: st.guild_id, user_id: st.user_id, role_id: st.role_id });
});

// Web gọi sau khi user hoàn tất bước xác minh thiết bị → grant role
app.post('/api/grant-role', async (req, res) => {
  if (!auth(req, res)) return;
  const { state } = req.body || {};
  const st = states.get(state);
  if (!st) return res.json({ ok: false, reason: 'invalid_state' });
  if (st.expires < Date.now()) { states.delete(state); return res.json({ ok: false, reason: 'expired' }); }
  if (!st.step1_done) return res.json({ ok: false, reason: 'step1_not_done' });

  try {
    const guild = await client.guilds.fetch(st.guild_id);
    const member = await guild.members.fetch(st.user_id);
    await member.roles.add(st.role_id, 'Verification complete');
    states.delete(state);
    res.json({ ok: true });
  } catch (e) {
    console.error('[bot] grant err', e);
    res.json({ ok: false, reason: 'discord_error', detail: String(e.message || e) });
  }
});

app.listen(PORT, () => console.log('[bot] http on', PORT));

client.login(DISCORD_BOT_TOKEN);
