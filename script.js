// Global variables
let mediaRecorder;
let audioChunks = [];
let isRecording = false;
let isTranslating = false;
let transcriptionHistory = [];
let chatHistory = [];

// API Configuration
// API Configuration
// API Configuration
const GOOGLE_API_KEY = 'AIzaSyCM2Hx91AZn5V7qwpxE2K5jmm01Ig5BPWk';
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

const ASSEMBLYAI_API_KEY = 'db4f05c373a84e41bd8778a6250fc382';
const ASSEMBLYAI_UPLOAD_URL = 'https://api.assemblyai.com/v2/upload';
const ASSEMBLYAI_TRANSCRIPT_URL = 'https://api.assemblyai.com/v2/transcript';

async function callGemini(prompt) {
    const response = await fetch(`${GEMINI_API_URL}?key=${GOOGLE_API_KEY}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            contents: [{
                parts: [{ text: prompt }]
            }]
        })
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`API Error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

// DOM Elements - Home Section
const recordBtn = document.getElementById('record-btn');
const stopBtn = document.getElementById('stop-btn');
const retryPermissionBtn = document.getElementById('retry-permission-btn');
const recordingStatus = document.getElementById('recording-status');
const transcribedText = document.getElementById('transcribed-text');
const structuredText = document.getElementById('structured-text');
const languageSelect = document.getElementById('language');
const clearBtn = document.getElementById('clear-btn');
const saveBtn = document.getElementById('save-btn');
const exportBtn = document.getElementById('export-btn');

// DOM Elements - Translation Section
const transRecordBtn = document.getElementById('trans-record-btn');
const transStopBtn = document.getElementById('trans-stop-btn');
const transStatus = document.getElementById('trans-status');
const transOriginalText = document.getElementById('trans-original-text');
const transTranslatedText = document.getElementById('trans-translated-text');
const transSourceLang = document.getElementById('trans-source-lang');
const transTargetLang = document.getElementById('trans-target-lang');
const transClearBtn = document.getElementById('trans-clear-btn');
const transSaveBtn = document.getElementById('trans-save-btn');
const transExportBtn = document.getElementById('trans-export-btn');
const transAudioFileInput = document.getElementById('trans-audio-file');
const transUploadStatus = document.getElementById('trans-upload-status');

// DOM Elements - Audio Upload
const audioFileInput = document.getElementById('audio-file');
const uploadStatus = document.getElementById('upload-status');
const uploadBtn = document.querySelector('.upload-btn');
const stopUploadAudioBtn = document.getElementById('stop-upload-audio-btn');
const uploadAudioPlayer = document.getElementById('upload-audio-player');

// State for uploaded-audio playback & recognition
let currentUploadAudio = null;
let currentUploadRecognition = null;
let isUploadPlaying = false;

// Chatbot elements
const chatMessages = document.getElementById('chat-messages');
const chatInput = document.getElementById('chat-input');
const chatSendBtn = document.getElementById('chat-send-btn');

// History Toolbar Elements
const historySelectAll = document.getElementById('history-select-all');
const historyDeleteSelected = document.getElementById('history-delete-selected');
const historyExportSelected = document.getElementById('history-export-selected');

// Theme and settings
const themeToggle = document.getElementById('theme-toggle');
const autoSendChat = document.getElementById('auto-send-chat');
const enableNotifications = document.getElementById('enable-notifications');
const highContrast = document.getElementById('high-contrast');

// IndexedDB Configuration
const DB_NAME = 'VoiceBotDB';
const DB_VERSION = 1;
const AUDIO_STORE = 'audio_recordings';
let db;

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    initDB();
    loadTheme();
    loadSettings();
    loadHistoryFromStorage();
    initNavigation();

    // Event listeners - Home
    if (recordBtn) recordBtn.addEventListener('click', startRecording);
    if (stopBtn) stopBtn.addEventListener('click', stopRecording);
    if (retryPermissionBtn) retryPermissionBtn.addEventListener('click', checkMicrophonePermission);
    if (clearBtn) clearBtn.addEventListener('click', () => clearOutputs('home'));
    if (saveBtn) saveBtn.addEventListener('click', () => saveTranscription('home'));
    if (exportBtn) exportBtn.addEventListener('click', () => exportToPDF('home'));

    // Event listeners - Translation
    if (transRecordBtn) transRecordBtn.addEventListener('click', startTranslation);
    if (transStopBtn) transStopBtn.addEventListener('click', stopTranslation);
    if (transClearBtn) transClearBtn.addEventListener('click', () => clearOutputs('translation'));
    if (transSaveBtn) transSaveBtn.addEventListener('click', () => saveTranscription('translation'));
    if (transExportBtn) transExportBtn.addEventListener('click', () => exportToPDF('translation'));
    if (transAudioFileInput) transAudioFileInput.addEventListener('change', handleTranslationAudioUpload);

    // Audio upload
    if (audioFileInput && uploadBtn) {
        audioFileInput.addEventListener('change', handleAudioUpload);
        uploadBtn.addEventListener('click', () => audioFileInput.click());
    }
    if (stopUploadAudioBtn) {
        stopUploadAudioBtn.addEventListener('click', stopUploadedAudioPlayback);
    }
    if (uploadAudioPlayer) {
        uploadAudioPlayer.addEventListener('timeupdate', () => {
            if (isUploadPlaying && !isNaN(uploadAudioPlayer.duration)) {
                uploadStatus.textContent = 'Playing: ' + formatTime(uploadAudioPlayer.currentTime) + ' / ' + formatTime(uploadAudioPlayer.duration);
            }
        });
    }

    // Chat
    if (chatSendBtn && chatInput) {
        chatSendBtn.addEventListener('click', () => {
            const message = chatInput.value.trim();
            if (message) {
                sendChatMessage(message);
                chatInput.value = '';
            }
        });
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const message = chatInput.value.trim();
                if (message) {
                    sendChatMessage(message);
                    chatInput.value = '';
                }
            }
        });
    }

    // Theme and settings
    if (themeToggle) themeToggle.addEventListener('click', toggleTheme);
    if (autoSendChat) autoSendChat.addEventListener('change', saveSettings);
    if (enableNotifications) enableNotifications.addEventListener('change', saveSettings);
    if (highContrast) highContrast.addEventListener('change', saveSettings);

    // History Bulk Actions
    if (historySelectAll) historySelectAll.addEventListener('change', toggleSelectAllHistory);
    if (historyDeleteSelected) historyDeleteSelected.addEventListener('click', deleteSelectedHistoryItems);
    if (historyExportSelected) historyExportSelected.addEventListener('click', exportSelectedHistoryItems);

    // Request notification permission
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }
});

