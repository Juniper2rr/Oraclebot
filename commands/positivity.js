const { SlashCommandBuilder, PermissionFlagsBits, AttachmentBuilder, ChannelType } = require('discord.js');
const { createCanvas } = require('canvas');
const { loadConfig } = require('./setup');
const fs = require('fs');
const path = require('path');

const ownershipFile = path.join(__dirname, '..', 'ownership_data.json');
const exclusiveFile = path.join(__dirname, '..', 'exclusive_data.json');

// load ownership data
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

// load exclusive data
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

// randomize letter casing
function randomCase(str) {
    return str.split('').map(c => Math.random() > 0.5 ? c.toUpperCase() : c.toLowerCase()).join('');
}

// create image of text
function createTextImage(text) {
    const fontSize = 48;
    const padding = 10;
    const lineHeight = fontSize * 1;
    
    const maxWidth = 800;
    const canvas = createCanvas(maxWidth, 200);
    const ctx = canvas.getContext('2d');
    ctx.font = `${fontSize}px monospace`;
    
    const words = text.split(' ');
    const lines = [];
    let currentLine = words[0];
    
    for (let i = 1; i < words.length; i++) {
        const word = words[i];
        const width = ctx.measureText(currentLine + " " + word).width;
        if (width < maxWidth - padding * 2) {
            currentLine += " " + word;
        } else {
            lines.push(currentLine);
            currentLine = word;
        }
    }
    lines.push(currentLine);
    
    const canvasHeight = (lines.length * lineHeight) + (padding * 2);
    const finalCanvas = createCanvas(maxWidth, canvasHeight);
    const finalCtx = finalCanvas.getContext('2d');
    
    finalCtx.fillStyle = '#2b2d31';
    finalCtx.fillRect(0, 0, maxWidth, canvasHeight);
    
    finalCtx.font = `${fontSize}px monospace`;
    finalCtx.fillStyle = '#ffffff';
    finalCtx.textBaseline = 'top';
    
    lines.forEach((line, i) => {
        finalCtx.fillText(line, padding, padding + (i * lineHeight));
    });
    
    return finalCanvas.toBuffer();
}

// Parse time string (e.g., "1h", "30m") to milliseconds
function parseTime(timeStr) {
    const match = timeStr.match(/^(\d+)([hm])$/);
    if (!match) return null;
    
    const value = parseInt(match[1]);
    const unit = match[2];
    
    if (unit === 'h') {
        return value * 60 * 60 * 1000;
    } else if (unit === 'm') {
        return value * 60 * 1000;
    }
    return null;
}

// Format time for display
function formatTime(ms) {
    const hours = Math.floor(ms / (60 * 60 * 1000));
    const minutes = Math.floor((ms % (60 * 60 * 1000)) / (60 * 1000));
    
    if (hours > 0 && minutes > 0) {
        return `${hours}h ${minutes}m`;
    } else if (hours > 0) {
        return `${hours}h`;
    } else {
        return `${minutes}m`;
    }
}

// Positive affirmations list
const affirmations = [
    "I am worthy of love and respect",
    "I am capable of achieving my goals",
    "I deserve happiness and joy",
    "I am enough just as I am",
    "I am proud of my progress",
    "I choose to be kind to myself",
    "I am deserving of good things",
    "I believe in my abilities",
    "I am growing and improving every day",
    "I am valuable and important",
    "I deserve care and compassion",
    "I am doing my best and that is enough",
    "I accept myself unconditionally",
    "I am worthy of respect from others and myself",
    "I choose to focus on my strengths",
    "I am deserving of self-care",
    "I trust in my journey",
    "I am allowed to make mistakes",
    "I celebrate my achievements",
    "I am grateful for who I am",
    "My feelings are valid",
    "I am stronger than I think",
    "I deserve to take up space",
    "I am learning and growing",
    "My best is always enough"
];

