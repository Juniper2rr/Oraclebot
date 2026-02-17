const { SlashCommandBuilder } = require('discord.js');
const { loadConfig } = require('./setup');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('positivitycancel')
        .setDescription('Cancel an active positivity task')
        .addUserOption(option =>
            option.setName('user')
                .setDescription('User whose positivity task to cancel')
                .setRequired(true)),
    
    async execute(interaction) {
        try {
            // DEFER IMMEDIATELY to prevent timeout
            await interaction.deferReply({ ephemeral: true });

            const canceller = interaction.member;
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

            // Check if canceller has the required role
            if (!canceller.roles.cache.has(punisherRoleId)) {
                return await interaction.editReply({ 
                    content: `You need the <@&${punisherRoleId}> role to use this command!`
                });
            }

            const positivityTasks = interaction.client.positivityTasks;

            if (!positivityTasks.has(user.id)) {
                return await interaction.editReply({ 
                    content: `${user} does not have an active positivity task!`
                });
            }

            const taskData = positivityTasks.get(user.id);
            const guild = interaction.guild;

            // Stop the timeout if it exists (FIXED: was checking intervalId instead of timeoutId)
            if (taskData.timeoutId) {
                clearTimeout(taskData.timeoutId);
                console.log(`  ✅ Cleared timeout for ${user.tag}`);
            }
            
            // Unlock the task (FIXED: was missing this step)
            taskData.isLocked = false;

            // Restore channel visibility
            if (taskData.hiddenChannels && taskData.hiddenChannels.length > 0) {
                console.log(`\n=== RESTORING CHANNELS FOR ${user.tag} ===`);
                console.log(`Channels to restore: ${taskData.hiddenChannels.length}`);
                
                for (const channelId of taskData.hiddenChannels) {
                    try {
                        const channel = guild.channels.cache.get(channelId);
                        if (channel) {
                            await channel.permissionOverwrites.delete(user.id);
                            console.log(`  ✅ Restored: ${channel.name}`);
                        } else {
                            console.log(`  ⚠️ Channel ${channelId} not found (may have been deleted)`);
                        }
                    } catch (err) {
                        console.error(`  ❌ Error restoring channel ${channelId}:`, err.message);
                    }
                }
                console.log(`=== RESTORATION COMPLETE ===\n`);
            }

            // Remove from map (this properly clears the task)
            positivityTasks.delete(user.id);

            await interaction.editReply({ 
                content: `✅ Cancelled positivity task for ${user}. Channels have been restored.`
            });

            // Notify in the positivity channel if it exists
            if (taskData.channelId) {
                const positivityChannel = guild.channels.cache.get(taskData.channelId);
                if (positivityChannel) {
                    await positivityChannel.send({
                        content: `${user}, your positivity task has been cancelled by ${canceller}.`
                    });
                }
            }
            
        } catch (err) {
            console.error('Error in positivitycancel command:', err);
            try {
                if (interaction.deferred) {
                    await interaction.editReply({ 
                        content: 'An error occurred while cancelling the positivity task.'
                    });
                } else {
                    await interaction.reply({ 
                        content: 'An error occurred while cancelling the positivity task.',
                        ephemeral: true 
                    });
                }
            } catch (replyError) {
                console.error('Could not send error message:', replyError);
            }
        }
    },
};