// IndexedDB Initialization
function initDB() {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => {
        console.error('IndexedDB error:', event.target.error);
    };

    request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(AUDIO_STORE)) {
            db.createObjectStore(AUDIO_STORE, { keyPath: 'id' });
        }
    };

    request.onsuccess = (event) => {
        db = event.target.result;
        console.log('IndexedDB initialized');
    };
}

// Save Audio Blob to IndexedDB
function saveAudioToDB(id, blob) {
    if (!db) return;
    const transaction = db.transaction([AUDIO_STORE], 'readwrite');
    const store = transaction.objectStore(AUDIO_STORE);
    const request = store.put({ id: id, blob: blob, timestamp: new Date().toISOString() });

    request.onsuccess = () => console.log('Audio saved to DB');
    request.onerror = (e) => console.error('Error saving audio:', e.target.error);
}

// Get Audio Blob from IndexedDB
function getAudioFromDB(id) {
    return new Promise((resolve, reject) => {
        if (!db) return reject('DB not initialized');
        const transaction = db.transaction([AUDIO_STORE], 'readonly');
        const store = transaction.objectStore(AUDIO_STORE);
        const request = store.get(id);

        request.onsuccess = () => resolve(request.result ? request.result.blob : null);
        request.onerror = (e) => reject(e.target.error);
    });
}

// Delete Audio Blob from IndexedDB
function deleteAudioFromDB(id) {
    if (!db) return;
    const transaction = db.transaction([AUDIO_STORE], 'readwrite');
    const store = transaction.objectStore(AUDIO_STORE);
    const request = store.delete(id);

    request.onsuccess = () => console.log(`Audio ${id} deleted from DB`);
    request.onerror = (e) => console.error('Error deleting audio:', e.target.error);
}

// Navigation Logic
function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    const sections = document.querySelectorAll('.content-section');

    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const targetId = item.getAttribute('data-target');

            // Update Nav
            navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');

            // Update Sections
            sections.forEach(section => {
                section.classList.remove('active');
                section.style.display = 'none'; // Ensure hidden
                if (section.id === targetId) {
                    section.style.display = 'block'; // Show target
                    setTimeout(() => section.classList.add('active'), 10); // Fade in
                }
            });

            // Special handling for History section
            if (targetId === 'history-section') {
                displayHistory();
            }
        });
    });
}

// --- HOME SECTION LOGIC ---

// Check microphone capability
async function checkMicrophonePermission() {
    try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error('Microphone API not available in this browser');
        }
        recordingStatus.textContent = 'Ready to record';
        recordingStatus.className = 'status success';
        recordBtn.disabled = false;
        retryPermissionBtn.style.display = 'none';
    } catch (error) {
        recordingStatus.textContent = 'Microphone not available.';
        recordingStatus.className = 'status error';
        recordBtn.disabled = true;
        retryPermissionBtn.style.display = 'inline-flex';
        console.error('Microphone capability check failed:', error);
    }
}