function getRandomAffirmation(lastAffirmation = null) {
    let affirmation;
    let attempts = 0;
    do {
        affirmation = affirmations[Math.floor(Math.random() * affirmations.length)];
        attempts++;
    } while (affirmation === lastAffirmation && attempts < 10);
    
    return affirmation;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('positivity')
        .setDescription('Assign positive affirmation task')
        .addUserOption(option =>
            option.setName('user')
                .setDescription('User to assign task to')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('interval')
                .setDescription('Time of freedom between affirmations (e.g., 1h, 30m, 5m)')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('amount')
                .setDescription('Total number of affirmations to complete (e.g., 30)')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(100)),
    
    async execute(interaction) {
        try {
            // DEFER IMMEDIATELY to prevent timeout
            await interaction.deferReply({ ephemeral: true });

            const punisher = interaction.member;
            const user = interaction.options.getUser('user');
            const targetMember = await interaction.guild.members.fetch(user.id);
            const intervalStr = interaction.options.getString('interval');
            const amount = interaction.options.getInteger('amount');

            // Prevent punishing admins
            if (targetMember.permissions.has(PermissionFlagsBits.Administrator)) {
                return await interaction.editReply({ 
                    content: '❌ Cannot punish users with Administrator permissions! Discord does not allow hiding channels from admins.'
                });
            }

            // Load config to get punisher role
            const config = loadConfig();
            const guildConfig = config[interaction.guild.id];

            if (!guildConfig || !guildConfig.punisherRoleId) {
                return await interaction.editReply({ 
                    content: 'This server has not been set up yet! Ask the server owner to run `/setup` first.'
                });
            }

            const punisherRoleId = guildConfig.punisherRoleId;

            // Load ownership and exclusive data
            const ownershipData = loadOwnershipData();
            const exclusiveData = loadExclusiveData();

            const actualOwner = ownershipData[user.id];
            const isExclusive = exclusiveData[user.id];
            const hasPunisherRole = punisher.roles.cache.has(punisherRoleId);

            // Permission check logic
            if (actualOwner) {
                if (isExclusive) {
                    if (actualOwner !== punisher.id) {
                        const ownerUser = await interaction.client.users.fetch(actualOwner);
                        return await interaction.editReply({ 
                            content: `❌ ${user} is owned by ${ownerUser.username} with exclusive punishment enabled. Only their owner can punish them!`
                        });
                    }
                } else {
                    if (actualOwner !== punisher.id && !hasPunisherRole) {
                        const ownerUser = await interaction.client.users.fetch(actualOwner);
                        return await interaction.editReply({ 
                            content: `❌ ${user} is owned by ${ownerUser.username}. You need their ownership OR the <@&${punisherRoleId}> role to punish them!`
                        });
                    }
                }
            } else {
                if (!hasPunisherRole) {
                    return await interaction.editReply({ 
                        content: `❌ You need the <@&${punisherRoleId}> role to use this command!`
                    });
                }
            }

            // Can't punish yourself
            if (punisher.id === user.id) {
                return await interaction.editReply({ 
                    content: 'You cannot punish yourself!'
                });
            }

            // Check if user has safeword active
            const safewords = interaction.client.safewords;
            if (safewords.has(user.id)) {
                return await interaction.editReply({ 
                    content: `${user} has their safeword active and cannot be punished right now.`
                });
            }

            // Parse time value
            const interval = parseTime(intervalStr);

            if (!interval) {
                return await interaction.editReply({ 
                    content: 'Invalid time format! Use format like: 1h, 30m, 5m, etc.'
                });
            }

            if (interval < 60000) {
                return await interaction.editReply({ 
                    content: 'Interval must be at least 1 minute!'
                });
            }

            const positivityTasks = interaction.client.positivityTasks;

            // Check if user already has an active task
            if (positivityTasks.has(user.id)) {
                return await interaction.editReply({ 
                    content: `${user} already has an active positivity task!`
                });
            }

            const guild = interaction.guild;

            // Use the lines channel for positivity tasks
            if (!guildConfig.linesChannelId) {
                return await interaction.editReply({ 
                    content: 'Lines channel has not been configured! Ask the server owner to run `/setup` and specify a lines channel.'
                });
            }

            const positivityChannel = guild.channels.cache.get(guildConfig.linesChannelId);
            if (!positivityChannel) {
                return await interaction.editReply({ 
                    content: 'The configured lines channel no longer exists! Ask the server owner to run `/setup` again.'
                });
            }

            console.log(`\n=== STARTING CHANNEL HIDING FOR ${user.tag} (POSITIVITY) ===`);
            console.log(`Using configured positivity channel: ${positivityChannel.name} (${positivityChannel.id})`);

            // Check bot permissions
            const botMember = await guild.members.fetch(interaction.client.user.id);
            console.log(`Bot has Administrator: ${botMember.permissions.has(PermissionFlagsBits.Administrator)}`);
            console.log(`Bot has ManageChannels: ${botMember.permissions.has(PermissionFlagsBits.ManageChannels)}`);
            console.log(`Bot has ManageRoles: ${botMember.permissions.has(PermissionFlagsBits.ManageRoles)}`);

            // Hide all other channels from the user (except positivity channel)
            const channels = guild.channels.cache.filter(ch => 
                ch.type === ChannelType.GuildText ||
                ch.type === ChannelType.GuildVoice ||
                ch.type === ChannelType.GuildForum
            );
            
            console.log(`Total text/voice/forum channels found: ${channels.size}`);
            console.log(`Positivity channel ID to preserve: ${positivityChannel.id}`);
            
            const hiddenChannels = [];
            let successCount = 0;
            let skipCount = 0;
            let errorCount = 0;

            for (const [id, channel] of channels) {
                console.log(`\nChecking channel: ${channel.name} (${channel.id})`);
                
                if (channel.id === positivityChannel.id) {
                    console.log(`  ⏭️ SKIPPING - This is the positivity channel`);
                    skipCount++;
                    
                    try {
                        await channel.permissionOverwrites.edit(user.id, { 
                            ViewChannel: true 
                        });
                        console.log(`  ✅ Ensured user can see positivity channel`);
                    } catch (err) {
                        console.error(`  ❌ Could not ensure visibility:`, err.message);
                    }
                    continue;
                }
                
                try {
                    const permissions = channel.permissionsFor(user);
                    const canCurrentlySee = permissions && permissions.has(PermissionFlagsBits.ViewChannel);
                    console.log(`  Current visibility: ${canCurrentlySee}`);
                    
                    if (canCurrentlySee) {
                        await channel.permissionOverwrites.edit(user.id, { 
                            ViewChannel: false,
                            SendMessages: false,
                            Connect: false
                        });
                        
                        // Verify it worked
                        const newPermissions = channel.permissionsFor(user);
                        const stillCanSee = newPermissions && newPermissions.has(PermissionFlagsBits.ViewChannel);
                        
                        if (!stillCanSee) {
                            hiddenChannels.push(id);
                            successCount++;
                            console.log(`  ✅ HIDDEN successfully (verified)`);
                        } else {
                            console.log(`  ⚠️ Applied overwrite but user can still see (admin/role override?)`);
                            errorCount++;
                        }
                    } else {
                        console.log(`  ⏭️ Already hidden or no access`);
                        skipCount++;
                    }
                } catch (err) {
                    errorCount++;
                    console.error(`  ❌ ERROR hiding channel:`, err.message);
                }
            }
            
            console.log(`\n=== HIDING SUMMARY ===`);
            console.log(`✅ Successfully hidden: ${successCount}`);
            console.log(`⏭️ Skipped: ${skipCount}`);
            console.log(`❌ Errors: ${errorCount}`);
            console.log(`📝 Stored hidden channels: ${hiddenChannels.length}`);
            console.log(`======================\n`);
            
            // Get first affirmation
            const affirmation = getRandomAffirmation();
            const randomizedText = randomCase(affirmation);

            console.log(`\n=== GENERATING AFFIRMATION ===`);
            console.log(`Base affirmation: "${affirmation}"`);
            console.log(`Randomized text: "${randomizedText}"`);

            // Create image
            const imageBuffer = createTextImage(randomizedText);
            console.log(`Image buffer size: ${imageBuffer.length} bytes`);
            
            const attachment = new AttachmentBuilder(imageBuffer, { name: 'affirmation.png' });

            // Store task info
            positivityTasks.set(user.id, {
                channelId: positivityChannel.id,
                interval: interval,
                currentAffirmation: randomizedText,
                lastAffirmationBase: affirmation,
                postsRemaining: amount,
                totalPosts: amount,
                punisherId: punisher.id,
                timeoutId: null,
                hiddenChannels: hiddenChannels,
                isLocked: true
            });

            // Add ownership info to reply if applicable
            const isOwner = actualOwner === punisher.id;
            const ownershipNote = isOwner ? ' (as their owner)' : '';

            await interaction.editReply({ 
                content: `✅ ${user} has been assigned a positivity task${ownershipNote}!\n📍 ${amount} affirmations total\n⏰ ${formatTime(interval)} of freedom after each completion\n📺 Check <#${positivityChannel.id}>`
            });

            // Post first affirmation
            console.log(`\n=== POSTING FIRST AFFIRMATION ===`);
            console.log(`Channel: ${positivityChannel.name} (${positivityChannel.id})`);
            console.log(`Target user: ${user.tag} (${user.id})`);
            
            try {
                const msg = await positivityChannel.send({
                    content: `${user}, time for your positive affirmation! 💖\n\n**Affirmation 1/${amount}:** Type this exactly:`,
                    files: [attachment]
                });
                console.log(`✅ Posted first affirmation for ${user.tag} in ${positivityChannel.name}`);
                console.log(`Message ID: ${msg.id}`);
            } catch (err) {
                console.error(`❌ Failed to post affirmation:`, err);
                console.error(`Error details:`, err.message);
            }

        } catch (err) {
            console.error('Error in positivity command:', err);
            console.error('Full error:', err.stack);
            try {
                if (interaction.deferred) {
                    await interaction.editReply({ 
                        content: 'An error occurred while setting up the task.'
                    });
                } else {
                    await interaction.reply({ 
                        content: 'An error occurred while setting up the task.',
                        ephemeral: true 
                    });
                }
            } catch (replyError) {
                console.error('Could not send error message:', replyError);
            }
        }
    },
};