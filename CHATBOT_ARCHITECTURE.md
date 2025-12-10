# Chatbot Architecture & Flow

## 1. Architecture Overview

The Voice-to-Text Converter Bot is a client-side web application that leverages modern browser APIs for speech recognition and the Google Gemini API for advanced natural language processing (NLP).

### Components

*   **Frontend (Client-Side):**
    *   **HTML/CSS:** Provides the user interface (Home, Translation, History, Settings).
    *   **JavaScript (`script.js`):** Handles application logic, DOM manipulation, and API calls.
    *   **Local Storage & IndexedDB:** Persists user settings, chat history, and audio recordings locally.

*   **Input Layer:**
    *   **Microphone:** Captures real-time audio via the Web Audio API / MediaDevices API.
    *   **File Upload:** Accepts audio files (e.g., MP3, WAV) for processing.
    *   **Text Input:** Allows users to type messages directly into the chat interface.

*   **Processing Layer:**
    *   **Web Speech API (`webkitSpeechRecognition`):** Performs initial real-time speech-to-text transcription on the client side.
    *   **Gemini API (`gemini-2.0-flash`):**
        *   **Structuring:** Takes raw transcribed text and organizes it into readable formats (headings, bullets).
        *   **Translation:** Translates text between languages.
        *   **Audio Analysis:** Directly processes uploaded audio files for high-accuracy transcription.
        *   **Chat Logic:** Generates contextual responses based on user queries and recent transcription history.

*   **Response Layer:**
    *   **UI Updates:** Displays transcribed text, structured notes, and chat messages in real-time.
    *   **PDF Export:** Generates downloadable PDF reports of transcriptions using `jsPDF`.
    *   **Audio Playback:** Plays back recorded or uploaded audio.

---

## 2. Data Flow (Input → Processing → Response)

### Scenario A: Voice Note to Structured Text

1.  **Input:** User clicks "Start Recording" and speaks.
2.  **Processing (Real-time):**
    *   `SpeechRecognition` captures audio and converts it to text chunks.
    *   Interim results are displayed immediately.
3.  **Processing (Post-Recording):**
    *   On stop, the final raw text is sent to the **Gemini API**.
    *   **Prompt:** "Please structure and organize the following text..."
4.  **Response:**
    *   Gemini returns formatted text (Markdown/HTML).
    *   UI updates the "Structured Text" box.
    *   Data (Raw + Structured + Audio) is saved to History (IndexedDB).

### Scenario B: Chatbot Interaction

1.  **Input:** User types a question in the "Chat with Bot" section (e.g., "Summarize my last note").
2.  **Processing:**
    *   `sendChatMessage()` function retrieves the last 3 items from `transcriptionHistory`.
    *   **Context Construction:** Combines recent notes into a context block.
    *   **API Call:** Sends `Context + User Question` to Gemini API.
3.  **Response:**
    *   Gemini generates a helpful response based on the context.
    *   Response is appended to the chat window.

### Scenario C: Audio File Translation

1.  **Input:** User uploads an audio file in the Translation section.
2.  **Processing:**
    *   File is converted to Base64.
    *   **API Call:** Sent to Gemini API with a multi-modal prompt: "Transcribe exactly in [Source Lang] and Translate to [Target Lang]".
3.  **Response:**
    *   Gemini returns a JSON object `{ original: "...", translated: "..." }`.
    *   UI updates both "Original" and "Translated" text areas.

---

## 3. Sample Conversational Flow

**User Context:** The user has just recorded a voice note about a meeting.
*   **Recorded Note:** "Meeting with the design team today at 10 AM. We discussed the new logo concepts. The client wants more blue and a modern font. Next review is on Friday."

**Step 1: Auto-Structuring (System Action)**
*   **Bot:** *[Updates Structured Text View]*
    *   **Meeting Summary**
        *   **Topic:** Design Team Meeting
        *   **Time:** 10:00 AM
        *   **Key Points:**
            *   Discussed new logo concepts.
            *   Client feedback: Needs more blue, modern font.
        *   **Action Item:** Next review on Friday.

**Step 2: User Query**
*   **User:** "What did the client say about the color?"

**Step 3: Bot Response**
*   **Bot:** "The client mentioned they want **more blue** in the logo design."

**Step 4: Follow-up**
*   **User:** "When is the next review?"
*   **Bot:** "The next review is scheduled for **Friday**."