// Start recording (Home)
async function startRecording() {
    try {
        recordingStatus.textContent = 'Requesting access...';
        recordingStatus.className = 'status warning';

        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            throw new Error('Speech recognition not supported.');
        }

        let stream = window.currentStream;
        if (!stream) {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            window.currentStream = stream;
        }

        // Initialize MediaRecorder
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
            mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
            audioChunks = [];
            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) audioChunks.push(e.data);
            };
            mediaRecorder.start();
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const recognition = new SpeechRecognition();

        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = languageSelect.value;
        recognition.maxAlternatives = 1;

        let finalTranscript = '';

        recognition.onstart = () => {
            transcribedText.value = 'Listening...';
        };

        recognition.onresult = (event) => {
            let interimTranscript = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcript = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    finalTranscript += transcript + ' ';
                } else {
                    interimTranscript += transcript;
                }
            }
            transcribedText.value = finalTranscript + interimTranscript;
        };

        recognition.onerror = (event) => {
            console.error('Speech recognition error:', event.error);
            if (event.error !== 'no-speech' && event.error !== 'aborted') {
                recordingStatus.textContent = 'Error: ' + event.error;
                recordingStatus.className = 'status error';
            }
        };

        recognition.onend = async () => {
            if (isRecording) {
                try {
                    recognition.start();
                } catch (e) { console.error(e); }
            } else {
                if (finalTranscript.trim()) {
                    transcribedText.value = finalTranscript.trim();
                    recordingStatus.textContent = 'Transcription complete!';
                    recordingStatus.className = 'status success';

                    // Stop MediaRecorder and save audio
                    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
                        mediaRecorder.stop();
                        mediaRecorder.onstop = async () => {
                            const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
                            // We'll save this blob when structureText calls saveToHistory
                            window.currentAudioBlob = audioBlob;
                            await structureText(finalTranscript.trim());
                        };
                    } else {
                        await structureText(finalTranscript.trim());
                    }
                } else {
                    recordingStatus.textContent = 'No speech detected';
                    recordingStatus.className = 'status warning';
                    if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
                }
            }
        };

        recognition.start();
        window.currentRecognition = recognition;

        isRecording = true;
        recordBtn.disabled = true;
        stopBtn.disabled = false;
        recordBtn.classList.add('recording');
        recordingStatus.textContent = '🔴 Recording...';
        recordingStatus.className = 'status error';

    } catch (error) {
        recordingStatus.textContent = 'Error: ' + error.message;
        recordingStatus.className = 'status error';
        recordBtn.disabled = true;
        retryPermissionBtn.style.display = 'inline-flex';
    }
}

function stopRecording() {
    if (isRecording) {
        if (window.currentRecognition) window.currentRecognition.stop();
        isRecording = false;
        recordBtn.disabled = false;
        stopBtn.disabled = true;
        recordBtn.classList.remove('recording');
        recordingStatus.textContent = 'Processing...';
        recordingStatus.className = 'status warning';
    }
}

// --- TRANSLATION SECTION LOGIC ---

async function startTranslation() {
    try {
        transStatus.textContent = 'Requesting access...';
        transStatus.className = 'status warning';

        let stream = window.currentStream;
        if (!stream) {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            window.currentStream = stream;
        }

        // Initialize MediaRecorder
        if (!MediaRecorder.isTypeSupported('audio/webm')) {
            throw new Error('MediaRecorder not supported in this browser.');
        }

        mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
        audioChunks = [];

        mediaRecorder.ondataavailable = (e) => {
            if (e.data.size > 0) audioChunks.push(e.data);
        };

        mediaRecorder.onstop = async () => {
            const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });

            // Create a File object from the Blob (AssemblyAI upload expects a file-like object or blob)
            // We'll give it a name so it looks like a file
            const audioFile = new File([audioBlob], "translation_recording.webm", { type: 'audio/webm' });

            try {
                await transcribeAndTranslateAudioWithAssemblyAI(audioFile, transSourceLang.value, transTargetLang.value);
            } catch (error) {
                console.error('Processing error:', error);
                transStatus.textContent = 'Error: ' + error.message;
                transStatus.className = 'status error';
            }
        };

        mediaRecorder.start();
        isTranslating = true;

        transRecordBtn.disabled = true;
        transStopBtn.disabled = false;
        transRecordBtn.classList.add('recording');

        transOriginalText.value = 'Recording...';
        transTranslatedText.value = '...';
        transStatus.textContent = '🔴 Recording...';
        transStatus.className = 'status error';

    } catch (error) {
        console.error('Translation error:', error);
        transStatus.textContent = 'Error: ' + error.message;
        transStatus.className = 'status error';
        transRecordBtn.disabled = false;
    }
}

function stopTranslation() {
    if (isTranslating) {
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
        }
        isTranslating = false;
        transRecordBtn.disabled = false;
        transStopBtn.disabled = true;
        transRecordBtn.classList.remove('recording');
        transStatus.textContent = 'Processing...';
        transStatus.className = 'status warning';
    }
}



// Handle audio upload for translation
async function handleTranslationAudioUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    console.log('Translation file selected:', file.name);
    transUploadStatus.textContent = `Selected: ${file.name}. Processing...`;
    transUploadStatus.className = 'status warning';

    try {
        if (!file.type.startsWith('audio/')) {
            throw new Error('Please select a valid audio file');
        }

        await transcribeAndTranslateAudioWithAssemblyAI(file, transSourceLang.value, transTargetLang.value);

    } catch (error) {
        console.error('Translation upload error:', error);
        transUploadStatus.textContent = 'Error: ' + error.message;
        transUploadStatus.className = 'status error';
        alert('Error processing audio: ' + error.message);
    }
}

