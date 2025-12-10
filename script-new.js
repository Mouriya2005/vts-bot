// Voice-to-Text Converter Bot - New Implementation
// Uses Web Speech API for transcription and Gemini API for structuring

// DOM elements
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
const historyBtn = document.getElementById('history-btn');
const historyModal = document.getElementById('history-modal');
const historyList = document.getElementById('history-list');
const closeModal = document.querySelector('.close');

// State variables
let recognition = null;
let isRecording = false;
let transcriptionHistory = [];

// API Keys and URLs
const GEMINI_API_KEY = 'AIzaSyDCCHbE2sxlxTyjW-qRs1gxp_y3lRPHrao';
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
    checkMicrophonePermission();
    loadHistoryFromStorage();
    // Check if speech recognition is supported
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        recordingStatus.textContent = 'Speech recognition not supported. Please use Chrome or Edge.';
        recordBtn.disabled = true;
    }
});

// Check microphone permission
async function checkMicrophonePermission() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(track => track.stop());
        recordBtn.disabled = false;
        console.log('Microphone permission granted');
    } catch (error) {
        if (error.name === 'NotAllowedError') {
            recordingStatus.textContent = 'Microphone access denied. Please allow microphone access in browser settings and refresh the page.';
        } else {
            recordingStatus.textContent = 'Error accessing microphone. Please check your browser settings and ensure HTTPS is used.';
        }
        recordBtn.disabled = true;
        console.error('Microphone permission error:', error);
    }
}

// Retry microphone permission
retryPermissionBtn.addEventListener('click', () => {
    recordingStatus.textContent = 'Checking microphone permission...';
    checkMicrophonePermission();
});

// Start recording
recordBtn.addEventListener('click', startRecording);

function startRecording() {
    if (isRecording) return;
    
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        recordingStatus.textContent = 'Speech recognition not supported in this browser. Try Chrome.';
        return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    
    recognition.continuous = true; // Enable continuous recognition for longer content
    recognition.interimResults = true; // Show interim results
    recognition.maxAlternatives = 1;
    recognition.lang = languageSelect.value;
    
    recognition.onstart = () => {
        isRecording = true;
        recordBtn.disabled = true;
        stopBtn.disabled = false;
        recordingStatus.textContent = 'Listening... Speak now';
        transcribedText.value = '';
    };
    
    recognition.onresult = (event) => {
        let finalTranscript = transcribedText.value;
        
        for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
                finalTranscript += transcript;
            } else {
                // For interim results, you can show them but for now, we'll accumulate final ones
                // To show real-time, you might want to display interim separately
            }
        }
        
        transcribedText.value = finalTranscript.trim();
    };
    
    recognition.onerror = (event) => {
        recordingStatus.textContent = `Error: ${event.error}`;
        console.error('Speech recognition error:', event.error);
        resetRecordingState();
    };
    
    recognition.onend = () => {
        if (isRecording) {
            // In continuous mode, onend might be called between results, but we don't need to restart
            // Only stop if user clicked stop or there's an error
            console.log('Recognition ended, but continuing if recording');
        } else {
            resetRecordingState();
            if (transcribedText.value.trim()) {
                structureText(transcribedText.value.trim());
            } else {
                recordingStatus.textContent = 'Ready';
            }
        }
    };
    
    try {
        recognition.start();
    } catch (error) {
        recordingStatus.textContent = 'Error starting recognition. Please check microphone permissions.';
        console.error('Error starting recognition:', error);
        resetRecordingState();
        stopRecording();
    }
}

// Stop recording
stopBtn.addEventListener('click', manualStopAndProcess);

function manualStopAndProcess() {
    if (recognition && isRecording) {
        recognition.abort(); // Force stop the recognition
        recognition.stop(); // Ensure it's stopped
        isRecording = false;
        recordBtn.disabled = false;
        stopBtn.disabled = true;
        recordingStatus.textContent = 'Processing...';
        // Process the current transcribed text
        setTimeout(() => {
            if (transcribedText.value.trim()) {
                structureText(transcribedText.value.trim());
            } else {
                recordingStatus.textContent = 'Ready';
            }
        }, 100);
    }
}

// Reset recording state
function resetRecordingState() {
    isRecording = false;
    recordBtn.disabled = false;
    stopBtn.disabled = true;
    recordingStatus.textContent = 'Ready';
}

