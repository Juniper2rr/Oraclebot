const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { loadConfig } = require('./setup');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('linesforgive')
        .setDescription('Forgive a user and cancel their lines punishment')
        .addUserOption(option =>
            option.setName('user')
                .setDescription('User to forgive')
                .setRequired(true)),
    
    async execute(interaction) {
        try {
            // DEFER IMMEDIATELY to prevent timeout
            await interaction.deferReply({ ephemeral: true });

            const forgiver = interaction.member;
            const user = interaction.options.getUser('user');

            // Load config to get punisher role
            const config = loadConfig();
            const guildConfig = config[interaction.guild.id];

            if (!guildConfig || !guildConfig.punisherRoleId) {
                return await interaction.editReply({ 
                    content: 'This server has not been set up yet! Ask the server owner to run `/setup` first.'
                });
            }

            const punisherRoleId = guildConfig.punisherRoleId;

            // Check if forgiver has the required role
            if (!forgiver.roles.cache.has(punisherRoleId)) {
                return await interaction.editReply({ 
                    content: `You need the <@&${punisherRoleId}> role to use this command!`
                });
            }

            // THIS WAS THE BUG - Changed from positivityTasks to punishments
            const punishments = interaction.client.punishments;

            if (!punishments.has(user.id)) {
                return await interaction.editReply({ 
                    content: `${user} does not have an active lines punishment!`
                });
            }

            const punishment = punishments.get(user.id);
const guild = interaction.guild;

// Restore channel visibility - SAFE VERSION (only removes DENY overwrites)
console.log(`\n=== RESTORING CHANNELS FOR ${user.tag} ===`);

const allChannels = guild.channels.cache.filter(ch => 
    ch.type === 0 ||  // Text
    ch.type === 2 ||  // Voice
    ch.type === 15    // Forum
);

console.log(`Total channels to check: ${allChannels.size}`);
console.log(`Lines channel to skip: ${punishment.channelId}`);

let restoredCount = 0;
let skippedCount = 0;
let errorCount = 0;

for (const [id, channel] of allChannels) {
    // Skip the lines channel
    if (channel.id === punishment.channelId) {
        console.log(`  ⏭️ Skipping lines channel: ${channel.name}`);
        skippedCount++;
        continue;
    }
    
    try {
        // Check if there's a permission overwrite for this user
        const overwrite = channel.permissionOverwrites.cache.get(user.id);
        
        if (overwrite) {
            // Only remove if ViewChannel is explicitly DENIED
            if (overwrite.deny.has(PermissionFlagsBits.ViewChannel)) {
                await channel.permissionOverwrites.delete(user.id);
                restoredCount++;
                console.log(`  ✅ Restored (removed DENY): ${channel.name}`);
            } else {
                // Keep overwrites that ALLOW or don't block ViewChannel
                console.log(`  ⏭️ Keeping overwrite (not blocking): ${channel.name}`);
                skippedCount++;
            }
        } else {
            console.log(`  ⏭️ No overwrite: ${channel.name}`);
            skippedCount++;
        }
    } catch (err) {
        errorCount++;
        console.error(`  ❌ Error restoring ${channel.name}:`, err.message);
    }
}

console.log(`\n=== RESTORATION SUMMARY ===`);
console.log(`✅ Restored: ${restoredCount}`);
console.log(`⏭️ Skipped: ${skippedCount}`);
console.log(`❌ Errors: ${errorCount}`);
console.log(`=========================\n`);

// Remove from punishments map
punishments.delete(user.id);

await interaction.editReply({ 
    content: `✅ Forgave ${user} and cancelled their lines punishment. **${restoredCount} channels** have been restored.`
});

            // Remove from punishments map
            punishments.delete(user.id);

            await interaction.editReply({ 
                content: `✅ Forgave ${user} and cancelled their lines punishment. Channels have been restored.`
            });

            // Notify in the lines channel if it exists
            if (punishment.channelId) {
                const linesChannel = guild.channels.cache.get(punishment.channelId);
                if (linesChannel) {
                    await linesChannel.send({
                        content: `${user}, you have been forgiven by ${forgiver}. Your punishment has been cancelled! 🎉`
                    });
                }
            }
            
        } catch (err) {
            console.error('Error in linesforgive command:', err);
            try {
                if (interaction.deferred) {
                    await interaction.editReply({ 
                        content: 'An error occurred while forgiving the user.'
                    });
                } else {
                    await interaction.reply({ 
                        content: 'An error occurred while forgiving the user.',
                        ephemeral: true 
                    });
                }
            } catch (replyError) {
                console.error('Could not send error message:', replyError);
            }
        }
    },
};