const { SlashCommandBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

const ownershipFile = path.join(__dirname, '..', 'ownership_data.json');
const exclusiveFile = path.join(__dirname, '..', 'exclusive_data.json');

function loadOwnershipData() {
    try {
        if (fs.existsSync(ownershipFile)) {
            const data = fs.readFileSync(ownershipFile, 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.error('Error loading ownership data:', error);
    }
    return {};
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
        .setName('exclusive')
        .setDescription('Toggle exclusive punishment rights for a user you own')
        .addUserOption(option =>
            option.setName('user')
                .setDescription('The user you own')
                .setRequired(true))
        .addBooleanOption(option =>
            option.setName('enabled')
                .setDescription('Enable or disable exclusive punishment')
                .setRequired(true)),
    
    async execute(interaction) {
        const target = interaction.options.getUser('user');
        const enabled = interaction.options.getBoolean('enabled');
        const ownershipData = loadOwnershipData();
        const exclusiveData = loadExclusiveData();
        
        // Check if the command user owns the target
        if (ownershipData[target.id] !== interaction.user.id) {
            return interaction.reply({ 
                content: `❌ You don't own ${target.username}! Only owners can set exclusive punishment rights.`, 
                ephemeral: true 
            });
        }
        
        // Update exclusive status
        if (enabled) {
            exclusiveData[target.id] = interaction.user.id;
            saveExclusiveData(exclusiveData);
            return interaction.reply({ 
                content: `✅ Exclusive punishment enabled for ${target.username}. Only you can punish them now, even if others have the punisher role.`, 
                ephemeral: false 
            });
        } else {
            delete exclusiveData[target.id];
            saveExclusiveData(exclusiveData);
            return interaction.reply({ 
                content: `✅ Exclusive punishment disabled for ${target.username}. They can now be punished by anyone with the punisher role.`, 
                ephemeral: false 
            });
        }
    }
};