const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const fs = require('fs');
const path = require('path');

const dataFile = path.join(__dirname, '..', 'ownership_data.json');

function loadOwnershipData() {
    try {
        if (fs.existsSync(dataFile)) {
            const data = fs.readFileSync(dataFile, 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.error('Error loading ownership data:', error);
    }
    return {};
}

function saveOwnershipData(data) {
    try {
        fs.writeFileSync(dataFile, JSON.stringify(data, null, 4));
    } catch (error) {
        console.error('Error saving ownership data:', error);
    }
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('claim')
        .setDescription('Claim another user')
        .addUserOption(option =>
            option.setName('target')
                .setDescription('The user you want to claim')
                .setRequired(true)
        ),
    
    async execute(interaction) {
        const target = interaction.options.getUser('target');
        const ownershipData = loadOwnershipData();
        
        // Validation checks
        if (target.bot) {
            return interaction.reply({ content: '❌ You cannot claim bots!', ephemeral: true });
        }
        
        if (target.id === interaction.user.id) {
            return interaction.reply({ content: '❌ You cannot claim yourself!', ephemeral: true });
        }
        
        // Check if already owned
        if (ownershipData[target.id]) {
            const ownerId = ownershipData[target.id];
            try {
                const ownerUser = await interaction.client.users.fetch(ownerId);
                return interaction.reply({ 
                    content: `❌ ${target.username} is already owned by ${ownerUser.username}!`, 
                    ephemeral: true 
                });
            } catch (error) {
                // Owner user not found, allow re-claiming
                delete ownershipData[target.id];
                saveOwnershipData(ownershipData);
            }
        }
        
        // Create buttons
        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('accept_claim')
                    .setLabel('Accept ✅')
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId('decline_claim')
                    .setLabel('Decline ❌')
                    .setStyle(ButtonStyle.Danger)
            );
        
        // consent request
        const embed = new EmbedBuilder()
            .setColor('#FFA500')
            .setTitle('⛓️ Ownership Claim Request')
            .setDescription(`${target}, **${interaction.user.username}** wants to claim you!\n\nClick a button below to accept or decline.`)
            .setTimestamp();
        
        const message = await interaction.reply({ 
            content: `${target}`,
            embeds: [embed],
            components: [row],
            fetchReply: true 
        });
        
        // button collector
        const filter = (i) => {
            return (i.customId === 'accept_claim' || i.customId === 'decline_claim') && i.user.id === target.id;
        };
        
        const collector = message.createMessageComponentCollector({ filter, time: 60000, max: 1 });
        
        collector.on('collect', async (i) => {
            if (i.customId === 'accept_claim') {
                const updatedData = loadOwnershipData();
                updatedData[target.id] = interaction.user.id;
                saveOwnershipData(updatedData);
                
                await i.update({ 
                    content: `✅ **${interaction.user.username}** now owns **${target.username}**!`,
                    embeds: [],
                    components: []
                });
            } else {
                await i.update({ 
                    content: `❌ **${target.username}** declined the claim.`,
                    embeds: [],
                    components: []
                });
            }
        });
        
        collector.on('end', async (collected) => {
            if (collected.size === 0) {
                try {
                    await interaction.editReply({ 
                        content: '⏰ Claim request timed out.',
                        embeds: [],
                        components: []
                    });
                } catch (error) {
                    console.error('Error editing reply:', error);
                }
            }
        });
    }
};