// Transcribe and Translate Audio with AssemblyAI + Free Translation
async function transcribeAndTranslateAudioWithAssemblyAI(file, sourceLang, targetLang) {
    try {
        transOriginalText.value = 'Uploading to AssemblyAI...';
        transTranslatedText.value = 'Waiting for processing...';
        transUploadStatus.textContent = 'Uploading...';
        transUploadStatus.className = 'status warning';

        // Step 1: Upload
        console.log('Starting AssemblyAI upload...');
        const audioUrl = await uploadToAssemblyAI(file);
        console.log('AssemblyAI upload successful. URL:', audioUrl);

        // Step 2: Transcribe with AssemblyAI
        transOriginalText.value = 'Transcribing with AssemblyAI...';
        transUploadStatus.textContent = 'Transcribing...';

        console.log('Starting AssemblyAI transcription...');
        const transcription = await transcribeWithAssemblyAI(audioUrl, sourceLang);
        console.log('AssemblyAI transcription successful:', transcription);

        transOriginalText.value = transcription;
        transTranslatedText.value = 'Translating (free API)...';
        transUploadStatus.textContent = 'Translating...';

        // Step 3: Translate using free MyMemory API
        const sourceLangCode = sourceLang.split('-')[0]; // 'en-US' -> 'en'
        const targetLangCode = targetLang.split('-')[0]; // 'hi-IN' -> 'hi'

        const translation = await translateWithMyMemory(transcription, sourceLangCode, targetLangCode);

        transOriginalText.value = transcription;
        transTranslatedText.value = translation;
        transUploadStatus.textContent = 'Complete!';
        transUploadStatus.className = 'status success';

        // Auto-save to history
        saveToHistory(transcription, translation, `${sourceLang} -> ${targetLang}`, file);

        return { original: transcription, translated: translation };

    } catch (error) {
        console.error('Translation Error:', error);
        transUploadStatus.textContent = 'Error: ' + error.message;
        transUploadStatus.className = 'status error';
        transOriginalText.value = transOriginalText.value || 'Error';
        transTranslatedText.value = 'Error: ' + error.message;
        throw error;
    }
}

// Free translation using MyMemory API (no key required, 5000 chars/day)
async function translateWithMyMemory(text, sourceLang, targetLang) {
    try {
        // MyMemory API has a limit of ~500 chars per request, so we'll chunk if needed
        const maxChunkSize = 500;

        if (text.length <= maxChunkSize) {
            return await translateChunk(text, sourceLang, targetLang);
        }

        // Split into sentences and translate in chunks
        const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
        let translatedText = '';
        let currentChunk = '';

        for (const sentence of sentences) {
            if ((currentChunk + sentence).length > maxChunkSize && currentChunk) {
                translatedText += await translateChunk(currentChunk, sourceLang, targetLang) + ' ';
                currentChunk = sentence;
            } else {
                currentChunk += sentence;
            }
        }

        if (currentChunk) {
            translatedText += await translateChunk(currentChunk, sourceLang, targetLang);
        }

        return translatedText.trim();

    } catch (error) {
        console.error('MyMemory translation error:', error);
        return `[Translation failed: ${error.message}]`;
    }
}

async function translateChunk(text, sourceLang, targetLang) {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${sourceLang}|${targetLang}`;

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Translation API error: ${response.status}`);
    }

    const data = await response.json();

    if (data.responseStatus !== 200) {
        throw new Error(data.responseDetails || 'Translation failed');
    }

    return data.responseData.translatedText;
}

// --- SHARED FUNCTIONS ---

// Structure text using Gemini API
async function structureText(text) {
    if (!text || text.trim() === '') return;

    try {
        structuredText.value = 'Structuring text...';
        const prompt = `Please structure and organize the following text in a clear, professional format with proper headings, bullet points, and paragraphs:\n\n${text}`;

        const structured = await callGemini(prompt) || text;
        structuredText.value = structured;

        saveToHistory(text, structured, languageSelect.value, window.currentAudioBlob);
        window.currentAudioBlob = null; // Reset

        if (autoSendChat && autoSendChat.checked) {
            sendTranscriptionToChat(text);
        }

    } catch (error) {
        console.error('Structuring error:', error);
        structuredText.value = text; // Fallback
        saveToHistory(text, text, languageSelect.value, window.currentAudioBlob);
        window.currentAudioBlob = null;
    }
}

// History Functions
function saveToHistory(transcribed, structured, language, audioBlob = null) {
    const timestamp = new Date().toLocaleString();
    const id = Date.now().toString(); // Unique ID

    transcriptionHistory.push({
        id,
        timestamp,
        language,
        transcribed,
        structured,
        hasAudio: !!audioBlob
    });

    saveHistoryToStorage();

    if (audioBlob) {
        saveAudioToDB(id, audioBlob);
    }
}

function saveHistoryToStorage() {
    localStorage.setItem('transcriptionHistory', JSON.stringify(transcriptionHistory));
}

function loadHistoryFromStorage() {
    try {
        const stored = localStorage.getItem('transcriptionHistory');
        if (stored) transcriptionHistory = JSON.parse(stored);
    } catch (e) { console.error(e); }
}

