require('dotenv').config();
const http = require('http');
const { Client, GatewayIntentBits, EmbedBuilder, Events, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const { processDrawLoop, resetDeck, getDeckSize } = require('./deck_core'); // IMPORT THE BRAIN

// Keep-Alive
const port = process.env.PORT || 3000;
http.createServer((req, res) => { res.writeHead(200); res.end('Alive'); }).listen(port);

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] });

// --- THE ADAPTER (Translates logic to Discord) ---
class DiscordAdapter {
    constructor(channel, author) {
        this.channel = channel;
        this.author = author;
    }

    async pause(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async notify(title, desc, colorName) {
        const colorMap = { RED: 0xe74c3c, BLUE: 0x3498db, GREEN: 0x2ecc71, PURPLE: 0x9b59b6, GOLD: 0xf1c40f, GRAY: 0x95a5a6 };
        const embed = new EmbedBuilder().setTitle(title).setDescription(desc).setColor(colorMap[colorName] || 0x95a5a6);
        await this.channel.send({ embeds: [embed] });
    }

    async showCard(name, info, colorName) {
        const colorMap = { RED: 0xe74c3c, BLUE: 0x3498db, GREEN: 0x2ecc71, PURPLE: 0x9b59b6, GOLD: 0xf1c40f, GRAY: 0x95a5a6 };
        const emojiMap = { Disaster: "💀", Curse: "👹", Legendary: "🌟", Wealth: "💎", Benefit: "🎁", Rare: "✨", Enmity: "⚔️", Alteration: "🌀" };
        
        const embed = new EmbedBuilder()
            .setTitle(`${emojiMap[info.type] || "✨"} ${name} (${info.type})`)
            .setDescription(`**Effect:**\n${info.desc}`)
            .setColor(colorMap[colorName] || 0x95a5a6);
        
        if (info.image) embed.setImage(info.image);
        
        // Return the message object so we can attach buttons to it later if needed
        return await this.channel.send({ embeds: [embed] });
    }

    async askChoice(messageObject, type) {
        let buttons;
        if (type === "JESTER") {
            buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('level').setLabel('Gain 1 Level').setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId('draw').setLabel('Draw 2 More').setStyle(ButtonStyle.Danger)
            );
        } else if (type === "IDIOT") {
            buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('stop').setLabel('Decline & Stop').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('draw').setLabel('Draw 1 More').setStyle(ButtonStyle.Danger)
            );
        }

        // Edit the previous message to add buttons
        await messageObject.edit({ components: [buttons] });

        try {
            const i = await messageObject.awaitMessageComponent({
                filter: (i) => i.user.id === this.author.id,
                time: 60000,
                componentType: ComponentType.Button
            });
            
            // Clear buttons after click
            await i.update({ components: [] }); 
            
            if (i.customId === 'draw') return (type === "JESTER") ? "DRAW_2" : "DRAW_1";
            return "STOP"; // Covers 'level' or 'stop'
        } catch (e) {
            await messageObject.edit({ components: [] });
            return "STOP"; // Default on timeout
        }
    }
}

// --- DISCORD COMMANDS ---
client.on(Events.MessageCreate, async message => {
    if (message.author.bot) return;

    if (message.content === '!shuffle') {
        resetDeck(message.guild.id);
        await message.reply("🔀 Deck shuffled!");
    }
    else if (message.content === '!remaining') {
        await message.reply(`🎴 Cards remaining: **${getDeckSize(message.guild.id)}**`);
    }
    else if (message.content.startsWith('!draw')) {
        const amount = parseInt(message.content.split(' ')[1]) || 1;
        if (amount < 1) return message.reply("Draw at least 1.");
        
        // CREATE THE ADAPTER AND PASS TO CORE
        const adapter = new DiscordAdapter(message.channel, message.author);
        await message.channel.send(`🎴 **${message.author.username}** draws ${amount} cards...`);
        
        await processDrawLoop(adapter, message.guild.id, amount);
    }
});

client.login(process.env.DISCORD_TOKEN);