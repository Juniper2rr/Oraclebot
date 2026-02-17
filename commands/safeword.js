const { SlashCommandBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sw')
        .setDescription('Use your safeword to stop all punishments')
        .addStringOption(option =>
            option.setName('action')
                .setDescription('Start or end safeword protection')
                .setRequired(true)
                .addChoices(
                    { name: 'Start', value: 'start' },
                    { name: 'End', value: 'end' }
                )),
    
    async execute(interaction) {
        try {
            const user = interaction.user;
            const action = interaction.options.getString('action');
            const safewords = interaction.client.safewords;

            if (action === 'start') {
                // Check if already using safeword
                if (safewords.has(user.id)) {
                    return await interaction.reply({ 
                        content: '🛑 You are already protected by safeword.', 
                        ephemeral: true 
                    });
                }

                // End all active punishments for this user
                const punishments = interaction.client.punishments;

                let releasedFrom = [];

                // Check lines punishment
                if (punishments.has(user.id)) {
                    const punishment = punishments.get(user.id);
                    
                    // Restore access to all hidden channels
                    if (punishment.hiddenChannels && punishment.hiddenChannels.length > 0) {
                        for (const channelId of punishment.hiddenChannels) {
                            const channel = interaction.guild.channels.cache.get(channelId);
                            if (channel) {
                                try {
                                    await channel.permissionOverwrites.delete(user.id);
                                } catch (err) {
                                    console.error(`Could not restore channel ${channel.name}:`, err.message);
                                }
                            }
                        }
                    }
                    
                    punishments.delete(user.id);
                    releasedFrom.push('lines');
                }

                // Check prison confinement
if (interaction.client.prisons && interaction.client.prisons.has(user.id)) {
    const prisonData = interaction.client.prisons.get(user.id);
    
    // Clear the timeout
    if (prisonData.timeoutId) {
        clearTimeout(prisonData.timeoutId);
    }
    
    // Restore all hidden channels
    if (prisonData.hiddenChannels && prisonData.hiddenChannels.length > 0) {
        for (const channelId of prisonData.hiddenChannels) {
            const channel = interaction.guild.channels.cache.get(channelId);
            if (channel) {
                try {
                    await channel.permissionOverwrites.delete(user.id);
                } catch (err) {
                    console.error(`Could not restore channel:`, err.message);
                }
            }
        }
    }
    
    interaction.client.prisons.delete(user.id);
    releasedFrom.push('prison');
}

// Check positivity task
if (interaction.client.positivityTasks && interaction.client.positivityTasks.has(user.id)) {
    const task = interaction.client.positivityTasks.get(user.id);
    
    // Clear the timeout
    if (task.timeoutId) {
        clearTimeout(task.timeoutId);
    }
    
    // Restore all hidden channels
    if (task.hiddenChannels && task.hiddenChannels.length > 0) {
        for (const channelId of task.hiddenChannels) {
            const channel = interaction.guild.channels.cache.get(channelId);
            if (channel) {
                try {
                    await channel.permissionOverwrites.delete(user.id);
                } catch (err) {
                    console.error(`Could not restore channel:`, err.message);
                }
            }
        }
    }
    
    interaction.client.positivityTasks.delete(user.id);
    releasedFrom.push('positivity');
}

                // Activate safeword protection
                safewords.set(user.id, {
                    startedAt: Date.now(),
                    guildId: interaction.guild.id
                });

                let message = `🛑 **SAFEWORD ACTIVATED**\n\n${user}, you are now protected. All active punishments have been ended and you cannot be punished until you use \`/sw action:End\`.`;
                
                if (releasedFrom.length > 0) {
                    message += `\n\n✅ Released from: ${releasedFrom.join(', ')}`;
                }

                await interaction.reply({ 
                    content: message, 
                    ephemeral: false 
                });

            } else if (action === 'end') {
                // Check if using safeword
                if (!safewords.has(user.id)) {
                    return await interaction.reply({ 
                        content: 'You are not currently using safeword protection.', 
                        ephemeral: true 
                    });
                }

                const safewordData = safewords.get(user.id);
                const duration = Date.now() - safewordData.startedAt;
                const durationMinutes = Math.floor(duration / 60000);

                safewords.delete(user.id);

                await interaction.reply({ 
                    content: `✅ ${user}, your safeword protection has ended. You were protected for ${durationMinutes} minute(s). You can now be punished again.`, 
                    ephemeral: false 
                });
            }

        } catch (err) {
            console.error('Error in safeword command:', err);
            await interaction.reply({ 
                content: 'An error occurred while processing safeword.', 
                ephemeral: true 
            });
        }
    },
};