async function displayHistory() {
    const historyList = document.getElementById('history-list');
    if (!historyList) return;

    historyList.innerHTML = '';

    if (transcriptionHistory.length === 0) {
        historyList.innerHTML = '<p class="text-center" style="color: var(--text-secondary);">No history available.</p>';
        return;
    }

    // Show newest first
    for (const item of [...transcriptionHistory].reverse()) {
        const div = document.createElement('div');
        div.className = 'history-item';
        div.style.position = 'relative';

        let buttons = `
            <div style="margin-top: 0.5rem; display: flex; gap: 0.5rem;">
                <button class="btn btn-sm" style="font-size: 0.8rem;" onclick="downloadHistoryPDF('${item.id}')">📄 Text (PDF)</button>
        `;

        if (item.hasAudio) {
            buttons += `<button class="btn btn-sm" style="background: var(--accent-color); color: white; font-size: 0.8rem;" onclick="playAudio('${item.id}')">🎵 Audio</button>`;
        }

        // Add Delete Button
        buttons += `<button class="btn btn-sm" style="background: #ff4444; color: white; font-size: 0.8rem; margin-left: auto;" onclick="deleteHistoryItem('${item.id}')">🗑️ Delete</button>`;

        buttons += `</div>`;

        div.innerHTML = `
            <div style="display: flex; gap: 10px; align-items: flex-start;">
                <input type="checkbox" class="history-checkbox" value="${item.id}" style="margin-top: 5px; transform: scale(1.2);" onchange="updateHistoryToolbarState()">
                <div style="flex-grow: 1;">
                    <div class="history-meta">
                        <span>📅 ${item.timestamp}</span>
                        <span>🌐 ${item.language}</span>
                    </div>
                    <div style="margin-bottom: 0.5rem;"><strong>Original:</strong> ${item.transcribed.substring(0, 100)}${item.transcribed.length > 100 ? '...' : ''}</div>
                    <div style="color: var(--text-secondary); font-size: 0.9rem;"><strong>Structured/Translated:</strong> ${item.structured.substring(0, 100)}${item.structured.length > 100 ? '...' : ''}</div>
                    ${buttons}
                </div>
            </div>
        `;
        historyList.appendChild(div);
    }

    // Reset toolbar state
    if (historySelectAll) historySelectAll.checked = false;
    updateHistoryToolbarState();
}

// Bulk History Actions
function toggleSelectAllHistory() {
    const checkboxes = document.querySelectorAll('.history-checkbox');
    checkboxes.forEach(cb => cb.checked = historySelectAll.checked);
    updateHistoryToolbarState();
}

window.updateHistoryToolbarState = () => {
    const checkboxes = document.querySelectorAll('.history-checkbox');
    const checkedCount = Array.from(checkboxes).filter(cb => cb.checked).length;

    if (historyDeleteSelected) {
        historyDeleteSelected.disabled = checkedCount === 0;
        historyDeleteSelected.textContent = checkedCount > 0 ? `🗑️ Delete Selected (${checkedCount})` : '🗑️ Delete Selected';
    }

    if (historyExportSelected) {
        historyExportSelected.disabled = checkedCount === 0;
        historyExportSelected.textContent = checkedCount > 0 ? `📄 Export Selected PDF (${checkedCount})` : '📄 Export Selected PDF';
    }

    // Update "Select All" checkbox state if manually deselected one
    if (historySelectAll && checkboxes.length > 0) {
        historySelectAll.checked = checkedCount === checkboxes.length;
    }
};

async function deleteSelectedHistoryItems() {
    const checkboxes = document.querySelectorAll('.history-checkbox:checked');
    if (checkboxes.length === 0) return;

    if (!confirm(`Are you sure you want to delete ${checkboxes.length} selected items?`)) return;

    const idsToDelete = Array.from(checkboxes).map(cb => cb.value);

    // Filter out deleted items
    transcriptionHistory = transcriptionHistory.filter(item => !idsToDelete.includes(String(item.id)));

    saveHistoryToStorage();

    // Delete audio from DB
    idsToDelete.forEach(id => deleteAudioFromDB(id));

    displayHistory();
}

