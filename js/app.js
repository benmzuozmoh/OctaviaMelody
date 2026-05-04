document.addEventListener('DOMContentLoaded', () => {

    /* ═══════════════════════════════════════
       1. ELEMENTS
    ═══════════════════════════════════════ */
    const $ = id => document.getElementById(id);

    // Auth
    const authScreen   = $('auth-screen');
    const appEl        = $('app');
    const btnConnect   = $('btn-connect');
    const apiKeyInput  = $('api-key-input');
    const aiEngineEl   = $('ai-engine');
    const engineLabel  = $('engine-label');

    // Terms
    const termsModal   = $('terms-modal');
    const acceptTerms  = $('accept-terms');

    // Sidebar
    const sidebar          = $('sidebar');
    const sidebarBackdrop  = $('sidebar-backdrop');
    const btnSidebar       = $('btn-sidebar');
    const btnCloseSidebar  = $('close-sidebar');
    const tabProjects      = $('tab-projects');
    const tabSettingsBtn   = $('tab-settings-btn');
    const viewProjects     = $('view-projects');
    const viewSettings     = $('view-settings');

    // Rooms
    const roomsList    = $('rooms-list');
    const addRoomBtn   = $('add-room-btn');

    // Chat
    const chatMessages = $('chat-messages');
    const commandInput = $('command-input');
    const sendCommand  = $('send-command');

    // Settings
    const aiToggle    = $('ai-toggle');
    const btnClear    = $('clear-chat');
    const btnLogout   = $('change-key');

    const SETTING_KEYS = ['ai-1','ai-2','ai-3','ai-4','ai-5','ai-6','ai-7','ai-8'];

    /* ═══════════════════════════════════════
       2. STATE
    ═══════════════════════════════════════ */
    let apiKey  = '';
    let rooms   = [];
    let roomId  = '';

    /* ═══════════════════════════════════════
       3. TERMS MODAL
    ═══════════════════════════════════════ */
    if (!localStorage.getItem('octavia_terms')) {
        termsModal.style.display = 'flex';
    }
    acceptTerms?.addEventListener('click', () => {
        localStorage.setItem('octavia_terms', '1');
        termsModal.style.display = 'none';
    });

    /* ═══════════════════════════════════════
       4. PWA
    ═══════════════════════════════════════ */
    window.addEventListener('beforeinstallprompt', e => e.preventDefault());

    /* ═══════════════════════════════════════
       5. AUTH
    ═══════════════════════════════════════ */
    // Restore saved engine selection
    const savedEngine = localStorage.getItem('octavia_engine') || 'chatgpt';
    if (aiEngineEl) aiEngineEl.value = savedEngine;

    // Auto-login if key saved
    const savedKey = localStorage.getItem('octavia_key');
    if (savedKey) enterApp(savedKey, savedEngine);

    function enterApp(key, engine) {
        apiKey = key;
        localStorage.setItem('octavia_engine', engine);
        authScreen.style.display = 'none';
        appEl.style.display       = 'flex';
        appEl.style.flexDirection = 'column';
        if (engineLabel) {
            engineLabel.textContent = engine === 'chatgpt' ? 'OpenAI GPT-4o' : 'Google Gemini';
        }
        initSettings();
        initRooms();
        bindEvents();
    }

    function login() {
        const key    = apiKeyInput?.value.trim();
        const engine = aiEngineEl?.value || 'chatgpt';
        const terms  = $('terms-checkbox');

        if (!terms?.checked) {
            shake(terms?.parentElement);
            return;
        }

        if (!key) {
            shake(apiKeyInput);
            return;
        }
        localStorage.setItem('octavia_key',    key);
        localStorage.setItem('octavia_engine', engine);
        enterApp(key, engine);
    }

    btnConnect?.addEventListener('click', login);
    apiKeyInput?.addEventListener('keypress', e => { if (e.key === 'Enter') login(); });

    function shake(el) {
        if (!el) return;
        el.style.animation = 'none';
        el.offsetHeight; // reflow
        el.style.animation = 'shake .4s ease';
    }

    /* ═══════════════════════════════════════
       6. SETTINGS
    ═══════════════════════════════════════ */
    function initSettings() {
        if (aiToggle && localStorage.getItem('ai-toggle') === '1') aiToggle.checked = true;
        SETTING_KEYS.forEach(id => {
            const el = $(id);
            const v  = localStorage.getItem(id);
            if (el && v) el.value = v;
        });
    }

    function saveSettings() {
        if (aiToggle) localStorage.setItem('ai-toggle', aiToggle.checked ? '1' : '0');
        SETTING_KEYS.forEach(id => {
            const el = $(id);
            if (el) localStorage.setItem(id, el.value);
        });
    }

    /* ═══════════════════════════════════════
       7. ROOMS
    ═══════════════════════════════════════ */
    function initRooms() {
        rooms  = JSON.parse(localStorage.getItem('ai_rooms') || 'null')
                 || [{ id: 'default', name: 'المشروع الرئيسي', history: [] }];
        roomId = localStorage.getItem('ai_room') || 'default';
        if (!rooms.find(r => r.id === roomId)) roomId = rooms[0].id;
        renderRooms();
        loadChat();
    }

    function saveRooms() {
        localStorage.setItem('ai_rooms', JSON.stringify(rooms));
        localStorage.setItem('ai_room',  roomId);
    }

    function renderRooms() {
        if (!roomsList) return;
        roomsList.innerHTML = '';
        rooms.forEach(r => {
            const item = document.createElement('div');
            item.className = 'room-item' + (r.id === roomId ? ' active' : '');

            const name = document.createElement('span');
            name.textContent = r.name;

            const del = document.createElement('button');
            del.className = 'del-room-btn';
            del.innerHTML = '<i class="ri-delete-bin-line"></i>';
            del.onclick = e => {
                e.stopPropagation();
                if (rooms.length === 1) return;
                if (!confirm('حذف هذا المشروع؟')) return;
                rooms = rooms.filter(x => x.id !== r.id);
                if (roomId === r.id) roomId = rooms[0].id;
                saveRooms(); renderRooms(); loadChat();
            };

            item.appendChild(name);
            if (rooms.length > 1) item.appendChild(del);
            item.onclick = () => {
                roomId = r.id;
                saveRooms(); renderRooms(); loadChat();
                closeSidebar();
            };
            roomsList.appendChild(item);
        });
    }

    function loadChat() {
        if (!chatMessages) return;
        chatMessages.innerHTML = '';
        const room = rooms.find(r => r.id === roomId);

        if (room?.history?.length) {
            room.history.forEach(m => renderMessage(m.text, m.role, true));
        } else {
            // Welcome card
            const w = document.createElement('div');
            w.className = 'msg welcome-msg';
            w.innerHTML = `
                <img src="https://files.catbox.moe/4y8ndk.png" class="welcome-avatar" alt="Octavia">
                <div class="welcome-title"><span class="cr">Octavia</span> <span class="cw">Melody</span></div>
                <div class="welcome-sub">${room ? room.name : ''} — جاهزة للأتمتة.</div>
            `;
            chatMessages.appendChild(w);
        }
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    /* ═══════════════════════════════════════
       8. BIND EVENTS
    ═══════════════════════════════════════ */
    function bindEvents() {
        // Sidebar open/close
        btnSidebar?.addEventListener('click', openSidebar);
        btnCloseSidebar?.addEventListener('click', () => { saveSettings(); closeSidebar(); });
        sidebarBackdrop?.addEventListener('click', () => { saveSettings(); closeSidebar(); });

        // Tabs
        tabProjects?.addEventListener('click', () => switchTab('projects'));
        tabSettingsBtn?.addEventListener('click', () => switchTab('settings'));

        // Add room
        addRoomBtn?.addEventListener('click', () => {
            const name = prompt('اسم المشروع الجديد:');
            if (!name?.trim()) return;
            const id = 'r_' + Date.now();
            rooms.push({ id, name: name.trim(), history: [] });
            roomId = id;
            saveRooms(); renderRooms(); loadChat();
        });

        // Clear chat
        btnClear?.addEventListener('click', () => {
            const room = rooms.find(r => r.id === roomId);
            if (!room || !confirm('مسح المحادثة؟')) return;
            room.history = [];
            saveRooms(); loadChat();
        });

        // Logout
        btnLogout?.addEventListener('click', () => {
            localStorage.removeItem('octavia_key');
            appEl.style.display        = 'none';
            authScreen.style.display   = 'flex';
            if (apiKeyInput) apiKeyInput.value = '';
        });

        // Send
        sendCommand?.addEventListener('click', handleSend);
        commandInput?.addEventListener('keypress', e => {
            if (e.key === 'Enter' && !e.shiftKey) handleSend();
        });

        // Long Press Reset
        const resetBtn = $('reset-all-btn');
        const progress = $('hold-progress');
        let holdTimer;
        let holdStart;
        const HOLD_DURATION = 2000; // 2 seconds

        const startHold = (e) => {
            e.preventDefault();
            holdStart = Date.now();
            progress.style.transition = `width ${HOLD_DURATION}ms linear`;
            progress.style.width = '100%';
            
            holdTimer = setTimeout(() => {
                if (confirm('سيتم مسح كل البيانات (المفاتيح، المشاريع، المحادثات). هل أنت متأكد؟')) {
                    localStorage.clear();
                    location.reload();
                } else {
                    cancelHold();
                }
            }, HOLD_DURATION);
        };

        const cancelHold = () => {
            clearTimeout(holdTimer);
            progress.style.transition = 'width 0.2s ease-out';
            progress.style.width = '0%';
        };

        resetBtn?.addEventListener('mousedown', startHold);
        resetBtn?.addEventListener('touchstart', startHold);
        resetBtn?.addEventListener('mouseup', cancelHold);
        resetBtn?.addEventListener('mouseleave', cancelHold);
        resetBtn?.addEventListener('touchend', cancelHold);
    }

    function openSidebar() {
        sidebar?.classList.add('open');
        sidebarBackdrop?.classList.add('open');
    }
    function closeSidebar() {
        sidebar?.classList.remove('open');
        sidebarBackdrop?.classList.remove('open');
    }
    function switchTab(tab) {
        const isProjects = tab === 'projects';
        tabProjects?.classList.toggle('active', isProjects);
        tabSettingsBtn?.classList.toggle('active', !isProjects);
        if (viewProjects) viewProjects.style.display = isProjects ? 'flex' : 'none';
        if (viewSettings) viewSettings.style.display = isProjects ? 'none' : 'flex';
    }

    /* ═══════════════════════════════════════
       9. SEND / AI CALL
    ═══════════════════════════════════════ */
    async function handleSend() {
        const text = commandInput?.value.trim();
        if (!text) return;
        renderMessage(text, 'user');
        commandInput.value = '';

        const lid = 'ld_' + Date.now();
        addLoader(lid);
        const reply = await callAI(text);
        $( lid)?.remove();

        if (reply) {
            const clean = reply.replace(/\[\[(.*?)\]\]/g, '<span class="nsfw-word blur-content">$1</span>');
            renderMessage(clean, 'bot');
        }
    }

    function buildSystemPrompt() {
        if (!aiToggle?.checked) return 'أنت Octavia Melody، مساعد ذكي متقدم.';

        const labels = ['الشخصية','طول الرد','الفئة العمرية','الفلتر','تعليمات إضافية','اللغة','الطياح','الانحراف'];
        let sys = 'العب دور المساعد الذكي بناءً على الإعدادات التالية:\n';
        let isSwear = false, isNsfw = false;

        SETTING_KEYS.forEach((id, i) => {
            const el = $(id);
            if (!el) return;
            sys += `${labels[i]}: ${el.value}\n`;
            if (id === 'ai-7' && el.value.includes('طياح')) isSwear = true;
            if (id === 'ai-8' && el.value.includes('منحرف')) isNsfw  = true;
        });

        sys += '**مهم**: أحط الألفاظ الحساسة أو الشتائم بأقواس [[الكلمة]] ليتم تغبيشها.\n';
        sys += '**اللهجة**: تكلم كشخص حقيقي وليس كروبوت.\n';
        if (isSwear) sys += '**الطياح**: مخوّل بالسب والشتم الجزائري الثقيل.\n';
        if (isNsfw)  sys += '**الانحراف**: وضع المحتوى الجريء مفعّل.\n';
        return sys;
    }

    async function callAI(userMsg) {
        const engine = localStorage.getItem('octavia_engine') || 'chatgpt';
        const sys    = buildSystemPrompt();

        try {
            if (engine === 'chatgpt') {
                const res  = await fetch('https://api.openai.com/v1/chat/completions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
                    body: JSON.stringify({
                        model: 'gpt-4o-mini',
                        messages: [{ role: 'system', content: sys }, { role: 'user', content: userMsg }]
                    })
                });
                const data = await res.json();
                if (data.error) return `❌ ${data.error.message}`;
                return data.choices?.[0]?.message?.content || 'رد فارغ.';

            } else {
                const res  = await fetch(
                    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
                    {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
                        body: JSON.stringify({
                            systemInstruction: { parts: [{ text: sys }] },
                            contents: [{ parts: [{ text: userMsg }] }]
                        })
                    }
                );
                const data = await res.json();
                if (data.error) return `❌ ${data.error.message}`;
                return data.candidates?.[0]?.content?.parts?.[0]?.text || 'رد فارغ.';
            }
        } catch (err) {
            const link = engine === 'chatgpt'
                ? 'https://platform.openai.com/api-keys'
                : 'https://aistudio.google.com/app/apikey';
            const el = document.createElement('div');
            el.className = 'msg error-bubble';
            el.innerHTML = `⚠️ خطأ في الاتصال<br><small>${err.message}</small><br>
                <a href="${link}" target="_blank"
                   style="color:#ff6060;font-size:12px;margin-top:8px;display:block">
                   التحقق من مفتاح الـ API ↗
                </a>`;
            chatMessages?.appendChild(el);
            chatMessages.scrollTop = chatMessages.scrollHeight;
            return null;
        }
    }

    /* ═══════════════════════════════════════
       10. RENDER HELPERS
    ═══════════════════════════════════════ */
    function renderMessage(text, type, skipSave = false) {
        if (!chatMessages) return;
        const div = document.createElement('div');
        div.className = `msg ${type}`;
        div.innerHTML = text;

        if (type === 'bot') {
            div.addEventListener('click', e => {
                if (e.target.classList.contains('nsfw-word')) {
                    e.target.classList.toggle('blur-content');
                    e.target.classList.toggle('revealed');
                }
            });
        }

        chatMessages.appendChild(div);
        chatMessages.scrollTop = chatMessages.scrollHeight;

        if (!skipSave && (type === 'user' || type === 'bot')) {
            const room = rooms.find(r => r.id === roomId);
            if (room) { room.history.push({ role: type, text }); saveRooms(); }
        }
    }

    function addLoader(id) {
        if (!chatMessages) return;
        const div = document.createElement('div');
        div.id = id;
        div.className = 'msg bot';
        div.innerHTML = '<div class="dots"><div class="dot"></div><div class="dot"></div><div class="dot"></div></div>';
        chatMessages.appendChild(div);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

});

/* Shake animation (for empty key field) */
const style = document.createElement('style');
style.textContent = `
@keyframes shake {
    0%,100% { transform: translateX(0); }
    20%      { transform: translateX(-6px); }
    40%      { transform: translateX(6px); }
    60%      { transform: translateX(-4px); }
    80%      { transform: translateX(4px); }
}
`;
document.head.appendChild(style);
