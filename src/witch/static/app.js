document.addEventListener('DOMContentLoaded', () => {
    const playerStage = document.getElementById('player-stage');
    const video = document.getElementById('video-player');
    const playerWrapper = document.getElementById('player-wrapper') || document.querySelector('.player-wrapper');
    const controlsPanel = document.getElementById('controls-panel');
    const playerPlaceholder = document.getElementById('player-placeholder');
    const loadBtn = document.getElementById('load-btn');
    const urlInput = document.getElementById('vod-url');
    const clearUrlBtn = document.getElementById('clear-url-btn');
    const errorMsg = document.getElementById('error-msg');

    // Stream Info & Live UI elements
    const streamInfoBar = document.getElementById('stream-info-bar');
    const streamAvatar = document.getElementById('stream-avatar');
    const platformBadge = document.getElementById('platform-badge');
    const streamTitleDisplay = document.getElementById('stream-title-display');
    const streamChannelDisplay = document.getElementById('stream-channel-display');
    const streamGameDisplay = document.getElementById('stream-game-display');
    const streamQualityBadge = document.getElementById('stream-quality-badge');
    const streamVodIdBadge = document.getElementById('stream-vod-id-badge');
    const streamViewersDisplay = document.getElementById('stream-viewers-display');

    const liveIndicator = document.getElementById('live-indicator');
    const liveEdgeBtn = document.getElementById('live-edge-btn');
    const liveEdgeLabel = document.getElementById('live-edge-label');
    const liveBehindBadge = document.getElementById('live-behind-badge');
    const timelineLiveBtn = document.getElementById('timeline-live-btn');
    const timelineLiveText = document.getElementById('timeline-live-text');

    // Smart Live Resume & Checkpoint UI
    const resumeLiveBanner = document.getElementById('resume-live-banner');
    const resumeLiveText = document.getElementById('resume-live-text');
    const resumeLiveJumpBtn = document.getElementById('resume-live-jump-btn');
    const resumeLiveStayBtn = document.getElementById('resume-live-stay-btn');
    const timelineCheckpoint = document.getElementById('timeline-checkpoint');
    const checkpointJumpPill = document.getElementById('checkpoint-jump-pill');
    const checkpointJumpText = document.getElementById('checkpoint-jump-text');

    const hlsToggleBtn = document.getElementById('hls-toggle-btn');
    const hlsUrlContainer = document.getElementById('hls-url-container');
    const hlsUrlInput = document.getElementById('hls-url-input');
    const copyHlsBtn = document.getElementById('copy-hls-btn');

    // Timeline Scrubber elements
    const timelineBarWrap = document.getElementById('timeline-bar-wrap');
    const timelineBuffer = document.getElementById('timeline-buffer');
    const timelineProgress = document.getElementById('timeline-progress');
    const timelineThumb = document.getElementById('timeline-thumb');
    const timelineTooltip = document.getElementById('timeline-tooltip');

    // VOD & Transport UI elements
    const vodSkipBack = document.getElementById('vod-skip-back-container');
    const vodSkipFwd = document.getElementById('vod-skip-fwd-container');
    const vodTimestamp = document.getElementById('vod-timestamp-container');
    const vodSettings = document.getElementById('vod-settings-panel');
    const toggleSettingsBtn = document.getElementById('toggle-settings-btn');

    // Time display
    const currentTimeEl = document.getElementById('current-time');
    const totalTimeEl = document.getElementById('total-time');

    // Controls
    const playPauseBtn = document.getElementById('play-pause');
    const iconPlay = document.getElementById('icon-play');
    const iconPause = document.getElementById('icon-pause');
    const muteBtn = document.getElementById('mute-btn');
    const volIconHigh = document.getElementById('vol-icon-high');
    const volIconMuted = document.getElementById('vol-icon-muted');
    const volumeSlider = document.getElementById('volume-slider');
    const volumeLabel = document.getElementById('volume-label');
    const speedSelect = document.getElementById('speed-select');
    const qualitySelectWrap = document.getElementById('quality-select-wrap');
    const qualitySelect = document.getElementById('quality-select');
    const pipBtn = document.getElementById('pip-btn');
    const theaterBtn = document.getElementById('theater-btn');
    const theaterBtnText = document.getElementById('theater-btn-text');
    const fullscreenBtn = document.getElementById('fullscreen-btn');
    const fsEnterIcon = document.getElementById('fs-enter-icon');
    const fsExitIcon = document.getElementById('fs-exit-icon');

    const goBtn = document.getElementById('go-btn');
    const watchAgainBtn = document.getElementById('watch-again-btn');
    const clearCacheBtn = document.getElementById('clear-cache-btn');

    // Channels & History Sidebar elements
    const channelsList = document.getElementById('channels-list');
    const channelsLiveCount = document.getElementById('channels-live-count');
    const refreshChannelsBtn = document.getElementById('refresh-channels-btn');
    const toggleAddChannelBtn = document.getElementById('toggle-add-channel-btn');
    const addChannelForm = document.getElementById('add-channel-form');
    const addChannelInput = document.getElementById('add-channel-input');
    const historyList = document.getElementById('watch-history-list');
    const historyCountBadge = document.getElementById('history-count-badge');
    const historyFilters = document.getElementById('history-filters');

    // Shortcuts Modal & OSD
    const shortcutsBtn = document.getElementById('shortcuts-btn');
    const shortcutsModal = document.getElementById('shortcuts-modal');
    const closeShortcutsBtn = document.getElementById('close-shortcuts-btn');
    const playerBuffering = document.getElementById('player-buffering');
    const playerOsd = document.getElementById('player-osd');
    const osdIcon = document.getElementById('osd-icon');
    const osdText = document.getElementById('osd-text');
    const toastContainer = document.getElementById('toast-container');

    // Timestamp inputs
    const tsH = document.getElementById('ts-h');
    const tsM = document.getElementById('ts-m');
    const tsS = document.getElementById('ts-s');

    // Player State
    let isLiveMode = false;
    let liveStreamUrl = null;
    let liveDvrUrl = null;
    let isUsingDvrSource = false;
    let currentVodId = null;
    let currentVideoTitle = null;
    let currentChannelName = null;
    let currentChannelLogin = null;
    let currentAvatarUrl = null;
    let currentGameName = null;
    let currentCheckpointTs = null;
    let pendingResumeTs = null;
    let liveSaveHoldUntil = 0;
    let pendingHistorySeekTs = null;
    let isTransitioningMedia = false;
    let resolveRequestId = 0;
    let currentResolvedUrl = null;
    let currentYoutubeVideoId = null;
    let lastTokenRefreshAt = 0;
    let bufferingTimer = null;
    let clearConfirmTimer = null;

    let hls = null;
    let ytPlayer = null;
    let ytPlayerReady = false;
    let activePlatform = 'twitch'; // 'twitch' | 'youtube'
    let hasLoadedMedia = false;
    let isDraggingTimeline = false;
    let osdTimeout = null;
    let fsIdleTimer = null;
    let videoClickTimer = null;

    // Sidebar State
    let cachedHistoryData = {};
    let activeHistoryFilter = 'in_progress'; // 'in_progress' | 'completed' | 'all'
    let liveArchiveIds = new Set();

    const SPEED_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

    window.onYouTubeIframeAPIReady = () => {
        ytPlayerReady = true;
    };

    const escapeHtml = (str) => {
        const div = document.createElement('div');
        div.textContent = str || '';
        return div.innerHTML;
    };

    const showToast = (message) => {
        if (!toastContainer) return;
        const el = document.createElement('div');
        el.className = 'toast-item';
        el.textContent = message;
        toastContainer.appendChild(el);
        setTimeout(() => {
            el.style.opacity = '0';
            el.style.transform = 'translateY(8px)';
            el.style.transition = 'all 0.2s ease';
            setTimeout(() => el.remove(), 220);
        }, 2600);
    };

    const showOsd = (text, svgPath = null) => {
        if (!playerOsd || !osdText) return;
        osdText.textContent = text;
        if (osdIcon) {
            if (svgPath) {
                osdIcon.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${svgPath}</svg>`;
                osdIcon.classList.remove('hidden');
            } else {
                osdIcon.innerHTML = '';
                osdIcon.classList.add('hidden');
            }
        }
        playerOsd.classList.remove('hidden');
        requestAnimationFrame(() => playerOsd.classList.add('visible'));
        if (osdTimeout) clearTimeout(osdTimeout);
        osdTimeout = setTimeout(() => {
            playerOsd.classList.remove('visible');
            setTimeout(() => playerOsd.classList.add('hidden'), 200);
        }, 850);
    };

    const formatTime = (seconds) => {
        if (isNaN(seconds) || !isFinite(seconds) || seconds < 0) return "00:00:00";
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    const formatShortTime = (seconds) => {
        if (isNaN(seconds) || !isFinite(seconds) || seconds < 0) return "00:00";
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        if (h > 0) {
            return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        }
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    const formatViewers = (count) => {
        if (typeof count !== 'number') return '';
        if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
        return count.toString();
    };

    // Normalize user URL input (allows typing "ibai" or "twitch.tv/ibai" directly)
    const normalizeInputUrl = (raw) => {
        const trimmed = raw.trim();
        if (!trimmed) return '';
        if (/^[a-zA-Z0-9_]{3,25}$/.test(trimmed)) {
            return `https://www.twitch.tv/${trimmed.toLowerCase()}`;
        }
        if (/^(www\.|m\.)?(twitch\.tv|youtube\.com|youtu\.be)\//i.test(trimmed)) {
            return `https://${trimmed}`;
        }
        return trimmed;
    };

    const loadUrlInPlayer = (targetUrl, explicitResumeTs = null) => {
        pendingHistorySeekTs = explicitResumeTs;
        urlInput.value = targetUrl;
        if (clearUrlBtn) clearUrlBtn.classList.toggle('hidden', !targetUrl);
        resolveAndPlay(targetUrl);
    };

    if (urlInput && clearUrlBtn) {
        const toggleClearBtn = () => {
            if (urlInput.value.trim().length > 0) clearUrlBtn.classList.remove('hidden');
            else clearUrlBtn.classList.add('hidden');
        };
        urlInput.addEventListener('input', toggleClearBtn);
        urlInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                pendingHistorySeekTs = null;
                resolveAndPlay(urlInput.value);
                urlInput.blur();
            }
        });
        clearUrlBtn.addEventListener('click', () => {
            urlInput.value = '';
            toggleClearBtn();
            try {
                history.replaceState(null, '', window.location.pathname + window.location.search);
            } catch {}
            urlInput.focus();
        });
    }

    if (streamChannelDisplay) {
        streamChannelDisplay.addEventListener('click', () => {
            if (currentChannelLogin) {
                loadUrlInPlayer(`https://www.twitch.tv/${currentChannelLogin}`);
            }
        });
    }

    // Skip intervals
    let skipIntervals = {
        backward: [30, 15, 5],
        forward: [5, 15, 30]
    };

    try {
        const saved = localStorage.getItem('witchSkipSettings');
        if (saved) {
            const parsed = JSON.parse(saved);
            if (parsed.backward && parsed.forward) {
                skipIntervals = parsed;
            }
        }
    } catch (e) {
        console.warn('Failed to load settings from localStorage', e);
    }

    const updateSkipLabels = () => {
        document.querySelector('.sb3-val').textContent = skipIntervals.backward[0];
        document.querySelector('.sb2-val').textContent = skipIntervals.backward[1];
        document.querySelector('.sb1-val').textContent = skipIntervals.backward[2];

        document.querySelector('.sf1-val').textContent = skipIntervals.forward[0];
        document.querySelector('.sf2-val').textContent = skipIntervals.forward[1];
        document.querySelector('.sf3-val').textContent = skipIntervals.forward[2];

        document.getElementById('sb3-input').value = skipIntervals.backward[0];
        document.getElementById('sb2-input').value = skipIntervals.backward[1];
        document.getElementById('sb1-input').value = skipIntervals.backward[2];

        document.getElementById('sf1-input').value = skipIntervals.forward[0];
        document.getElementById('sf2-input').value = skipIntervals.forward[1];
        document.getElementById('sf3-input').value = skipIntervals.forward[2];
    };

    updateSkipLabels();

    if (toggleSettingsBtn && vodSettings) {
        toggleSettingsBtn.addEventListener('click', () => {
            vodSettings.classList.toggle('hidden');
        });
    }

    document.getElementById('save-settings-btn').addEventListener('click', () => {
        const sb3 = Math.max(1, parseInt(document.getElementById('sb3-input').value, 10) || 30);
        const sb2 = Math.max(1, parseInt(document.getElementById('sb2-input').value, 10) || 15);
        const sb1 = Math.max(1, parseInt(document.getElementById('sb1-input').value, 10) || 5);

        const sf1 = Math.max(1, parseInt(document.getElementById('sf1-input').value, 10) || 5);
        const sf2 = Math.max(1, parseInt(document.getElementById('sf2-input').value, 10) || 15);
        const sf3 = Math.max(1, parseInt(document.getElementById('sf3-input').value, 10) || 30);

        skipIntervals = {
            backward: [sb3, sb2, sb1],
            forward: [sf1, sf2, sf3]
        };

        localStorage.setItem('witchSkipSettings', JSON.stringify(skipIntervals));
        updateSkipLabels();
        showToast('Intervalos de salto guardados');
    });

    // Relative timestamp helper
    const timeAgo = (unixTs) => {
        if (!unixTs || unixTs === 0) return "guardado";
        const diff = (Date.now() / 1000) - unixTs;
        if (diff < 60) return "ahora";
        if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
        if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
        return `hace ${Math.floor(diff / 86400)} d`;
    };

    // =========================================================================
    // CHANNELS / PROFILES SECTION
    // =========================================================================
    const loadChannelsList = async (showSpinner = false) => {
        if (!channelsList) return;
        if (showSpinner && refreshChannelsBtn) refreshChannelsBtn.classList.add('spinning');
        try {
            const res = await fetch('/api/channels');
            if (!res.ok) return;
            const data = await res.json();
            const channels = data.channels || [];

            liveArchiveIds = new Set();
            let liveCount = 0;
            channels.forEach((ch) => {
                if (ch.is_live) {
                    liveCount++;
                    if (ch.stream && ch.stream.archive_id) {
                        liveArchiveIds.add(String(ch.stream.archive_id));
                    }
                }
            });

            if (channelsLiveCount) {
                if (liveCount > 0) {
                    channelsLiveCount.textContent = `${liveCount} en vivo`;
                    channelsLiveCount.classList.remove('hidden');
                } else {
                    channelsLiveCount.classList.add('hidden');
                }
            }

            channelsList.innerHTML = '';
            if (channels.length === 0) {
                channelsList.innerHTML = '<li class="empty-sidebar-note">Tus canales de Twitch aparecerán aquí automáticamente al ver un directo o VOD, o pulsa <strong>+ Añadir</strong>.</li>';
                renderHistoryItems();
                return;
            }

            channels.forEach((ch) => {
                const li = document.createElement('li');
                li.className = `channel-card${ch.is_live ? ' is-live' : ''}`;
                li.tabIndex = 0;

                const safeName = escapeHtml(ch.display_name || ch.login);
                const initial = escapeHtml((ch.display_name || ch.login || '?').charAt(0));
                const avatarHtml = ch.avatar
                    ? `<img class="channel-avatar" src="${escapeHtml(ch.avatar)}" alt="${safeName}">`
                    : `<div class="channel-avatar-fallback">${initial}</div>`;

                let subText = 'Offline';
                let tooltip = `${ch.display_name || ch.login} — Offline`;
                if (ch.is_live && ch.stream) {
                    const game = ch.stream.game || 'En directo';
                    const viewers = typeof ch.stream.viewers === 'number' ? ` • ${formatViewers(ch.stream.viewers)}` : '';
                    subText = `${game}${viewers}`;
                    tooltip = ch.stream.title || subText;
                } else if (ch.latest_vod && ch.latest_vod.title) {
                    subText = `Offline • Último: ${ch.latest_vod.title}`;
                    tooltip = ch.latest_vod.title;
                }

                const isPinned = Boolean(ch.pinned);
                li.title = tooltip;
                li.innerHTML = `
                    <div class="channel-card-left">
                        <div class="channel-avatar-wrap">
                            ${avatarHtml}
                            ${ch.is_live ? '<span class="channel-live-dot"></span>' : ''}
                        </div>
                        <div class="channel-info">
                            <div class="channel-name-row">
                                <span class="channel-name">${safeName}</span>
                                ${ch.is_live ? '<span class="channel-live-tag">EN VIVO</span>' : ''}
                            </div>
                            <span class="channel-sub">${escapeHtml(subText)}</span>
                        </div>
                    </div>
                    <div class="channel-actions">
                        ${(!ch.is_live && ch.latest_vod && ch.latest_vod.id)
                            ? `<button class="channel-vod-btn" type="button" title="Reproducir último VOD guardado">Último VOD</button>`
                            : ''}
                        <button class="channel-pin-btn${isPinned ? ' pinned' : ''}" type="button" title="${isPinned ? 'Desfijar canal' : 'Fijar canal arriba'}" aria-label="${isPinned ? 'Desfijar' : 'Fijar'} ${safeName}">★</button>
                        <button class="channel-remove-btn" type="button" title="Quitar de canales" aria-label="Quitar ${safeName}">&times;</button>
                    </div>
                `;

                const vodBtn = li.querySelector('.channel-vod-btn');
                if (vodBtn && ch.latest_vod && ch.latest_vod.id) {
                    vodBtn.addEventListener('click', (ev) => {
                        ev.stopPropagation();
                        loadUrlInPlayer(`https://www.twitch.tv/videos/${ch.latest_vod.id}`);
                    });
                }

                const pinBtn = li.querySelector('.channel-pin-btn');
                if (pinBtn) {
                    pinBtn.addEventListener('click', async (ev) => {
                        ev.stopPropagation();
                        try {
                            await fetch(`/api/channels/${encodeURIComponent(ch.login)}`, {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ pinned: !isPinned }),
                            });
                            loadChannelsList(false);
                            showToast(isPinned ? `${ch.display_name || ch.login} desfijado` : `${ch.display_name || ch.login} fijado arriba`);
                        } catch (err) {
                            console.warn('Error toggling channel pin', err);
                        }
                    });
                }

                const removeBtn = li.querySelector('.channel-remove-btn');
                if (removeBtn) {
                    removeBtn.addEventListener('click', async (ev) => {
                        ev.stopPropagation();
                        try {
                            await fetch(`/api/channels/${encodeURIComponent(ch.login)}`, { method: 'DELETE' });
                            loadChannelsList(false);
                            showToast(`Canal ${ch.display_name || ch.login} eliminado`);
                        } catch (err) {
                            console.warn('Error removing channel', err);
                        }
                    });
                }

                const openChannel = () => {
                    loadUrlInPlayer(`https://www.twitch.tv/${ch.login}`);
                };
                li.addEventListener('click', openChannel);
                li.addEventListener('keydown', (ev) => {
                    if (ev.key === 'Enter' || ev.key === ' ') {
                        ev.preventDefault();
                        openChannel();
                    }
                });

                channelsList.appendChild(li);
            });

            // Refresh history & re-render so synced live/final VOD durations & live badges appear
            await loadHistoryList();
        } catch (err) {
            console.warn('Failed to load channels', err);
        } finally {
            if (refreshChannelsBtn) refreshChannelsBtn.classList.remove('spinning');
        }
    };

    if (refreshChannelsBtn) {
        refreshChannelsBtn.addEventListener('click', () => loadChannelsList(true));
    }

    if (toggleAddChannelBtn && addChannelForm) {
        toggleAddChannelBtn.addEventListener('click', () => {
            const willShow = addChannelForm.classList.contains('hidden');
            addChannelForm.classList.toggle('hidden', !willShow);
            if (willShow && addChannelInput) addChannelInput.focus();
        });
    }

    if (addChannelForm && addChannelInput) {
        addChannelForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const val = addChannelInput.value.trim();
            if (!val) return;
            const submitBtn = document.getElementById('add-channel-submit');
            if (submitBtn) submitBtn.disabled = true;
            try {
                const res = await fetch('/api/channels', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ channel: val }),
                });
                const data = await res.json();
                if (!res.ok) {
                    showToast(data.error || 'No se pudo añadir el canal');
                } else {
                    addChannelInput.value = '';
                    addChannelForm.classList.add('hidden');
                    showToast(`Canal ${data.channel.display_name} guardado`);
                    loadChannelsList(false);
                }
            } catch {
                showToast('Error de red al guardar canal');
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        });
    }

    // =========================================================================
    // WATCH HISTORY SECTION (Spacious Cards + Filters + Live VOD Support)
    // =========================================================================
    const isEntryCompleted = (info) => {
        if (info.is_live_vod) return false;
        const dur = Number(info.duration || 0);
        const ts = Number(info.timestamp || 0);
        if (dur <= 0) return false;
        return (ts / dur) >= 0.97 || (dur > 120 && (dur - ts) <= 20);
    };

    const renderHistoryItems = () => {
        if (!historyList) return;
        historyList.innerHTML = '';

        const allEntries = Object.entries(cachedHistoryData || {});
        let inProgressCount = 0;
        let completedCount = 0;
        allEntries.forEach(([id, info]) => {
            const liveNow = liveArchiveIds.has(String(id));
            if (!liveNow && isEntryCompleted(info)) completedCount += 1;
            else inProgressCount += 1;
        });

        if (historyFilters) {
            const btnInProg = historyFilters.querySelector('[data-filter="in_progress"]');
            const btnComp = historyFilters.querySelector('[data-filter="completed"]');
            const btnAll = historyFilters.querySelector('[data-filter="all"]');
            if (btnInProg) btnInProg.textContent = inProgressCount > 0 ? `En curso (${inProgressCount})` : 'En curso';
            if (btnComp) btnComp.textContent = completedCount > 0 ? `Vistos (${completedCount})` : 'Vistos';
            if (btnAll) btnAll.textContent = allEntries.length > 0 ? `Todos (${allEntries.length})` : 'Todos';
        }

        if (allEntries.length === 0) {
            if (historyCountBadge) historyCountBadge.textContent = '0';
            historyList.innerHTML = '<li class="empty-sidebar-note">Sin videos recientes. Los directos con VOD y videos que reproduzcas guardarán aquí tu minuto exacto.</li>';
            return;
        }

        allEntries.sort((a, b) => (b[1].last_watched || 0) - (a[1].last_watched || 0));

        const filtered = allEntries.filter(([id, info]) => {
            const liveNow = liveArchiveIds.has(String(id));
            const done = !liveNow && isEntryCompleted(info);
            if (activeHistoryFilter === 'in_progress') return !done;
            if (activeHistoryFilter === 'completed') return done;
            return true;
        });

        if (historyCountBadge) historyCountBadge.textContent = filtered.length.toString();

        if (filtered.length === 0) {
            const emptyMsg = activeHistoryFilter === 'completed'
                ? 'Aún no tienes videos completados.'
                : 'Todo al día. Tus videos terminados están en la pestaña «Vistos».';
            historyList.innerHTML = `<li class="empty-sidebar-note">${emptyMsg}</li>`;
            return;
        }

        filtered.forEach(([id, info]) => {
            const li = document.createElement('li');
            const isYoutube = info.type === 'youtube';
            const isLiveNow = !isYoutube && liveArchiveIds.has(String(id));
            const isPlayingNow = String(currentVodId) === String(id);
            const completed = !isLiveNow && isEntryCompleted(info);

            li.className = `history-item${isPlayingNow ? ' is-playing' : ''}`;
            li.dataset.vodId = String(id);
            li.tabIndex = 0;

            const safeTitle = escapeHtml(info.title || `Video ${id}`);
            const channelLabel = info.channel ? ` • ${escapeHtml(info.channel)}` : '';
            let badgeClass = 'history-source-pill';
            let badgeText = `Twitch${channelLabel}`;
            if (isYoutube) {
                badgeClass += ' youtube';
                badgeText = `YouTube${channelLabel}`;
            } else if (isLiveNow) {
                badgeClass += ' live-now';
                badgeText = `● En directo${channelLabel}`;
            }

            let mediaThumbHtml = '';
            if (isYoutube) {
                const ytThumb = `https://i.ytimg.com/vi/${encodeURIComponent(id)}/mqdefault.jpg`;
                mediaThumbHtml = `<img class="history-yt-thumb" src="${ytThumb}" alt="" loading="lazy">`;
            } else if (info.avatar) {
                mediaThumbHtml = `<img class="history-avatar" src="${escapeHtml(info.avatar)}" alt="" loading="lazy">`;
            } else if (info.channel) {
                mediaThumbHtml = `<div class="history-avatar-fallback">${escapeHtml(info.channel.charAt(0))}</div>`;
            }

            const ts = Number(info.timestamp || 0);
            const dur = Number(info.duration || 0);
            const timeStr = formatTime(ts);
            const totalStr = dur > 0 ? formatTime(dur) : null;
            const lastWatchedStr = timeAgo(info.last_watched);

            const rawPct = dur > 0 ? Math.min(100, Math.round((ts / dur) * 100)) : 0;
            const barWidth = dur > 0 ? Math.min(100, Math.max(3, (ts / dur) * 100)) : 18;
            const fillClass = `history-progress-fill${completed ? ' completed' : (isYoutube ? ' youtube' : '')}`;

            const checkpointVal = Number(info.checkpoint || 0);
            const hasCheckpoint = checkpointVal >= 45 && Math.abs(ts - checkpointVal) > 90;

            li.innerHTML = `
                <div class="history-top-row">
                    <div class="history-badges">
                        <span class="${badgeClass}">${badgeText}</span>
                        ${isPlayingNow ? '<span class="history-playing-tag">Reproduciendo</span>' : ''}
                    </div>
                    <div class="history-top-right">
                        <span class="history-ago">${lastWatchedStr}</span>
                        <button class="history-delete-btn" type="button" title="Eliminar del historial" aria-label="Eliminar">&times;</button>
                    </div>
                </div>
                <div class="history-media-row">
                    ${mediaThumbHtml}
                    <div class="history-title" title="${safeTitle}">${safeTitle}</div>
                </div>
                <div class="history-progress-section">
                    <div class="history-progress-track">
                        <div class="${fillClass}" style="width:${barWidth}%"></div>
                    </div>
                    <div class="history-telemetry-row">
                        <span class="history-timecode"><strong>${timeStr}</strong>${totalStr ? ` / ${totalStr}` : ''}</span>
                        <div class="history-status-group">
                            ${hasCheckpoint ? `<button class="history-checkpoint-btn" type="button" title="Retomar en el marcador anterior (${formatTime(checkpointVal)})">↺ ${formatTime(checkpointVal)}</button>` : ''}
                            ${dur > 0
                                ? `<span class="history-pct-badge${completed ? ' completed' : ''}">${completed ? '✓ Visto' : `${rawPct}%`}</span>`
                                : `<span class="history-pct-badge">Guardado</span>`}
                        </div>
                    </div>
                </div>
            `;

            const deleteBtn = li.querySelector('.history-delete-btn');
            if (deleteBtn) {
                deleteBtn.addEventListener('click', async (ev) => {
                    ev.stopPropagation();
                    try {
                        await fetch(`/api/history/${encodeURIComponent(id)}`, { method: 'DELETE' });
                        loadHistoryList();
                        showToast('Eliminado del historial');
                    } catch (err) {
                        console.warn('Error deleting history item', err);
                    }
                });
            }

            const cpBtn = li.querySelector('.history-checkpoint-btn');
            if (cpBtn && hasCheckpoint) {
                cpBtn.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    const targetUrl = isYoutube
                        ? `https://www.youtube.com/watch?v=${id}`
                        : (isLiveNow && info.channel_login
                            ? `https://www.twitch.tv/${info.channel_login}`
                            : `https://www.twitch.tv/videos/${id}`);
                    loadUrlInPlayer(targetUrl, checkpointVal);
                });
            }

            const openHistoryItem = () => {
                const targetUrl = isYoutube
                    ? `https://www.youtube.com/watch?v=${id}`
                    : (isLiveNow && info.channel_login
                        ? `https://www.twitch.tv/${info.channel_login}`
                        : `https://www.twitch.tv/videos/${id}`);
                // Pass explicit resume timestamp when re-opening an in-progress item (even if still live!)
                const resumeTarget = completed ? 0 : ts;
                loadUrlInPlayer(targetUrl, resumeTarget);
            };

            li.addEventListener('click', openHistoryItem);
            li.addEventListener('keydown', (ev) => {
                if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    openHistoryItem();
                }
            });

            historyList.appendChild(li);
        });
    };

    // Update the currently playing history card in place every 15s so hover & keyboard focus never flicker
    const updateActiveHistoryCardInPlace = () => {
        if (!historyList || !currentVodId) return;
        const info = cachedHistoryData[currentVodId];
        if (!info) {
            renderHistoryItems();
            return;
        }
        const liveNow = liveArchiveIds.has(String(currentVodId));
        const completed = !liveNow && isEntryCompleted(info);
        const existingCard = historyList.querySelector(`.history-item[data-vod-id="${CSS.escape(String(currentVodId))}"]`);
        if (!existingCard || (activeHistoryFilter === 'in_progress' && completed)) {
            renderHistoryItems();
            return;
        }
        const ts = Number(info.timestamp || 0);
        const dur = Number(info.duration || 0);
        const barWidth = dur > 0 ? Math.min(100, Math.max(3, (ts / dur) * 100)) : 18;
        const rawPct = dur > 0 ? Math.min(100, Math.round((ts / dur) * 100)) : 0;

        const fillEl = existingCard.querySelector('.history-progress-fill');
        if (fillEl) fillEl.style.width = `${barWidth}%`;
        const timeEl = existingCard.querySelector('.history-timecode');
        if (timeEl) {
            timeEl.innerHTML = `<strong>${formatTime(ts)}</strong>${dur > 0 ? ` / ${formatTime(dur)}` : ''}`;
        }
        const pctEl = existingCard.querySelector('.history-pct-badge');
        if (pctEl && dur > 0) {
            pctEl.textContent = completed ? '✓ Visto' : `${rawPct}%`;
        }
        const agoEl = existingCard.querySelector('.history-ago');
        if (agoEl) agoEl.textContent = timeAgo(info.last_watched);
    };

    const loadHistoryList = async () => {
        try {
            const res = await fetch('/api/history');
            cachedHistoryData = await res.json();
            renderHistoryItems();
        } catch (e) {
            console.warn("Failed to load history list", e);
        }
    };

    if (historyFilters) {
        historyFilters.addEventListener('click', (e) => {
            const btn = e.target.closest('.filter-chip');
            if (!btn) return;
            activeHistoryFilter = btn.dataset.filter || 'all';
            historyFilters.querySelectorAll('.filter-chip').forEach((el) => {
                const isActive = el === btn;
                el.classList.toggle('active', isActive);
                el.setAttribute('aria-selected', isActive ? 'true' : 'false');
            });
            renderHistoryItems();
        });
    }

    loadHistoryList();
    loadChannelsList(false);

    // Refresh channel live statuses quietly every 90s when tab is visible
    setInterval(() => {
        if (document.visibilityState === 'visible') {
            loadChannelsList(false);
        }
    }, 90000);

    // =========================================================================
    // THEATER & TRUE CUSTOM FULLSCREEN (Zero Stuck Native Video Chrome!)
    // =========================================================================
    if (theaterBtn) {
        theaterBtn.addEventListener('click', () => {
            document.body.classList.toggle('theater-mode');
            const isTheater = document.body.classList.contains('theater-mode');
            if (theaterBtnText) theaterBtnText.textContent = isTheater ? 'Salir Cine' : 'Cine';
            showOsd(isTheater ? 'Modo Cine' : 'Vista Normal');
            window.dispatchEvent(new Event('resize'));
        });
    }

    const getFullscreenElement = () => {
        return document.fullscreenElement || document.webkitFullscreenElement || null;
    };

    const clearFsIdleTimer = () => {
        if (fsIdleTimer) {
            clearTimeout(fsIdleTimer);
            fsIdleTimer = null;
        }
        if (playerStage) playerStage.classList.remove('fs-idle');
    };

    const scheduleFsIdle = () => {
        clearFsIdleTimer();
        if (!getFullscreenElement() || !playerStage) return;
        fsIdleTimer = setTimeout(() => {
            if (!getFullscreenElement()) return;
            if (isPaused() || isDraggingTimeline) return;
            const activeTag = document.activeElement ? document.activeElement.tagName : '';
            if (activeTag === 'INPUT' || activeTag === 'SELECT') return;
            if (controlsPanel && controlsPanel.matches(':hover')) return;
            if (resumeLiveBanner && !resumeLiveBanner.classList.contains('hidden') && resumeLiveBanner.matches(':hover')) return;
            playerStage.classList.add('fs-idle');
        }, 2400);
    };

    const syncFullscreenUI = () => {
        const isFs = Boolean(getFullscreenElement());
        if (fsEnterIcon && fsExitIcon) {
            fsEnterIcon.classList.toggle('hidden', isFs);
            fsExitIcon.classList.toggle('hidden', !isFs);
        }
        // Blur any active button/video so browser focus states never linger in fullscreen
        if (document.activeElement && document.activeElement !== document.body) {
            const tag = document.activeElement.tagName;
            if (tag !== 'INPUT') {
                try { document.activeElement.blur(); } catch {}
            }
        }
        if (isFs) scheduleFsIdle();
        else clearFsIdleTimer();
    };

    const toggleFullscreen = async () => {
        const currentFs = getFullscreenElement();
        if (currentFs) {
            try {
                if (document.exitFullscreen) await document.exitFullscreen();
                else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
            } catch (err) {
                console.warn('Error exiting fullscreen:', err);
            }
            return;
        }

        const targetEl = playerStage || playerWrapper;
        try {
            if (targetEl.requestFullscreen) await targetEl.requestFullscreen();
            else if (targetEl.webkitRequestFullscreen) targetEl.webkitRequestFullscreen();
        } catch (err) {
            console.warn('Error entering fullscreen:', err);
        }
    };

    document.addEventListener('fullscreenchange', syncFullscreenUI);
    document.addEventListener('webkitfullscreenchange', syncFullscreenUI);

    if (playerStage) {
        ['pointermove', 'pointerdown', 'wheel'].forEach((evtName) => {
            playerStage.addEventListener(evtName, () => {
                if (getFullscreenElement()) scheduleFsIdle();
            }, { passive: true });
        });
    }

    if (fullscreenBtn) {
        fullscreenBtn.addEventListener('click', () => toggleFullscreen());
    }

    // Clean Single-Click (Play/Pause) vs Double-Click (Fullscreen) on Video Stage
    if (playerWrapper) {
        playerWrapper.addEventListener('click', (e) => {
            if (!hasLoadedMedia || activePlatform !== 'twitch') return;
            if (playerPlaceholder && !playerPlaceholder.classList.contains('hidden')) return;
            if (e.target !== video && e.target !== playerWrapper) return;

            if (videoClickTimer) {
                clearTimeout(videoClickTimer);
                videoClickTimer = null;
                return;
            }
            videoClickTimer = setTimeout(() => {
                videoClickTimer = null;
                togglePlayPause(true);
            }, 200);
        });

        playerWrapper.addEventListener('dblclick', (e) => {
            if (!hasLoadedMedia || activePlatform !== 'twitch') return;
            if (e.target !== video && e.target !== playerWrapper) return;
            e.preventDefault();
            if (videoClickTimer) {
                clearTimeout(videoClickTimer);
                videoClickTimer = null;
            }
            toggleFullscreen();
        });
    }

    // Picture-in-Picture
    const togglePiP = async () => {
        if (activePlatform !== 'twitch' || video.classList.contains('hidden')) {
            showToast('Picture-in-Picture disponible en streams de Twitch');
            return;
        }
        try {
            if (document.pictureInPictureElement) {
                await document.exitPictureInPicture();
                showOsd('Salir de PiP');
            } else if (video.requestPictureInPicture) {
                await video.requestPictureInPicture();
                showOsd('Picture-in-Picture');
            }
        } catch (err) {
            console.warn('PiP error:', err);
        }
    };

    if (pipBtn) {
        pipBtn.addEventListener('click', () => togglePiP());
    }

    // =========================================================================
    // AUDIO, SPEED & QUALITY CONTROLS
    // =========================================================================
    const getVolume = () => {
        if (activePlatform === 'youtube' && ytPlayer && ytPlayer.getVolume) {
            return (ytPlayer.getVolume() || 0) / 100;
        }
        return video.volume;
    };

    const isMuted = () => {
        if (activePlatform === 'youtube' && ytPlayer && ytPlayer.isMuted) {
            return ytPlayer.isMuted();
        }
        return video.muted;
    };

    const syncVolumeUI = () => {
        const muted = isMuted();
        const volPct = muted ? 0 : Math.round(getVolume() * 100);
        if (volumeSlider) volumeSlider.value = volPct;
        if (volumeLabel) volumeLabel.textContent = `${volPct}%`;
        if (volIconHigh && volIconMuted) {
            volIconHigh.classList.toggle('hidden', muted || volPct === 0);
            volIconMuted.classList.toggle('hidden', !(muted || volPct === 0));
        }
    };

    const setVolume = (val, showHud = true) => {
        const clamped = Math.max(0, Math.min(1, val));
        if (activePlatform === 'youtube' && ytPlayer && ytPlayer.setVolume) {
            if (clamped > 0 && ytPlayer.isMuted && ytPlayer.isMuted()) ytPlayer.unMute();
            ytPlayer.setVolume(Math.round(clamped * 100));
        } else {
            video.volume = clamped;
            if (clamped > 0 && video.muted) video.muted = false;
        }
        localStorage.setItem('witchVolume', clamped.toString());
        syncVolumeUI();
        if (showHud) {
            showOsd(
                `Volumen ${Math.round(clamped * 100)}%`,
                '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>'
            );
        }
    };

    const toggleMute = () => {
        if (activePlatform === 'youtube' && ytPlayer && ytPlayer.isMuted) {
            if (ytPlayer.isMuted()) {
                ytPlayer.unMute();
                showOsd('Sonido activado', '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>');
            } else {
                ytPlayer.mute();
                showOsd('Silenciado', '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>');
            }
        } else {
            video.muted = !video.muted;
            showOsd(
                video.muted ? 'Silenciado' : `Volumen ${Math.round(video.volume * 100)}%`,
                video.muted
                    ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>'
                    : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>'
            );
        }
        syncVolumeUI();
    };

    const savedVol = parseFloat(localStorage.getItem('witchVolume'));
    if (!isNaN(savedVol) && savedVol >= 0 && savedVol <= 1) {
        video.volume = savedVol;
        syncVolumeUI();
    }

    if (muteBtn) muteBtn.addEventListener('click', toggleMute);
    if (volumeSlider) {
        volumeSlider.addEventListener('input', (e) => {
            setVolume(parseInt(e.target.value, 10) / 100, false);
        });
    }
    video.addEventListener('volumechange', syncVolumeUI);

    const setPlaybackSpeed = (rate, showHud = true) => {
        const clampedRate = Math.max(0.25, Math.min(2, rate));
        if (activePlatform === 'youtube' && ytPlayer && ytPlayer.setPlaybackRate) {
            ytPlayer.setPlaybackRate(clampedRate);
        } else {
            video.playbackRate = clampedRate;
        }
        if (speedSelect) speedSelect.value = clampedRate.toString();
        if (showHud) showOsd(`Velocidad ${clampedRate}x`);
    };

    const stepPlaybackSpeed = (dir) => {
        const current = activePlatform === 'youtube' && ytPlayer && ytPlayer.getPlaybackRate
            ? ytPlayer.getPlaybackRate()
            : video.playbackRate || 1;
        let idx = SPEED_STEPS.indexOf(current);
        if (idx === -1) idx = SPEED_STEPS.indexOf(1);
        const nextIdx = Math.max(0, Math.min(SPEED_STEPS.length - 1, idx + dir));
        setPlaybackSpeed(SPEED_STEPS[nextIdx], true);
    };

    if (speedSelect) {
        speedSelect.addEventListener('change', (e) => {
            setPlaybackSpeed(parseFloat(e.target.value) || 1, true);
        });
    }

    const formatHlsLevelLabel = (lvl, isBest = false) => {
        const h = lvl.height ? `${lvl.height}p` : 'Source';
        const fps = lvl.frameRate && lvl.frameRate > 30 ? `${Math.round(lvl.frameRate)}` : '';
        return `${h}${fps}${isBest ? ' (Máx)' : ''}`;
    };

    if (qualitySelect) {
        qualitySelect.addEventListener('change', (e) => {
            if (!hls || !hls.levels) return;
            const idx = parseInt(e.target.value, 10);
            hls.currentLevel = idx;
            hls.nextLevel = idx;
            hls.loadLevel = idx;
            if (idx === -1) {
                showOsd('Calidad Auto');
            } else if (hls.levels[idx]) {
                const label = formatHlsLevelLabel(hls.levels[idx]);
                if (streamQualityBadge) streamQualityBadge.textContent = label;
                showOsd(`Calidad ${label}`);
            }
        });
    }

    // =========================================================================
    // CORE PLAYER GETTERS,HLS DVR ENGINE & CHECKPOINT UI
    // =========================================================================
    const getSeekableRange = () => {
        if (activePlatform === 'youtube') {
            const dur = ytPlayer && ytPlayer.getDuration ? ytPlayer.getDuration() || 0 : 0;
            return { start: 0, end: dur };
        }
        if (isLiveMode) {
            if (video.seekable && video.seekable.length > 0) {
                return {
                    start: video.seekable.start(0),
                    end: video.seekable.end(video.seekable.length - 1)
                };
            }
            const dur = isFinite(video.duration) ? video.duration : 0;
            return { start: 0, end: dur };
        }
        const dur = isFinite(video.duration) ? video.duration : 0;
        return { start: 0, end: dur };
    };

    const getDuration = () => {
        const range = getSeekableRange();
        return Math.max(0, range.end - range.start);
    };

    const getCurrentTime = () => {
        if (activePlatform === 'youtube' && ytPlayer && ytPlayer.getCurrentTime) {
            return ytPlayer.getCurrentTime() || 0;
        }
        return video.currentTime || 0;
    };

    const seekTo = (time) => {
        if (activePlatform === 'youtube' && ytPlayer && ytPlayer.seekTo) {
            ytPlayer.seekTo(time, true);
        } else {
            video.currentTime = time;
        }
    };

    const syncPlayPauseIcons = (paused) => {
        if (iconPlay && iconPause) {
            iconPlay.classList.toggle('hidden', !paused);
            iconPause.classList.toggle('hidden', paused);
        }
        if (paused) clearFsIdleTimer();
        else if (getFullscreenElement()) scheduleFsIdle();
    };

    const playVideo = () => {
        if (activePlatform === 'youtube' && ytPlayer && ytPlayer.playVideo) {
            ytPlayer.playVideo();
        } else {
            video.play().catch(() => {});
        }
        syncPlayPauseIcons(false);
    };

    const pauseVideo = () => {
        if (activePlatform === 'youtube' && ytPlayer && ytPlayer.pauseVideo) {
            ytPlayer.pauseVideo();
        } else {
            video.pause();
        }
        syncPlayPauseIcons(true);
    };

    const isPaused = () => {
        if (activePlatform === 'youtube' && ytPlayer && ytPlayer.getPlayerState) {
            return ytPlayer.getPlayerState() !== YT.PlayerState.PLAYING;
        }
        return video.paused;
    };

    const togglePlayPause = (showHud = true) => {
        if (!hasLoadedMedia) return;
        if (isPaused()) {
            playVideo();
            if (showHud) showOsd('Reproducir', '<polygon points="6 4 20 12 6 20 6 4" fill="currentColor"/>');
        } else {
            pauseVideo();
            if (showHud) showOsd('Pausa', '<rect x="6" y="4" width="4" height="16" fill="currentColor"/><rect x="14" y="4" width="4" height="16" fill="currentColor"/>');
        }
    };

    const showBufferingSpinner = () => {
        if (!playerBuffering || !hasLoadedMedia || activePlatform !== 'twitch') return;
        if (bufferingTimer) clearTimeout(bufferingTimer);
        bufferingTimer = setTimeout(() => {
            if (!video.paused) playerBuffering.classList.remove('hidden');
        }, 180);
    };

    const hideBufferingSpinner = () => {
        if (bufferingTimer) {
            clearTimeout(bufferingTimer);
            bufferingTimer = null;
        }
        if (playerBuffering) playerBuffering.classList.add('hidden');
    };

    video.addEventListener('waiting', showBufferingSpinner);
    video.addEventListener('seeking', showBufferingSpinner);
    ['playing', 'canplay', 'seeked', 'pause', 'ended', 'error'].forEach((evt) => {
        video.addEventListener(evt, hideBufferingSpinner);
    });

    video.addEventListener('play', () => syncPlayPauseIcons(false));
    video.addEventListener('pause', () => {
        syncPlayPauseIcons(true);
        if (isLiveMode) updateLiveStatusUI();
    });

    const selectBestHlsLevel = (levels) => {
        if (!levels || levels.length === 0) return -1;
        let bestIdx = levels.length - 1;
        let bestScore = -1;

        levels.forEach((lvl, idx) => {
            const videoAttr = (lvl.attrs && lvl.attrs.VIDEO) ? String(lvl.attrs.VIDEO).toLowerCase() : '';
            const lvlName = (lvl.name || '').toLowerCase();
            const isSource = (videoAttr === 'chunked' || lvlName.includes('source') || lvlName.includes('chunked')) ? 1 : 0;
            const pixels = (lvl.width || 0) * (lvl.height || 0) || ((lvl.height || 0) * (lvl.height || 0));
            const fps = lvl.frameRate || 30;
            const bitrate = lvl.bitrate || 0;

            const score = (isSource * 1e15) + (pixels * 1e7) + (fps * 1e5) + (bitrate / 100);
            if (score >= bestScore) {
                bestScore = score;
                bestIdx = idx;
            }
        });

        return bestIdx;
    };

    const populateQualityMenu = (levels, bestIdx) => {
        if (!qualitySelect || !qualitySelectWrap) return;
        if (!levels || levels.length <= 1) {
            qualitySelectWrap.classList.add('hidden');
            return;
        }
        qualitySelect.innerHTML = '';
        const indexed = levels.map((lvl, idx) => ({ lvl, idx }));
        indexed.sort((a, b) => (b.lvl.height || 0) - (a.lvl.height || 0) || (b.lvl.bitrate || 0) - (a.lvl.bitrate || 0));
        indexed.forEach(({ lvl, idx }) => {
            const opt = document.createElement('option');
            opt.value = String(idx);
            opt.textContent = formatHlsLevelLabel(lvl, idx === bestIdx);
            if (idx === bestIdx) opt.selected = true;
            qualitySelect.appendChild(opt);
        });
        const autoOpt = document.createElement('option');
        autoOpt.value = '-1';
        autoOpt.textContent = 'Auto';
        qualitySelect.appendChild(autoOpt);
        qualitySelectWrap.classList.remove('hidden');
    };

    const attachHlsSource = (sourceUrl, { onReady = null, onFatalFallback = null, autoLiveDetect = false, startPosition = -1 } = {}) => {
        if (hls) {
            hls.destroy();
            hls = null;
        }
        let readyFired = false;

        if (Hls.isSupported()) {
            hls = new Hls({
                startPosition: (typeof startPosition === 'number' && startPosition > 0) ? startPosition : -1,
                liveSyncDurationCount: 2,
                // Disable forced latency catchup so rewinding hours back in Live DVR never snaps back automatically
                liveMaxLatencyDurationCount: Infinity,
                backBufferLength: 7200,
                capLevelToPlayerSize: false,
                abrEwmaDefaultEstimate: 50000000,
            });
            hls.loadSource(sourceUrl);
            hls.attachMedia(video);

            hls.on(Hls.Events.MANIFEST_PARSED, (event, data) => {
                if (data.levels && data.levels.length > 0) {
                    const bestLevel = selectBestHlsLevel(data.levels);
                    if (bestLevel >= 0) {
                        hls.startLevel = bestLevel;
                        hls.currentLevel = bestLevel;
                        hls.nextLevel = bestLevel;
                        hls.loadLevel = bestLevel;

                        populateQualityMenu(data.levels, bestLevel);
                        const chosen = data.levels[bestLevel];
                        if (streamQualityBadge && chosen) {
                            streamQualityBadge.textContent = formatHlsLevelLabel(chosen, true);
                            streamQualityBadge.classList.remove('hidden');
                        }
                    }
                }
            });

            hls.on(Hls.Events.LEVEL_LOADED, (event, data) => {
                // If user opened an active broadcast via VOD URL, auto-enable Live DVR UI!
                if (autoLiveDetect && data && data.details && data.details.live && !isLiveMode) {
                    isUsingDvrSource = true;
                    setLiveMode(true, true);
                    if (platformBadge) {
                        platformBadge.textContent = 'Twitch Live DVR';
                        platformBadge.classList.add('live');
                    }
                    if (!video.dataset.startTs && hls && typeof hls.liveSyncPosition === 'number' && hls.liveSyncPosition > 0) {
                        video.currentTime = hls.liveSyncPosition;
                    }
                }
                if (!readyFired) {
                    readyFired = true;
                    if (onReady) onReady(data.details);
                    else video.play().catch(() => {});
                }
            });

            let netRetryCount = 0;
            hls.on(Hls.Events.FRAG_LOADED, () => {
                netRetryCount = 0;
            });

            hls.on(Hls.Events.ERROR, (event, errData) => {
                if (errData.fatal) {
                    if (errData.type === Hls.ErrorTypes.MEDIA_ERROR) {
                        hls.recoverMediaError();
                    } else if (!readyFired && onFatalFallback) {
                        onFatalFallback();
                    } else if (readyFired && errData.type === Hls.ErrorTypes.NETWORK_ERROR) {
                        const httpCode = errData.response && errData.response.code ? Number(errData.response.code) : 0;
                        if (netRetryCount < 2 && httpCode !== 401 && httpCode !== 403) {
                            netRetryCount += 1;
                            setTimeout(() => {
                                if (hls) hls.startLoad();
                            }, 1000 * netRetryCount);
                        } else if (currentResolvedUrl && (Date.now() - lastTokenRefreshAt) > 20000) {
                            lastTokenRefreshAt = Date.now();
                            const resumeSpot = getCurrentTime();
                            showToast('Renovando sesión del stream...');
                            loadUrlInPlayer(currentResolvedUrl, resumeSpot > 5 ? resumeSpot : null);
                        } else {
                            hideBufferingSpinner();
                            showError("El stream se encontró, pero la reproducción se interrumpió o ha finalizado.");
                            loadBtn.disabled = false;
                        }
                    } else {
                        hideBufferingSpinner();
                        showError("El stream se encontró, pero la reproducción se interrumpió o ha finalizado.");
                        loadBtn.disabled = false;
                    }
                }
            });
        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
            video.src = sourceUrl;
            video.addEventListener('loadedmetadata', () => {
                readyFired = true;
                if (onReady) onReady(null);
                else video.play().catch(() => {});
            }, { once: true });
        } else {
            showError("Tu navegador no soporta reproducción HLS.");
        }
    };

    const switchToLiveDvr = (secondsBehindLive) => {
        if (!liveDvrUrl || isUsingDvrSource) return false;
        isUsingDvrSource = true;
        showOsd('Cargando línea de tiempo DVR...');
        attachHlsSource(liveDvrUrl, {
            onReady: () => {
                const applySeek = () => {
                    const range = getSeekableRange();
                    const target = Math.max(range.start, range.end - secondsBehindLive);
                    video.currentTime = target;
                    video.play().catch(() => {});
                    updateLiveStatusUI();
                };
                if (video.readyState >= 1) applySeek();
                else video.addEventListener('loadedmetadata', applySeek, { once: true });
            },
            onFatalFallback: () => {
                isUsingDvrSource = false;
                if (liveStreamUrl) attachHlsSource(liveStreamUrl);
            }
        });
        return true;
    };

    const jumpToLiveEdge = () => {
        if (!isLiveMode) return;
        const prevPos = pendingResumeTs !== null ? pendingResumeTs : getCurrentTime();
        pendingResumeTs = null;
        liveSaveHoldUntil = 0;
        if (resumeLiveBanner) resumeLiveBanner.classList.add('hidden');

        setPlaybackSpeed(1, false);
        const range = getSeekableRange();
        const syncPos = (hls && typeof hls.liveSyncPosition === 'number' && hls.liveSyncPosition > 0)
            ? hls.liveSyncPosition
            : Math.max(range.start, range.end - (isUsingDvrSource ? 12 : 2));
        seekTo(syncPos);
        playVideo();
        showOsd('EN VIVO • Al último');
        updateLiveStatusUI();

        if (isUsingDvrSource && canTrackCurrentMedia()) {
            const jumpedAhead = (syncPos - prevPos) > 300 && prevPos >= 60;
            saveHistory(syncPos).then(() => {
                loadHistoryList();
                if (jumpedAhead && currentCheckpointTs) {
                    showToast(`Marcador guardado en ${formatTime(currentCheckpointTs)}`);
                }
            });
        }
    };

    if (liveEdgeBtn) liveEdgeBtn.addEventListener('click', jumpToLiveEdge);
    if (timelineLiveBtn) timelineLiveBtn.addEventListener('click', jumpToLiveEdge);

    // Checkpoint UI Helpers
    const updateCheckpointUI = () => {
        const range = getSeekableRange();
        const span = range.end - range.start;
        const cur = getCurrentTime();
        const validCp = currentCheckpointTs && currentCheckpointTs >= 45 && span > 0 && currentCheckpointTs < range.end - 30 && Math.abs(cur - currentCheckpointTs) > 60;

        if (timelineCheckpoint) {
            if (validCp) {
                const pct = Math.max(0, Math.min(100, ((currentCheckpointTs - range.start) / span) * 100));
                timelineCheckpoint.style.left = `${pct}%`;
                timelineCheckpoint.title = `Marcador anterior: ${formatTime(currentCheckpointTs)}`;
                timelineCheckpoint.classList.remove('hidden');
            } else {
                timelineCheckpoint.classList.add('hidden');
            }
        }

        if (checkpointJumpPill && checkpointJumpText) {
            if (validCp) {
                checkpointJumpText.textContent = `↺ Marcador ${formatTime(currentCheckpointTs)}`;
                checkpointJumpPill.classList.remove('hidden');
            } else {
                checkpointJumpPill.classList.add('hidden');
            }
        }
    };

    if (checkpointJumpPill) {
        checkpointJumpPill.addEventListener('click', () => {
            if (!currentCheckpointTs) return;
            const target = currentCheckpointTs;
            currentCheckpointTs = null;
            pendingResumeTs = null;
            liveSaveHoldUntil = 0;
            if (resumeLiveBanner) resumeLiveBanner.classList.add('hidden');
            seekTo(target);
            playVideo();
            showOsd(`↺ ${formatTime(target)}`);
            saveHistory(target, { clearCheckpoint: true }).then(() => loadHistoryList());
            updateCheckpointUI();
        });
    }

    if (resumeLiveStayBtn) {
        resumeLiveStayBtn.addEventListener('click', () => {
            pendingResumeTs = null;
            liveSaveHoldUntil = 0;
            if (resumeLiveBanner) resumeLiveBanner.classList.add('hidden');
            playVideo();
            showOsd(`Siguiendo desde ${formatTime(getCurrentTime())}`);
            saveHistory(getCurrentTime()).then(() => renderHistoryItems());
        });
    }

    if (resumeLiveJumpBtn) {
        resumeLiveJumpBtn.addEventListener('click', () => {
            jumpToLiveEdge();
        });
    }

    const updateLiveStatusUI = () => {
        if (!isLiveMode) return;
        const range = getSeekableRange();
        const span = Math.max(0, range.end - range.start);
        const cur = getCurrentTime();
        const behindSeconds = Math.max(0, range.end - cur);
        const liveThreshold = isUsingDvrSource ? 24 : 8;
        const atLiveEdge = !video.paused && behindSeconds <= liveThreshold;

        if (liveEdgeBtn) {
            liveEdgeBtn.classList.toggle('at-live', atLiveEdge);
            liveEdgeBtn.classList.toggle('behind-live', !atLiveEdge);
        }
        if (timelineLiveBtn) {
            timelineLiveBtn.classList.toggle('at-live', atLiveEdge);
            timelineLiveBtn.classList.toggle('behind-live', !atLiveEdge);
        }

        const relCurrent = Math.max(0, cur - range.start);
        currentTimeEl.textContent = formatTime(relCurrent);

        if (atLiveEdge) {
            if (liveEdgeLabel) liveEdgeLabel.textContent = 'EN VIVO';
            if (liveBehindBadge) liveBehindBadge.classList.add('hidden');
            if (timelineLiveText) timelineLiveText.textContent = 'EN VIVO • AL DÍA';
            totalTimeEl.textContent = span > 60 ? `${formatTime(span)} (EN VIVO)` : 'EN VIVO';
        } else {
            const behindFormatted = formatShortTime(behindSeconds);
            if (liveEdgeLabel) liveEdgeLabel.textContent = `-${behindFormatted}`;
            if (liveBehindBadge) liveBehindBadge.classList.remove('hidden');
            if (timelineLiveText) timelineLiveText.textContent = `-${behindFormatted} • IR AL ÚLTIMO ⏭`;
            totalTimeEl.textContent = span > 60 ? `${formatTime(span)} (-${behindFormatted})` : `-${behindFormatted} del directo`;
        }
        updateCheckpointUI();
    };

    // =========================================================================
    // SKIP, TIMELINE SCRUBBER (Unified Pointer Events) & KEYBOARD SHORTCUTS
    // =========================================================================
    const skip = (amount) => {
        if (!hasLoadedMedia) return;
        const range = getSeekableRange();
        const span = range.end - range.start;

        if (isLiveMode) {
            const cur = getCurrentTime();
            const target = cur + amount;

            if (amount < 0 && target < range.start + 1 && !isUsingDvrSource && liveDvrUrl) {
                const currentBehind = Math.max(0, range.end - cur);
                switchToLiveDvr(currentBehind + Math.abs(amount));
                return;
            }

            if (amount > 0 && target >= range.end - 2) {
                jumpToLiveEdge();
                return;
            }

            const clamped = Math.max(range.start, Math.min(range.end - 0.5, target));
            seekTo(clamped);
            showOsd(`${amount > 0 ? '+' : ''}${amount}s`);
            updateLiveStatusUI();
            return;
        }

        if (span <= 0) return;
        let newTime = getCurrentTime() + amount;
        if (newTime < range.start) newTime = range.start;
        if (newTime > range.end) newTime = range.end;
        seekTo(newTime);
        showOsd(`${amount > 0 ? '+' : ''}${amount}s`);
    };

    document.getElementById('skip-back-3').addEventListener('click', () => skip(-skipIntervals.backward[0]));
    document.getElementById('skip-back-2').addEventListener('click', () => skip(-skipIntervals.backward[1]));
    document.getElementById('skip-back-1').addEventListener('click', () => skip(-skipIntervals.backward[2]));

    document.getElementById('skip-fwd-1').addEventListener('click', () => skip(skipIntervals.forward[0]));
    document.getElementById('skip-fwd-2').addEventListener('click', () => skip(skipIntervals.forward[1]));
    document.getElementById('skip-fwd-3').addEventListener('click', () => skip(skipIntervals.forward[2]));

    playPauseBtn.addEventListener('click', () => togglePlayPause(true));

    const updateTimelineUI = () => {
        if (!timelineProgress || !timelineThumb) return;
        const range = getSeekableRange();
        const span = range.end - range.start;
        const cur = getCurrentTime();

        timelineProgress.classList.toggle('live-edge-mode', isLiveMode);

        if (span <= 0) {
            timelineProgress.style.width = isLiveMode ? '100%' : '0%';
            timelineThumb.style.left = isLiveMode ? '100%' : '0%';
            return;
        }

        const pct = Math.max(0, Math.min(100, ((cur - range.start) / span) * 100));
        timelineProgress.style.width = `${pct}%`;
        timelineThumb.style.left = `${pct}%`;

        if (timelineBuffer && activePlatform === 'twitch' && video.buffered && video.buffered.length > 0) {
            const bufEnd = video.buffered.end(video.buffered.length - 1);
            const bufPct = Math.max(0, Math.min(100, ((bufEnd - range.start) / span) * 100));
            timelineBuffer.style.width = `${bufPct}%`;
        }
        updateCheckpointUI();
    };

    if (timelineBarWrap) {
        const getFractionFromEvent = (ev) => {
            const rect = timelineBarWrap.getBoundingClientRect();
            const clientX = typeof ev.clientX === 'number' ? ev.clientX : (ev.touches && ev.touches[0] ? ev.touches[0].clientX : rect.left);
            return Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
        };

        const previewTimeline = (ev) => {
            const frac = getFractionFromEvent(ev);
            const range = getSeekableRange();
            const span = range.end - range.start;
            if (timelineTooltip && span > 0) {
                timelineTooltip.classList.remove('hidden');
                timelineTooltip.style.left = `${frac * 100}%`;
                const posTime = formatTime(range.start + frac * span);
                if (isLiveMode) {
                    const behind = Math.round((1 - frac) * span);
                    timelineTooltip.textContent = behind <= 10 ? `${posTime} • EN VIVO` : `${posTime} (-${formatShortTime(behind)})`;
                } else {
                    timelineTooltip.textContent = posTime;
                }
            }
        };

        const commitTimelineSeek = (ev) => {
            if (!hasLoadedMedia) return;
            const frac = getFractionFromEvent(ev);
            const range = getSeekableRange();
            const span = range.end - range.start;

            if (isLiveMode && !isUsingDvrSource && liveDvrUrl && span < 120 && frac < 0.85) {
                const targetBehind = Math.max(15, Math.round((1 - frac) * 300));
                switchToLiveDvr(targetBehind);
                return;
            }

            if (span <= 0) return;
            if (isLiveMode && frac >= 0.99) {
                jumpToLiveEdge();
                return;
            }
            if (pendingResumeTs !== null) {
                pendingResumeTs = null;
                if (resumeLiveBanner) resumeLiveBanner.classList.add('hidden');
            }
            const targetTime = range.start + frac * span;
            seekTo(targetTime);
            if (isLiveMode) updateLiveStatusUI();
            updateTimelineUI();
        };

        timelineBarWrap.addEventListener('pointermove', (ev) => {
            previewTimeline(ev);
            if (isDraggingTimeline) commitTimelineSeek(ev);
        });
        timelineBarWrap.addEventListener('pointerleave', () => {
            if (timelineTooltip && !isDraggingTimeline) timelineTooltip.classList.add('hidden');
        });
        timelineBarWrap.addEventListener('pointerdown', (ev) => {
            isDraggingTimeline = true;
            try { timelineBarWrap.setPointerCapture(ev.pointerId); } catch {}
            commitTimelineSeek(ev);
        });
        timelineBarWrap.addEventListener('pointerup', (ev) => {
            if (isDraggingTimeline) {
                isDraggingTimeline = false;
                try { timelineBarWrap.releasePointerCapture(ev.pointerId); } catch {}
                if (timelineTooltip) timelineTooltip.classList.add('hidden');
                saveHistory(getCurrentTime());
            }
        });
    }

    // Shortcuts Modal
    const toggleShortcutsModal = (forceState = null) => {
        if (!shortcutsModal) return;
        const shouldShow = forceState !== null ? forceState : shortcutsModal.classList.contains('hidden');
        shortcutsModal.classList.toggle('hidden', !shouldShow);
        if (shouldShow && closeShortcutsBtn) {
            closeShortcutsBtn.focus();
        } else if (!shouldShow && shortcutsBtn) {
            shortcutsBtn.focus();
        }
    };

    if (shortcutsBtn) shortcutsBtn.addEventListener('click', () => toggleShortcutsModal());
    if (closeShortcutsBtn) closeShortcutsBtn.addEventListener('click', () => toggleShortcutsModal(false));
    if (shortcutsModal) {
        shortcutsModal.addEventListener('click', (e) => {
            if (e.target === shortcutsModal) toggleShortcutsModal(false);
        });
    }

    window.addEventListener('keydown', (e) => {
        if (getFullscreenElement()) scheduleFsIdle();

        const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable) {
            if (e.key === 'Escape') e.target.blur();
            return;
        }
        if (e.ctrlKey || e.altKey || e.metaKey) return;

        const key = e.key;
        const lower = key.toLowerCase();

        const repeatableKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ',', '.'];
        if (e.repeat && !repeatableKeys.includes(key)) return;

        if (key === 'Escape') {
            if (shortcutsModal && !shortcutsModal.classList.contains('hidden')) {
                e.preventDefault();
                toggleShortcutsModal(false);
                return;
            }
            if (document.body.classList.contains('theater-mode') && !getFullscreenElement()) {
                e.preventDefault();
                theaterBtn.click();
                return;
            }
            return;
        }

        if (key === '?') {
            e.preventDefault();
            toggleShortcutsModal();
            return;
        }

        if (key === '/') {
            e.preventDefault();
            if (getFullscreenElement() && document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            }
            if (urlInput) {
                urlInput.focus();
                urlInput.select();
            }
            return;
        }

        if (key === ' ' || e.code === 'Space' || lower === 'k') {
            if ((key === ' ' || e.code === 'Space') && (tag === 'BUTTON' || tag === 'A' || (e.target && e.target.getAttribute && e.target.getAttribute('tabindex') === '0'))) {
                return;
            }
            e.preventDefault();
            togglePlayPause(true);
        } else if (key === 'ArrowLeft') {
            e.preventDefault();
            const amount = e.shiftKey ? skipIntervals.backward[0] : skipIntervals.backward[2];
            skip(-amount);
        } else if (key === 'ArrowRight') {
            e.preventDefault();
            const amount = e.shiftKey ? skipIntervals.forward[2] : skipIntervals.forward[0];
            skip(amount);
        } else if (lower === 'j') {
            e.preventDefault();
            skip(-skipIntervals.backward[1]);
        } else if (lower === 'l') {
            e.preventDefault();
            if (e.shiftKey && isLiveMode) {
                jumpToLiveEdge();
            } else {
                skip(skipIntervals.forward[1]);
            }
        } else if (key === 'ArrowUp') {
            e.preventDefault();
            setVolume(getVolume() + 0.05, true);
        } else if (key === 'ArrowDown') {
            e.preventDefault();
            setVolume(getVolume() - 0.05, true);
        } else if (lower === 'm') {
            e.preventDefault();
            toggleMute();
        } else if (lower === 'f') {
            e.preventDefault();
            toggleFullscreen();
        } else if (lower === 't') {
            e.preventDefault();
            if (theaterBtn) theaterBtn.click();
        } else if (lower === 'p' || lower === 'i') {
            e.preventDefault();
            togglePiP();
        } else if (key === 'Home') {
            e.preventDefault();
            const range = getSeekableRange();
            seekTo(range.start);
            showOsd('Inicio (00:00)');
        } else if (key === 'End') {
            e.preventDefault();
            if (isLiveMode) {
                jumpToLiveEdge();
            } else {
                const range = getSeekableRange();
                if (range.end > 0) seekTo(Math.max(0, range.end - 1));
            }
        } else if (key === '<' || key === '[') {
            e.preventDefault();
            stepPlaybackSpeed(-1);
        } else if (key === '>' || key === ']') {
            e.preventDefault();
            stepPlaybackSpeed(1);
        } else if ((key === ',' || key === '.') && isPaused()) {
            e.preventDefault();
            const frameStep = key === '.' ? (1 / 30) : -(1 / 30);
            seekTo(Math.max(0, getCurrentTime() + frameStep));
            showOsd(key === '.' ? '+1 frame' : '-1 frame');
        } else if (/^[0-9]$/.test(key) && !e.shiftKey) {
            e.preventDefault();
            const pct = parseInt(key, 10) * 10;
            const range = getSeekableRange();
            const span = range.end - range.start;
            if (span > 0) {
                if (isLiveMode && !isUsingDvrSource && liveDvrUrl && span < 120 && pct < 90) {
                    switchToLiveDvr(Math.round(((100 - pct) / 100) * 300));
                    return;
                }
                seekTo(range.start + (span * (pct / 100)));
                showOsd(`${pct}%`);
            }
        }
    }, true);

    clearCacheBtn.addEventListener('click', async () => {
        const labelSpan = clearCacheBtn.querySelector('span');
        if (!clearCacheBtn.classList.contains('confirming')) {
            clearCacheBtn.classList.add('confirming');
            if (labelSpan) labelSpan.textContent = '¿Confirmar?';
            if (clearConfirmTimer) clearTimeout(clearConfirmTimer);
            clearConfirmTimer = setTimeout(() => {
                clearCacheBtn.classList.remove('confirming');
                if (labelSpan) labelSpan.textContent = 'Limpiar';
            }, 3500);
            return;
        }

        if (clearConfirmTimer) clearTimeout(clearConfirmTimer);
        clearCacheBtn.classList.remove('confirming');
        if (labelSpan) labelSpan.textContent = 'Limpiar';

        try {
            await fetch('/api/history', { method: 'DELETE' });
            cachedHistoryData = {};
            showToast("Historial borrado correctamente");
            renderHistoryItems();
        } catch (e) {
            console.error("Failed to clear history", e);
            showError("No se pudo borrar el historial.");
        }
    });

    // Direct Timestamp Jump (works on click AND Enter key inside HH:MM:SS inputs)
    const executeTimestampJump = () => {
        const range = getSeekableRange();
        const span = range.end - range.start;
        if (span <= 0 && !liveDvrUrl) return;

        const h = parseInt(tsH.value, 10) || 0;
        const m = parseInt(tsM.value, 10) || 0;
        const s = parseInt(tsS.value, 10) || 0;

        if (m > 59 || s > 59 || h < 0 || m < 0 || s < 0) {
            showError("Formato de tiempo inválido.");
            return;
        }

        const targetTime = (h * 3600) + (m * 60) + s;
        if (isLiveMode) {
            if (!isUsingDvrSource && liveDvrUrl && targetTime < range.start) {
                isUsingDvrSource = true;
                attachHlsSource(liveDvrUrl, {
                    onReady: () => {
                        video.currentTime = targetTime;
                        video.play().catch(() => {});
                    }
                });
                hideError();
                return;
            }
            seekTo(Math.min(range.end, range.start + targetTime));
            showOsd(formatTime(targetTime));
            hideError();
            return;
        }

        if (targetTime > range.end) {
            showError("El tiempo supera la duración del video.");
            return;
        }

        seekTo(targetTime);
        showOsd(formatTime(targetTime));
        hideError();
    };

    goBtn.addEventListener('click', executeTimestampJump);
    [tsH, tsM, tsS].forEach((inp) => {
        if (inp) {
            inp.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    executeTimestampJump();
                    inp.blur();
                }
            });
        }
    });

    watchAgainBtn.addEventListener('click', () => {
        const range = getSeekableRange();
        seekTo(range.start);
        playVideo();
        watchAgainBtn.classList.add('hidden');
    });

    // =========================================================================
    // UNIFIED HISTORY PERSISTENCE (Supports VODs, YouTube & Live DVR VODs!)
    // =========================================================================
    const canTrackCurrentMedia = () => {
        if (isTransitioningMedia || !hasLoadedMedia || !currentVodId) return false;
        // In Live mode, only save if this live broadcast has a real VOD ID (DVR source)
        if (isLiveMode && !isUsingDvrSource) return false;
        if (isLiveMode && Date.now() < liveSaveHoldUntil) return false;
        return true;
    };

    const buildHistoryPayload = (timestamp, { clearCheckpoint = false } = {}) => {
        const payload = {
            timestamp: Math.max(0, timestamp),
            type: activePlatform === 'youtube' ? 'youtube' : 'twitch',
            duration: getDuration() || undefined,
            channel: currentChannelName || undefined,
            channel_login: currentChannelLogin || undefined,
            avatar: currentAvatarUrl || undefined,
            game: currentGameName || undefined,
            is_live_vod: isLiveMode ? true : false,
        };
        if (clearCheckpoint) payload.clear_checkpoint = true;

        if (activePlatform === 'youtube' && !currentVideoTitle && ytPlayer && ytPlayer.getVideoData) {
            const ytData = ytPlayer.getVideoData();
            if (ytData && ytData.title && (!ytData.video_id || ytData.video_id === currentYoutubeVideoId)) {
                currentVideoTitle = ytData.title;
            }
        }
        if (currentVideoTitle) payload.title = currentVideoTitle;
        return payload;
    };

    const saveHistory = async (timestamp, opts = {}) => {
        if (!canTrackCurrentMedia()) return;
        const vodIdSnapshot = currentVodId;
        const payload = buildHistoryPayload(timestamp, opts);
        try {
            const res = await fetch(`/api/history/${encodeURIComponent(vodIdSnapshot)}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (res.ok) {
                const body = await res.json();
                if (body.entry && vodIdSnapshot === currentVodId) {
                    currentCheckpointTs = body.entry.checkpoint || null;
                    cachedHistoryData[vodIdSnapshot] = body.entry;
                    updateCheckpointUI();
                }
            }
        } catch (e) {
            console.warn("Failed to save watch history", e);
        }
    };

    const sendHistoryBeacon = () => {
        if (!canTrackCurrentMedia() || !getDuration()) return;
        const payload = buildHistoryPayload(getCurrentTime());
        const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
        navigator.sendBeacon(`/api/history/${encodeURIComponent(currentVodId)}`, blob);
    };

    setInterval(() => {
        if (canTrackCurrentMedia() && !isPaused() && getDuration() > 0) {
            saveHistory(getCurrentTime()).then(() => updateActiveHistoryCardInPlace());
        }
    }, 15000);

    // YouTube time & timeline update loop
    setInterval(() => {
        if (activePlatform === 'youtube' && !isTransitioningMedia && ytPlayer && ytPlayer.getPlayerState) {
            const state = ytPlayer.getPlayerState();
            syncPlayPauseIcons(state !== YT.PlayerState.PLAYING);
            if (!isLiveMode) {
                const cur = getCurrentTime();
                const dur = getDuration();
                currentTimeEl.textContent = formatTime(cur);
                totalTimeEl.textContent = formatTime(dur);
                updateTimelineUI();

                if (dur > 0 && cur >= dur - 1) {
                    watchAgainBtn.classList.remove('hidden');
                } else {
                    watchAgainBtn.classList.add('hidden');
                }
            }
        }
    }, 250);

    video.addEventListener('pause', () => {
        if (activePlatform === 'twitch' && canTrackCurrentMedia() && getDuration() > 0) {
            saveHistory(video.currentTime).then(() => loadHistoryList());
        }
    });

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
            sendHistoryBeacon();
        }
    });

    window.addEventListener('beforeunload', sendHistoryBeacon);

    video.addEventListener('timeupdate', () => {
        if (activePlatform !== 'twitch' || isTransitioningMedia) return;
        updateTimelineUI();
        if (isLiveMode) {
            updateLiveStatusUI();
        } else {
            currentTimeEl.textContent = formatTime(video.currentTime);
            if (video.duration && isFinite(video.duration)) {
                totalTimeEl.textContent = formatTime(video.duration);
                if (video.currentTime >= video.duration - 1) {
                    watchAgainBtn.classList.remove('hidden');
                } else {
                    watchAgainBtn.classList.add('hidden');
                }
            }
        }
    });

    video.addEventListener('loadedmetadata', () => {
        if (activePlatform !== 'twitch' || isTransitioningMedia) return;
        if (!isLiveMode) {
            totalTimeEl.textContent = formatTime(video.duration);
            if (video.dataset.startTs) {
                const startTs = parseFloat(video.dataset.startTs);
                if (startTs > 0) video.currentTime = startTs;
                video.dataset.startTs = '';
            }
        } else {
            updateLiveStatusUI();
        }
        updateTimelineUI();
    });

    if (hlsToggleBtn && hlsUrlContainer) {
        hlsToggleBtn.addEventListener('click', () => {
            hlsUrlContainer.classList.toggle('hidden');
        });
    }

    copyHlsBtn.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(hlsUrlInput.value);
        } catch {
            hlsUrlInput.select();
            document.execCommand('copy');
        }
        showToast('URL HLS copiada al portapapeles');
    });

    const showError = (msg, latestVod = null, channelName = null) => {
        errorMsg.innerHTML = '';
        const span = document.createElement('span');
        span.textContent = msg;
        errorMsg.appendChild(span);

        if (latestVod && latestVod.id) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'offline-vod-cta';
            const vodTitle = latestVod.title ? `: ${latestVod.title.slice(0, 48)}${latestVod.title.length > 48 ? '…' : ''}` : '';
            btn.textContent = `▶ Ver último VOD de ${channelName || 'este canal'}${vodTitle}`;
            btn.addEventListener('click', () => {
                hideError();
                loadUrlInPlayer(`https://www.twitch.tv/videos/${latestVod.id}`);
            });
            errorMsg.appendChild(btn);
        }

        errorMsg.classList.remove('hidden');
    };

    const hideError = () => {
        errorMsg.classList.add('hidden');
    };

    const updateStreamMetadataBar = (type, idVal, title, meta = {}, archiveId = null) => {
        if (!streamInfoBar) return;
        streamInfoBar.classList.remove('hidden');

        if (platformBadge) {
            platformBadge.classList.toggle('youtube', type === 'youtube');
            platformBadge.classList.toggle('live', type === 'live');
            platformBadge.textContent = type === 'live'
                ? (archiveId ? 'Twitch Live DVR' : 'Twitch Live')
                : (type === 'youtube' ? 'YouTube' : 'Twitch VOD');
        }

        if (streamTitleDisplay) {
            streamTitleDisplay.textContent = title || (type === 'live' ? `Directo de ${idVal}` : `Video ${idVal}`);
        }

        currentChannelName = meta.channel || (type === 'live' ? idVal : null);
        currentChannelLogin = meta.login || (type === 'live' ? idVal.toLowerCase() : null);
        currentAvatarUrl = meta.avatar || null;
        currentGameName = meta.game || null;

        if (streamChannelDisplay) {
            if (currentChannelName) {
                streamChannelDisplay.textContent = currentChannelName;
                streamChannelDisplay.classList.remove('hidden');
            } else {
                streamChannelDisplay.classList.add('hidden');
            }
        }

        if (streamAvatar) {
            if (meta.avatar) {
                streamAvatar.src = meta.avatar;
                streamAvatar.classList.remove('hidden');
            } else {
                streamAvatar.classList.add('hidden');
            }
        }

        if (streamGameDisplay) {
            if (meta.game) {
                streamGameDisplay.textContent = meta.game;
                streamGameDisplay.classList.remove('hidden');
            } else {
                streamGameDisplay.classList.add('hidden');
            }
        }

        if (streamVodIdBadge) {
            const shownVodId = archiveId || (type === 'vod' ? idVal : null);
            if (shownVodId && type === 'live') {
                streamVodIdBadge.textContent = `VOD #${shownVodId}`;
                streamVodIdBadge.classList.remove('hidden');
            } else {
                streamVodIdBadge.classList.add('hidden');
            }
        }

        if (streamViewersDisplay) {
            if (type === 'live' && typeof meta.viewers === 'number') {
                streamViewersDisplay.textContent = `● ${meta.viewers.toLocaleString()} espectadores`;
                streamViewersDisplay.classList.remove('hidden');
            } else {
                streamViewersDisplay.classList.add('hidden');
            }
        }
    };

    const setLiveMode = (isLive, preserveCurrentClock = false) => {
        isLiveMode = isLive;
        vodSkipBack.classList.remove('hidden');
        vodSkipFwd.classList.remove('hidden');
        vodTimestamp.classList.remove('hidden');

        if (isLive) {
            liveIndicator.classList.remove('hidden');
            if (timelineLiveBtn) timelineLiveBtn.classList.remove('hidden');
            if (hlsToggleBtn) hlsToggleBtn.classList.remove('hidden');
            watchAgainBtn.classList.add('hidden');
            if (!preserveCurrentClock) {
                currentTimeEl.textContent = "00:00:00";
                totalTimeEl.textContent = "EN VIVO";
            }
        } else {
            liveIndicator.classList.add('hidden');
            if (timelineLiveBtn) timelineLiveBtn.classList.add('hidden');
            if (hlsToggleBtn) hlsToggleBtn.classList.add('hidden');
            hlsUrlContainer.classList.add('hidden');
            watchAgainBtn.classList.add('hidden');
            if (!preserveCurrentClock) {
                currentTimeEl.textContent = "00:00:00";
                totalTimeEl.textContent = "00:00:00";
            }
        }
    };

    // =========================================================================
    // MAIN RESOLVE & PLAY FLOW (Race-Safe + Outgoing Progress Flush)
    // =========================================================================
    const resolveAndPlay = async (rawInput) => {
        const trimmed = (rawInput || '').trim();
        if (!trimmed) {
            showError("Por favor, introduce un canal o URL de Twitch o YouTube.");
            return;
        }

        // Flush outgoing stream/VOD progress under its own ID BEFORE switching media
        if (canTrackCurrentMedia() && getDuration() > 0 && getCurrentTime() > 2) {
            await saveHistory(getCurrentTime());
        }

        const reqId = ++resolveRequestId;
        const explicitResume = pendingHistorySeekTs;
        pendingHistorySeekTs = null;

        const url = normalizeInputUrl(trimmed);
        urlInput.value = url;
        if (clearUrlBtn) clearUrlBtn.classList.remove('hidden');

        hideError();
        if (resumeLiveBanner) resumeLiveBanner.classList.add('hidden');
        pendingResumeTs = null;
        currentCheckpointTs = null;
        liveSaveHoldUntil = 0;

        const loadSpan = loadBtn.querySelector('span');
        loadBtn.disabled = true;
        if (loadSpan) loadSpan.textContent = "Cargando...";

        try {
            const res = await fetch('/api/resolve', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url })
            });

            const data = await res.json();
            if (reqId !== resolveRequestId) return;

            if (!res.ok) {
                showError(
                    data.error || "No se pudo resolver este stream o video.",
                    data.latest_vod || null,
                    data.channel || null
                );
                if (data.offline) loadChannelsList(false);
                return;
            }

            isTransitioningMedia = true;
            hasLoadedMedia = true;
            currentResolvedUrl = url;
            hideBufferingSpinner();
            if (controlsPanel) controlsPanel.classList.remove('controls-idle');
            if (playerPlaceholder) playerPlaceholder.classList.add('hidden');
            try {
                history.replaceState(null, '', `#watch=${encodeURIComponent(url)}`);
            } catch {}

            const type = data.type; // 'live', 'vod', or 'youtube'
            const meta = data.meta || {};
            const archiveId = data.archive_id || null;
            // When watching a Live stream with an active VOD archive, track it under its real VOD ID!
            currentVodId = (type === 'live') ? archiveId : data.id_val;
            currentYoutubeVideoId = (type === 'youtube') ? data.id_val : null;
            currentVideoTitle = data.title || null;
            let startTs = data.start_time || 0;
            if (type === 'live' && explicitResume !== null && explicitResume !== undefined && explicitResume > 0) {
                startTs = explicitResume;
            }

            updateStreamMetadataBar(type, data.id_val, currentVideoTitle, meta, archiveId);
            loadChannelsList(false);

            // Determine starting timestamp for VODs / YouTube
            if (type !== 'live') {
                if (explicitResume !== null && explicitResume !== undefined) {
                    startTs = explicitResume;
                    if (startTs > 0) showToast(`Reanudando desde ${formatTime(startTs)}`);
                } else if (!startTs && currentVodId) {
                    try {
                        const histRes = await fetch(`/api/history/${encodeURIComponent(currentVodId)}`);
                        if (reqId !== resolveRequestId) return;
                        if (histRes.ok) {
                            const histData = await histRes.json();
                            currentCheckpointTs = histData.checkpoint || null;
                            const savedTs = Number(histData.timestamp || 0);
                            const savedDur = Math.max(Number(meta.duration || 0), Number(histData.duration || 0));
                            if (savedTs > 0) {
                                // Best practice: if previously ≥97% finished, restart from 00:00 cleanly
                                if (savedDur > 120 && (savedTs / savedDur >= 0.97 || savedDur - savedTs <= 20)) {
                                    startTs = 0;
                                    showToast('Video visto anteriormente • Iniciando desde 00:00');
                                } else {
                                    startTs = savedTs;
                                    showToast(`Reanudando desde ${formatTime(startTs)}`);
                                }
                            }
                        }
                    } catch (e) {
                        console.warn("Could not load history", e);
                    }
                }
            }

            if (type === 'youtube') {
                activePlatform = 'youtube';
                isUsingDvrSource = false;
                liveStreamUrl = null;
                liveDvrUrl = null;
                if (qualitySelectWrap) qualitySelectWrap.classList.add('hidden');
                if (streamQualityBadge) {
                    streamQualityBadge.textContent = 'HD • Máx';
                    streamQualityBadge.classList.remove('hidden');
                }

                video.classList.add('hidden');
                video.pause();
                if (hls) { hls.destroy(); hls = null; }
                const ytIframe = document.getElementById('youtube-player');
                if (ytIframe) ytIframe.classList.remove('hidden');

                setLiveMode(false);

                const forceYtMaxQuality = (playerInstance) => {
                    if (!playerInstance) return;
                    try {
                        if (playerInstance.getAvailableQualityLevels) {
                            const levels = playerInstance.getAvailableQualityLevels();
                            if (levels && levels.length > 0 && playerInstance.setPlaybackQuality) {
                                playerInstance.setPlaybackQuality(levels[0]);
                            }
                        } else if (playerInstance.setPlaybackQuality) {
                            playerInstance.setPlaybackQuality('highres');
                        }
                    } catch {}
                };

                const initYt = () => {
                    isTransitioningMedia = false;
                    if (ytPlayer && ytPlayer.loadVideoById) {
                        ytPlayer.loadVideoById({ videoId: data.id_val, startSeconds: startTs, suggestedQuality: 'highres' });
                        forceYtMaxQuality(ytPlayer);
                    } else {
                        ytPlayer = new YT.Player('youtube-player', {
                            videoId: data.id_val,
                            playerVars: { autoplay: 1, start: Math.floor(startTs), playsinline: 1, rel: 0 },
                            events: {
                                onReady: (e) => {
                                    forceYtMaxQuality(e.target);
                                    e.target.playVideo();
                                    syncVolumeUI();
                                },
                                onStateChange: (e) => {
                                    if (e.data === YT.PlayerState.BUFFERING || e.data === YT.PlayerState.PLAYING) {
                                        forceYtMaxQuality(e.target);
                                    }
                                    const videoData = e.target.getVideoData ? e.target.getVideoData() : null;
                                    const matchesActiveYt = videoData && (!videoData.video_id || videoData.video_id === currentYoutubeVideoId);
                                    if (matchesActiveYt && videoData.title && currentVideoTitle !== videoData.title) {
                                        currentVideoTitle = videoData.title;
                                        if (streamTitleDisplay) streamTitleDisplay.textContent = currentVideoTitle;
                                    }
                                    if (matchesActiveYt && videoData.isLive) {
                                        showError("Los directos de YouTube no están soportados en Witch.");
                                        e.target.stopVideo();
                                    } else if (e.data === YT.PlayerState.PAUSED && matchesActiveYt) {
                                        saveHistory(getCurrentTime()).then(() => loadHistoryList());
                                    }
                                },
                                onError: () => {
                                    showError("Este video de YouTube no está disponible o no permite inserción.");
                                }
                            }
                        });
                    }
                };

                if (ytPlayerReady) initYt();
                else {
                    let attempts = 0;
                    const check = setInterval(() => {
                        attempts += 1;
                        if (reqId !== resolveRequestId) {
                            clearInterval(check);
                            return;
                        }
                        if (ytPlayerReady) {
                            clearInterval(check);
                            initYt();
                        } else if (attempts > 100) {
                            clearInterval(check);
                            isTransitioningMedia = false;
                            showError("No se pudo inicializar el reproductor oficial de YouTube.");
                        }
                    }, 100);
                }
            } else {
                activePlatform = 'twitch';
                const ytIframe = document.getElementById('youtube-player');
                if (ytIframe) ytIframe.classList.add('hidden');
                if (ytPlayer && ytPlayer.pauseVideo) ytPlayer.pauseVideo();
                video.classList.remove('hidden');

                liveStreamUrl = type === 'live' ? data.m3u8_url : null;
                liveDvrUrl = type === 'live' ? (data.dvr_m3u8_url || null) : null;

                // YOUTUBE-STYLE FULL LIVE DVR: Load the active EVENT VOD playlist as primary stream when available!
                const usePrimaryDvr = type === 'live' && Boolean(liveDvrUrl && archiveId);
                isUsingDvrSource = usePrimaryDvr;
                const primaryM3u8 = usePrimaryDvr ? liveDvrUrl : data.m3u8_url;

                setLiveMode(type === 'live');

                hlsUrlInput.value = data.raw_url || data.m3u8_url || '';
                if (type !== 'live') {
                    video.dataset.startTs = startTs;
                }

                // Anti-spoiler Live DVR resume: start right where the user left off and offer choice buttons
                const savedProg = data.saved_progress || null;
                let initialHlsStartPos = startTs > 0 ? startTs : -1;
                if (usePrimaryDvr && savedProg) {
                    const existingCp = Number(savedProg.checkpoint || 0);
                    if (existingCp >= 45) currentCheckpointTs = existingCp;

                    if (!startTs) {
                        const priorTs = Number(savedProg.timestamp || 0);
                        const estLen = Number(meta.archive_length || 0);
                        if (priorTs >= 30 && (estLen === 0 || (estLen - priorTs) > 45)) {
                            pendingResumeTs = priorTs;
                            initialHlsStartPos = priorTs;
                            liveSaveHoldUntil = 0;
                            if (resumeLiveBanner && resumeLiveText) {
                                resumeLiveText.innerHTML = `Reanudado donde te quedaste: <strong>${formatTime(priorTs)}</strong>`;
                                resumeLiveBanner.classList.remove('hidden');
                            }
                        }
                    }
                }

                attachHlsSource(primaryM3u8, {
                    autoLiveDetect: type === 'vod',
                    startPosition: initialHlsStartPos,
                    onReady: () => {
                        isTransitioningMedia = false;
                        if (type === 'live') {
                            const applyInitialLivePos = () => {
                                const range = getSeekableRange();
                                if (startTs > 0) {
                                    const desired = Math.min(range.end, range.start + startTs);
                                    if (Math.abs(video.currentTime - desired) > 1.5) video.currentTime = desired;
                                } else if (usePrimaryDvr && pendingResumeTs !== null) {
                                    const desired = Math.min(range.end, Math.max(range.start, pendingResumeTs));
                                    if (Math.abs(video.currentTime - desired) > 1.5) video.currentTime = desired;
                                } else if (usePrimaryDvr) {
                                    const syncPos = (hls && typeof hls.liveSyncPosition === 'number' && hls.liveSyncPosition > 0)
                                        ? hls.liveSyncPosition
                                        : Math.max(range.start, range.end - 12);
                                    video.currentTime = syncPos;
                                }
                                video.play().catch(() => {});
                                updateLiveStatusUI();
                                updateTimelineUI();
                                if (usePrimaryDvr) {
                                    saveHistory(video.currentTime).then(() => loadHistoryList());
                                }
                            };
                            if (video.readyState >= 1) applyInitialLivePos();
                            else video.addEventListener('loadedmetadata', applyInitialLivePos, { once: true });
                        } else {
                            if (startTs > 0 && Math.abs(video.currentTime - startTs) > 1.5) {
                                video.currentTime = startTs;
                            }
                            video.play().catch(() => {});
                            saveHistory(startTs || 0).then(() => loadHistoryList());
                        }
                    },
                    onFatalFallback: usePrimaryDvr && liveStreamUrl ? () => {
                        // Fallback gracefully to standard live stream if channel's VODs are subscriber-restricted
                        isUsingDvrSource = false;
                        currentVodId = null;
                        if (streamVodIdBadge) streamVodIdBadge.classList.add('hidden');
                        if (resumeLiveBanner) resumeLiveBanner.classList.add('hidden');
                        attachHlsSource(liveStreamUrl, {
                            onReady: () => {
                                isTransitioningMedia = false;
                                video.play().catch(() => {});
                                showToast('Directo cargado (este canal restringe su archivo VOD)');
                            }
                        });
                    } : null
                });
            }
        } catch (e) {
            isTransitioningMedia = false;
            showError("No se pudo conectar con el servidor local de Witch.");
            console.error(e);
        } finally {
            if (reqId === resolveRequestId) {
                loadBtn.disabled = false;
                if (loadSpan) loadSpan.textContent = "Cargar";
            }
        }
    };

    loadBtn.addEventListener('click', () => {
        pendingHistorySeekTs = null;
        resolveAndPlay(urlInput.value);
    });

    // Restore stream/VOD from URL hash (#watch=...) across page reloads (F5) or shared bookmarks
    if (window.location.hash && window.location.hash.startsWith('#watch=')) {
        try {
            const initialWatchUrl = decodeURIComponent(window.location.hash.slice('#watch='.length));
            if (initialWatchUrl) {
                loadUrlInPlayer(initialWatchUrl);
            }
        } catch {}
    }
});