async function exportSelectedHistoryItems() {
    const checkboxes = document.querySelectorAll('.history-checkbox:checked');
    if (checkboxes.length === 0) return;

    const idsToExport = Array.from(checkboxes).map(cb => cb.value);
    const itemsToExport = transcriptionHistory.filter(item => idsToExport.includes(String(item.id)));

    if (itemsToExport.length === 0) return;

    const btnText = historyExportSelected.textContent;
    historyExportSelected.textContent = 'Generating PDF...';
    historyExportSelected.disabled = true;

    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        let yPos = 20;
        const pageHeight = doc.internal.pageSize.height;
        const margin = 20;
        const lineHeight = 7;

        doc.setFontSize(20);
        doc.text("VoiceBot Transcription History", margin, yPos);
        yPos += 15;

        doc.setFontSize(10);
        doc.text(`Generated: ${new Date().toLocaleString()}`, margin, yPos);
        yPos += 15;

        for (let i = 0; i < itemsToExport.length; i++) {
            const item = itemsToExport[i];

            // Check if we need a new page
            if (yPos > pageHeight - 60) {
                doc.addPage();
                yPos = 20;
            }

            doc.setDrawColor(200);
            doc.line(margin, yPos, doc.internal.pageSize.width - margin, yPos);
            yPos += 10;

            doc.setFontSize(12);
            doc.setFont(undefined, 'bold');
            doc.text(`Item ${i + 1} - ${item.timestamp}`, margin, yPos);
            yPos += 8;

            doc.setFontSize(10);
            doc.setFont(undefined, 'normal');
            doc.text(`Language: ${item.language}`, margin, yPos);
            yPos += 8;

            // Original Text
            doc.setFont(undefined, 'bold');
            doc.text("Original:", margin, yPos);
            yPos += 6;
            doc.setFont(undefined, 'normal');

            const splitOriginal = doc.splitTextToSize(item.transcribed, 170);
            doc.text(splitOriginal, margin, yPos);
            yPos += (splitOriginal.length * 5) + 5;

            // Structured/Translated Text
            if (yPos > pageHeight - 40) { doc.addPage(); yPos = 20; }

            doc.setFont(undefined, 'bold');
            doc.text("Structured/Translated:", margin, yPos);
            yPos += 6;
            doc.setFont(undefined, 'normal');

            const splitStructured = doc.splitTextToSize(item.structured, 170);
            doc.text(splitStructured, margin, yPos);
            yPos += (splitStructured.length * 5) + 15;
        }

        doc.save(`voicebot_history_export_${Date.now()}.pdf`);

    } catch (error) {
        console.error('Bulk export error:', error);
        alert('Error exporting PDF: ' + error.message);
    } finally {
        historyExportSelected.textContent = btnText;
        historyExportSelected.disabled = false;
    }
}

// Global function for onclick handler
window.playAudio = async (id) => {
    try {
        const blob = await getAudioFromDB(id);
        if (blob) {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `recording_${id}.webm`;
            a.click();

            // Optional: Play it too
            const audio = new Audio(url);
            audio.play();
        } else {
            alert('Audio file not found in database.');
        }
    } catch (e) {
        console.error('Error playing audio:', e);
        alert('Error retrieving audio.');
    }
};

window.downloadHistoryPDF = async (id) => {
    const item = transcriptionHistory.find(h => h.id === id);
    if (!item) return;

    // Determine labels based on content (simple heuristic)
    const label1 = 'Original Text';
    const label2 = 'Structured/Translated Text';

    await generatePDF(item.transcribed, item.structured, label1, label2, item.language, item.timestamp);
};

window.deleteHistoryItem = (id) => {
    if (!confirm('Are you sure you want to delete this history item?')) return;

    console.log('Attempting to delete item with ID:', id);
    const initialLength = transcriptionHistory.length;

    // Remove from array (ensure type safety by converting both to strings)
    transcriptionHistory = transcriptionHistory.filter(item => String(item.id) !== String(id));

    if (transcriptionHistory.length === initialLength) {
        console.warn('Item not found in history array. ID:', id);
    } else {
        console.log('Item removed from array. New length:', transcriptionHistory.length);
    }

    // Update localStorage
    saveHistoryToStorage();

    // Remove from IndexedDB
    deleteAudioFromDB(id);

    // Refresh UI
    displayHistory();
};

// Chat Functions
async function sendChatMessage(message) {
    // Add user message
    addMessageToChat('user', message);

    // Show typing indicator
    const typingId = addMessageToChat('bot', 'Typing...');

    try {
        // Construct context from recent transcriptions
        const context = transcriptionHistory.slice(-3).map(h => h.structured).join('\n\n');
        const prompt = `Context from my recent voice notes:\n${context}\n\nUser Question: ${message}\n\nAnswer as a helpful assistant.`;

        const reply = await callGemini(prompt) || "I couldn't generate a response.";

        // Update typing message with actual reply
        const typingMsg = document.getElementById(typingId);
        if (typingMsg) typingMsg.textContent = reply;

    } catch (error) {
        console.error('Chat error:', error);
        const typingMsg = document.getElementById(typingId);
        if (typingMsg) typingMsg.textContent = "Sorry, I encountered an error.";
    }
}

function addMessageToChat(sender, text) {
    const div = document.createElement('div');
    div.className = `message ${sender}`;
    div.textContent = text;
    const id = 'msg-' + Date.now();
    div.id = id;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return id;
}

function sendTranscriptionToChat(text) {
    addMessageToChat('bot', `I just transcribed: "${text.substring(0, 50)}..."`);
}

// Utility Functions
function clearOutputs(section = 'home') {
    if (section === 'home') {
        transcribedText.value = '';
        structuredText.value = '';
        recordingStatus.textContent = 'Ready';
        recordingStatus.className = 'status';
    } else if (section === 'translation') {
        transOriginalText.value = '';
        transTranslatedText.value = '';
        transStatus.textContent = 'Ready';
        transStatus.className = 'status';
    }
}

function saveTranscription(section = 'home') {
    if (section === 'home') {
        if (transcribedText.value) {
            saveToHistory(transcribedText.value, structuredText.value, languageSelect.value, window.currentAudioBlob);
            window.currentAudioBlob = null;
            alert('Saved to history!');
        }
    } else if (section === 'translation') {
        if (transOriginalText.value) {
            saveToHistory(transOriginalText.value, transTranslatedText.value, `${transSourceLang.value} -> ${transTargetLang.value}`, window.currentAudioBlob);
            window.currentAudioBlob = null;
            alert('Saved to history!');
        }
    }
}