// Structure text using Gemini API
async function structureText(text) {
    if (!text || !text.trim()) {
        recordingStatus.textContent = 'Ready';
        return;
    }
    
    try {
        recordingStatus.textContent = 'Structuring text with AI...';
        
        const prompt = `Please structure the following text into a well-organized format with headings, bullet points, and key information highlighted. Keep the original language and make it easy to read:\n\n${text}`;
        
        console.log('Sending to Gemini API:', prompt);
        
        const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{
                        text: prompt
                    }]
                }],
                generationConfig: {
                    temperature: 0.3,
                    topK: 40,
                    topP: 0.95,
                    maxOutputTokens: 1024,
                }
            })
        });
        
        if (!response.ok) {
            throw new Error(`Gemini API error: ${response.status} - ${response.statusText}`);
        }
        
        const data = await response.json();
        console.log('Gemini API response:', data);
        
        if (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text) {
            const structured = data.candidates[0].content.parts[0].text;
            structuredText.value = structured;
            
            // Save to history
            const timestamp = new Date().toLocaleString();
            if (transcribedText && structuredText && languageSelect) {
                transcriptionHistory.push({
                    timestamp,
                    language: languageSelect.value,
                    transcribed: transcribedText.value,
                    structured: structured
                });
                saveHistoryToStorage();
            }
        } else {
            structuredText.value = 'Error: Invalid response from Gemini API. Please check your API key and try again.';
            console.error('Invalid Gemini API response structure:', data);
            // Fallback: Provide a simple structured version
            structuredText.value = `**Transcribed Text:**\n${text}\n\n**Note:** AI structuring failed. Please check your Gemini API key.`;
        }
        
        recordingStatus.textContent = 'Ready';
        
    } catch (error) {
        // If API fails completely, provide a mock structured response
        structuredText.value = `**Mock Structured Response:**\n\n## Summary\n${text}\n\n**Note:** Using mock response because Gemini API is not available. For real AI structuring, please ensure your API key is valid.`;
        recordingStatus.textContent = 'Ready';
        console.error('Structuring error, using mock response:', error);
    }
}

// Save history to localStorage
function saveHistoryToStorage() {
    localStorage.setItem('transcriptionHistory', JSON.stringify(transcriptionHistory));
}

// Load history from localStorage
function loadHistoryFromStorage() {
    const stored = localStorage.getItem('transcriptionHistory');
    if (stored) {
        transcriptionHistory = JSON.parse(stored);
    }
}

// Clear all outputs
clearBtn.addEventListener('click', () => {
    transcribedText.value = '';
    structuredText.value = '';
    recordingStatus.textContent = 'Ready';
});

// Save transcription
saveBtn.addEventListener('click', () => {
    if (transcribedText.value || structuredText.value) {
        const timestamp = new Date().toLocaleString();
        transcriptionHistory.push({
            timestamp,
            language: languageSelect ? languageSelect.value : 'unknown',
            transcribed: transcribedText.value,
            structured: structuredText.value
        });
        saveHistoryToStorage();
        alert('Transcription saved to history!');
    } else {
        alert('No transcription to save.');
    }
});

// Export as PDF (simplified)
exportBtn.addEventListener('click', () => {
    const content = `Transcribed Text:\n${transcribedText.value}\n\nStructured Text:\n${structuredText.value}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'transcription.txt';
    a.click();
    URL.revokeObjectURL(url);
});

// View history
historyBtn.addEventListener('click', () => {
    displayHistory();
    historyModal.style.display = 'block';
});

// Close modal
closeModal.addEventListener('click', () => {
    historyModal.style.display = 'none';
});

window.addEventListener('click', (event) => {
    if (event.target == historyModal) {
        historyModal.style.display = 'none';
    }
});

// Display history in modal
function displayHistory() {
    historyList.innerHTML = '';
    if (transcriptionHistory.length === 0) {
        historyList.innerHTML = '<p>No transcriptions in history.</p>';
        return;
    }
    
    transcriptionHistory.forEach((item, index) => {
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        historyItem.innerHTML = `
            <div class="history-header">
                <span class="timestamp">${item.timestamp}</span>
                <span class="language">${getLanguageName(item.language)}</span>
            </div>
            <div class="history-content">
                <p><strong>Transcribed:</strong> ${item.transcribed}</p>
                <p><strong>Structured:</strong> ${item.structured}</p>
            </div>
            <button class="delete-btn" onclick="deleteHistoryItem(${index})">Delete</button>
        `;
        historyList.appendChild(historyItem);
    });
}

// Get language name from code
function getLanguageName(code) {
    const languages = {
        'hi-IN': 'Hindi', 'ta-IN': 'Tamil', 'te-IN': 'Telugu', 'bn-IN': 'Bengali',
        'mr-IN': 'Marathi', 'gu-IN': 'Gujarati', 'kn-IN': 'Kannada', 'ml-IN': 'Malayalam',
        'pa-IN': 'Punjabi', 'ur-IN': 'Urdu', 'or-IN': 'Odia', 'as-IN': 'Assamese'
    };
    return languages[code] || 'Unknown';
}

// Delete history item (global function for onclick)
function deleteHistoryItem(index) {
    transcriptionHistory.splice(index, 1);
    saveHistoryToStorage();
    displayHistory();
}
