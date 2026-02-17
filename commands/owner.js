const { SlashCommandBuilder } = require('discord.js');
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

module.exports = {
    data: new SlashCommandBuilder()
        .setName('owner')
        .setDescription('Check who owns a user')
        .addUserOption(option =>
            option.setName('target')
                .setDescription('The user to check (leave empty to check yourself)')
                .setRequired(false)
        ),
    
    async execute(interaction) {
        const target = interaction.options.getUser('target') || interaction.user;
        const ownershipData = loadOwnershipData();
        const ownerId = ownershipData[target.id];
        
        if (ownerId) {
            const ownerUser = await interaction.client.users.fetch(ownerId);
            return interaction.reply({ 
                content: `⛓️ **${target.username}** is owned by **${ownerUser.username}**` 
            });
        } else {
            return interaction.reply({ 
                content: `✅ **${target.username}** is not owned by anyone!` 
            });
        }
    }
};