// Reusable PDF Generation Logic
async function generatePDF(text1, text2, label1, label2, langName, timestamp) {
    // Check if there's content to export
    if (!text1 && !text2) {
        alert('No content to export.');
        return;
    }

    try {
        // Create a temporary container for rendering
        const tempContainer = document.createElement('div');
        tempContainer.style.cssText = `
            position: absolute;
            left: -9999px;
            width: 800px;
            padding: 40px;
            background: white;
            font-family: Arial, sans-serif;
            color: black;
        `;

        // Build the content
        let htmlContent = `
            <div style="font-family: Arial, sans-serif; padding: 20px;">
                <h1 style="font-size: 24px; margin-bottom: 10px; color: #333;">Voice-to-Text Transcription</h1>
                <p style="color: #666; font-size: 12px; margin: 5px 0;">Generated: ${timestamp}</p>
                <p style="color: #666; font-size: 12px; margin: 5px 0 20px 0;">Language: ${langName}</p>
        `;

        if (text1) {
            htmlContent += `
                <h2 style="font-size: 16px; margin: 20px 0 10px 0; color: #333;">${label1}:</h2>
                <div style="font-size: 12px; line-height: 1.6; white-space: pre-wrap; word-wrap: break-word; margin-bottom: 20px;">
                    ${escapeHtml(text1)}
                </div>
            `;
        }

        if (text2) {
            htmlContent += `
                <h2 style="font-size: 16px; margin: 20px 0 10px 0; color: #333;">${label2}:</h2>
                <div style="font-size: 12px; line-height: 1.6; white-space: pre-wrap; word-wrap: break-word;">
                    ${escapeHtml(text2)}
                </div>
            `;
        }

        htmlContent += '</div>';
        tempContainer.innerHTML = htmlContent;
        document.body.appendChild(tempContainer);

        // Use html2canvas to render the content
        const canvas = await html2canvas(tempContainer, {
            scale: 2,
            useCORS: true,
            logging: false,
            backgroundColor: '#ffffff'
        });

        // Remove temporary container
        document.body.removeChild(tempContainer);

        // Create PDF
        const { jsPDF } = window.jspdf;
        const imgData = canvas.toDataURL('image/png');

        // Calculate dimensions
        const imgWidth = 210; // A4 width in mm
        const pageHeight = 297; // A4 height in mm
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        let heightLeft = imgHeight;
        let position = 0;

        const doc = new jsPDF('p', 'mm', 'a4');

        // Add first page
        doc.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;

        // Add additional pages if needed
        while (heightLeft > 0) {
            position = heightLeft - imgHeight;
            doc.addPage();
            doc.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
            heightLeft -= pageHeight;
        }

        // Generate filename with timestamp
        const filename = `transcription_${new Date().getTime()}.pdf`;

        // Save the PDF
        doc.save(filename);

        // Show success message
        setTimeout(() => {
            alert(`✅ PDF exported successfully as "${filename}"!`);
        }, 500);

    } catch (error) {
        console.error('PDF export error:', error);
        alert('❌ Error exporting PDF: ' + error.message);
    }
}

// Export as PDF with Unicode support (Wrapper for current session)
async function exportToPDF(section = 'home') {
    let text1, text2, label1, label2, langName;

    if (section === 'home') {
        text1 = transcribedText.value;
        text2 = structuredText.value;
        label1 = 'Transcribed Text';
        label2 = 'Structured Text';
        langName = languageSelect.options[languageSelect.selectedIndex].text;
    } else {
        text1 = transOriginalText.value;
        text2 = transTranslatedText.value;
        label1 = 'Original Text';
        label2 = 'Translated Text';
        langName = `${transSourceLang.value} -> ${transTargetLang.value}`;
    }

    const btn = section === 'home' ? exportBtn : transExportBtn;
    const originalText = btn.textContent;
    btn.textContent = '📄 Generating...';
    btn.disabled = true;

    await generatePDF(text1, text2, label1, label2, langName, new Date().toLocaleString());

    btn.textContent = originalText;
    btn.disabled = false;
}

// Handle audio file upload
async function handleAudioUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    console.log('File selected:', file.name);
    uploadStatus.textContent = `Selected: ${file.name}. Processing...`;
    uploadStatus.className = 'status warning';

    try {
        // Check if file is audio
        if (!file.type.startsWith('audio/')) {
            throw new Error('Please select a valid audio file');
        }

        // Show audio player for manual playback if desired
        const audioUrl = URL.createObjectURL(file);
        if (uploadAudioPlayer) {
            uploadAudioPlayer.src = audioUrl;
            uploadAudioPlayer.style.display = 'block';
            // Do NOT auto-play
        }

        // Transcribe using AssemblyAI
        await transcribeAudioWithAssemblyAI(file);

    } catch (error) {
        console.error('Upload error:', error);
        uploadStatus.textContent = 'Error: ' + error.message;
        uploadStatus.className = 'status error';
        alert('Error processing audio: ' + error.message);
    }
}

