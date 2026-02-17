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
        .setName('owned')
        .setDescription('List all users owned by someone')
        .addUserOption(option =>
            option.setName('user')
                .setDescription('Check who this user owns (leave empty to check yourself)')
                .setRequired(false)
        ),
    
    async execute(interaction) {
        const targetUser = interaction.options.getUser('user') || interaction.user;
        const ownershipData = loadOwnershipData();
        
        const ownedIds = Object.keys(ownershipData).filter(
            userId => ownershipData[userId] === targetUser.id
        );
        
        if (ownedIds.length > 0) {
            const ownedUsers = await Promise.all(
                ownedIds.map(id => interaction.client.users.fetch(id).catch(() => null))
            );
            
            const usernames = ownedUsers
                .filter(user => user !== null)
                .map(user => `**${user.username}**`)
                .join(', ');
            
            return interaction.reply({ 
                content: `⛓️ **${targetUser.username}** owns: ${usernames}` 
            });
        } else {
            return interaction.reply({ 
                content: `**${targetUser.username}** doesn't own anyone yet!` 
            });
        }
    }
};