const { SlashCommandBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

const dataFile = path.join(__dirname, '..', 'ownership_data.json');
const exclusiveFile = path.join(__dirname, '..', 'exclusive_data.json');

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

function loadExclusiveData() {
    try {
        if (fs.existsSync(exclusiveFile)) {
            const data = fs.readFileSync(exclusiveFile, 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.error('Error loading exclusive data:', error);
    }
    return {};
}

function saveExclusiveData(data) {
    try {
        fs.writeFileSync(exclusiveFile, JSON.stringify(data, null, 4));
    } catch (error) {
        console.error('Error saving exclusive data:', error);
    }
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('release')
        .setDescription('Release someone you own or release yourself')
        .addUserOption(option =>
            option.setName('target')
                .setDescription('The user to release (leave empty to release yourself)')
                .setRequired(false)
        ),
    
    async execute(interaction) {
        const target = interaction.options.getUser('target');
        const ownershipData = loadOwnershipData();
        
        if (target) {
            // Owner releasing someone
            const currentOwner = ownershipData[target.id];
            if (currentOwner === interaction.user.id) {
                delete ownershipData[target.id];
                saveOwnershipData(ownershipData);
                
                // Clean up exclusive data
                const exclusiveData = loadExclusiveData();
                if (exclusiveData[target.id]) {
                    delete exclusiveData[target.id];
                    saveExclusiveData(exclusiveData);
                }
                
                return interaction.reply({ 
                    content: `✅ **${interaction.user.username}** has released **${target.username}**!` 
                });
            } else {
                return interaction.reply({ 
                    content: "❌ You don't own this user!", 
                    ephemeral: true 
                });
            }
        } else {
            // User releasing themselves
            const currentOwner = ownershipData[interaction.user.id];
            if (currentOwner) {
                const ownerUser = await interaction.client.users.fetch(currentOwner);
                delete ownershipData[interaction.user.id];
                saveOwnershipData(ownershipData);
                
                // Clean up exclusive data
                const exclusiveData = loadExclusiveData();
                if (exclusiveData[interaction.user.id]) {
                    delete exclusiveData[interaction.user.id];
                    saveExclusiveData(exclusiveData);
                }
                
                return interaction.reply({ 
                    content: `✅ **${interaction.user.username}** is no longer owned by **${ownerUser.username}**!` 
                });
            } else {
                return interaction.reply({ 
                    content: '❌ You are not owned by anyone!', 
                    ephemeral: true 
                });
            }
        }
    }
};