// Transcribe uploaded audio file using AssemblyAI
async function transcribeAudioWithAssemblyAI(file) {
    try {
        transcribedText.value = 'Uploading to AssemblyAI...';
        uploadStatus.textContent = 'Uploading...';
        uploadStatus.className = 'status warning';

        const audioUrl = await uploadToAssemblyAI(file);

        transcribedText.value = 'Transcribing with AssemblyAI (this may take a moment)...';
        uploadStatus.textContent = 'Transcribing...';

        const transcription = await transcribeWithAssemblyAI(audioUrl);

        transcribedText.value = transcription;
        uploadStatus.textContent = 'Transcription complete!';
        uploadStatus.className = 'status success';

        // Structure the text
        await structureText(transcription);

        // Save the blob for history
        window.currentAudioBlob = file;

        return transcription;

    } catch (error) {
        console.error('AssemblyAI Transcription Error:', error);
        uploadStatus.textContent = 'Error: ' + error.message;
        uploadStatus.className = 'status error';
        transcribedText.value = 'Error during transcription.';
        throw error;
    }
}

// Helper: Upload to AssemblyAI
async function uploadToAssemblyAI(file) {
    const response = await fetch(ASSEMBLYAI_UPLOAD_URL, {
        method: 'POST',
        headers: {
            'Authorization': ASSEMBLYAI_API_KEY
        },
        body: file
    });

    if (!response.ok) {
        throw new Error(`Upload Failed: ${response.status}`);
    }

    const data = await response.json();
    return data.upload_url;
}

// Helper: Transcribe and Poll AssemblyAI (with optional translation)
async function transcribeWithAssemblyAI(audioUrl, languageCode = null, targetLanguage = null) {
    // 1. Submit Job
    const params = { audio_url: audioUrl };
    // Map language codes if needed, or let AssemblyAI auto-detect (default)
    // AssemblyAI supports 'en', 'es', etc. or 'en_us', 'hi_in'
    if (languageCode) {
        // Convert 'en-US' -> 'en_us' or 'hi-IN' -> 'hi_in'
        params.language_code = languageCode.toLowerCase().replace('-', '_');
    }

    const startResponse = await fetch(ASSEMBLYAI_TRANSCRIPT_URL, {
        method: 'POST',
        headers: {
            'Authorization': ASSEMBLYAI_API_KEY,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(params)
    });

    if (!startResponse.ok) {
        const errorText = await startResponse.text();
        console.error('AssemblyAI API Error:', errorText);
        console.error('Request params:', params);
        throw new Error(`Transcription Start Failed: ${startResponse.status} - ${errorText}`);
    }

    const startData = await startResponse.json();
    const transcriptId = startData.id;

    // 2. Poll for Completion
    while (true) {
        const pollResponse = await fetch(`${ASSEMBLYAI_TRANSCRIPT_URL}/${transcriptId}`, {
            headers: {
                'Authorization': ASSEMBLYAI_API_KEY
            }
        });

        if (!pollResponse.ok) {
            throw new Error(`Polling Failed: ${pollResponse.status}`);
        }

        const pollData = await pollResponse.json();

        if (pollData.status === 'completed') {
            // If translation was requested, return both transcript and translation
            if (targetLanguage && pollData.translated_texts) {
                const targetLangCode = targetLanguage.split('-')[0];
                return {
                    transcript: pollData.text,
                    translation: pollData.translated_texts[targetLangCode] || '[Translation not available]'
                };
            }
            // Otherwise just return the transcript text
            return pollData.text;
        } else if (pollData.status === 'error') {
            throw new Error(`Transcription Error: ${pollData.error}`);
        }

        // Wait 1 second before next poll
        await new Promise(resolve => setTimeout(resolve, 1000));
    }
}

function stopUploadedAudioPlayback() {
    try {
        if (currentUploadAudio) {
            currentUploadAudio.pause();
            currentUploadAudio.currentTime = 0;
        }
        if (currentUploadRecognition) {
            try {
                currentUploadRecognition.stop();
            } catch (e) {
                console.error('Error stopping upload recognition:', e);
            }
        }
        isUploadPlaying = false;
        uploadStatus.textContent = 'Upload playback stopped';
        uploadStatus.className = 'status warning';
    } catch (error) {
        console.error('Error stopping uploaded audio playback:', error);
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// Theme & Settings
function loadTheme() {
    const theme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', theme);
    updateThemeIcon(theme);
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const newTheme = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeIcon(newTheme);
}

function updateThemeIcon(theme) {
    if (themeToggle) themeToggle.textContent = theme === 'dark' ? '☀️ Theme' : '🌙 Theme';
}

function loadSettings() {
    if (autoSendChat) autoSendChat.checked = localStorage.getItem('autoSendChat') === 'true';
    if (enableNotifications) enableNotifications.checked = localStorage.getItem('enableNotifications') === 'true';
    if (highContrast) highContrast.checked = localStorage.getItem('highContrast') === 'true';
}

function saveSettings() {
    localStorage.setItem('autoSendChat', autoSendChat.checked);
    localStorage.setItem('enableNotifications', enableNotifications.checked);
    localStorage.setItem('highContrast', highContrast.checked);
}
