# Audio File Upload Transcription Guide

## ✅ Current Implementation (Free, Client-Side)

I've implemented audio file transcription using **Web Audio API + Web Speech API**. This solution:
- ✅ **Free** - No API keys needed
- ✅ **Client-side** - Works in browser
- ✅ **Privacy** - Audio stays on your device
- ⚠️ **Limitation** - Audio is played through speakers during transcription

### How It Works:
1. Upload an audio file (MP3, WAV, OGG, etc.)
2. The audio is played through your speakers
3. Web Speech API listens and transcribes in real-time
4. Text appears as the audio plays

### Supported Audio Formats:
- MP3
- WAV
- OGG
- M4A
- WebM
- Most common audio formats

### How to Use:
1. Click **"Upload Audio File"** button
2. Select your audio file
3. Audio will play and transcribe automatically
4. Wait for transcription to complete

---

## 🚀 Option 2: Google Cloud Speech-to-Text API (More Accurate)

For better accuracy and offline audio processing, you can use Google Cloud Speech-to-Text API.

### Setup Steps:

#### 1. Get Google Cloud API Key

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable **"Cloud Speech-to-Text API"**
4. Go to **APIs & Services > Credentials**
5. Click **"Create Credentials" > "API Key"**
6. Copy your API key

#### 2. Add API Key to Code

Open `script.js` and replace:
```javascript
const GOOGLE_API_KEY = 'YOUR_GOOGLE_API_KEY';
```

With your actual key:
```javascript
const GOOGLE_API_KEY = 'AIzaSyC1234567890abcdefghijklmnop';
```

#### 3. Update the Upload Function

Replace the `transcribeAudioFile` function with this Google Cloud version:

```javascript
// Transcribe using Google Cloud Speech-to-Text API
async function transcribeAudioFile(file) {
    const SPEECH_API_URL = `https://speech.googleapis.com/v1/speech:recognize?key=${GOOGLE_API_KEY}`;
    
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        
        reader.onload = async (e) => {
            try {
                // Convert to base64
                const audioData = e.target.result.split(',')[1];
                
                // Determine encoding from file type
                let encoding = 'LINEAR16';
                let sampleRate = 16000;
                
                if (file.type.includes('mp3')) {
                    encoding = 'MP3';
                } else if (file.type.includes('webm')) {
                    encoding = 'WEBM_OPUS';
                    sampleRate = 48000;
                } else if (file.type.includes('ogg')) {
                    encoding = 'OGG_OPUS';
                }
                
                uploadStatus.textContent = 'Sending to Google Cloud...';
                uploadStatus.className = 'status warning';
                
                const response = await fetch(SPEECH_API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        config: {
                            encoding: encoding,
                            sampleRateHertz: sampleRate,
                            languageCode: languageSelect.value,
                            enableAutomaticPunctuation: true,
                            model: 'default'
                        },
                        audio: {
                            content: audioData
                        }
                    })
                });
                
                if (!response.ok) {
                    const error = await response.json();
                    throw new Error(`API Error: ${error.error.message}`);
                }
                
                const data = await response.json();
                
                if (data.results && data.results.length > 0) {
                    const transcription = data.results
                        .map(result => result.alternatives[0].transcript)
                        .join(' ');
                    
                    transcribedText.value = transcription;
                    uploadStatus.textContent = 'Transcription complete!';
                    uploadStatus.className = 'status success';
                    
                    // Structure the text
                    await structureText(transcription);
                    resolve(transcription);
                } else {
                    throw new Error('No transcription results');
                }
                
            } catch (error) {
                console.error('Google Cloud API error:', error);
                uploadStatus.textContent = 'Error: ' + error.message;
                uploadStatus.className = 'status error';
                reject(error);
            }
        };
        
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
    });
}
```

### Google Cloud API Benefits:
- ✅ More accurate transcription
- ✅ No audio playback needed
- ✅ Supports longer audio files
- ✅ Better language support
- ✅ Automatic punctuation
- ✅ Speaker diarization (who said what)
- ⚠️ Requires API key
- ⚠️ Costs money after free tier

### Pricing:
- **Free Tier**: 60 minutes per month
- **After Free Tier**: $0.006 per 15 seconds (~$1.44 per hour)

---

## 🔧 Option 3: AssemblyAI (Alternative API)

AssemblyAI is another great option with better pricing:

### Setup:
1. Sign up at [AssemblyAI](https://www.assemblyai.com/)
2. Get your API key from dashboard
3. Use this code:

```javascript
async function transcribeAudioFile(file) {
    const ASSEMBLYAI_API_KEY = 'your_assemblyai_api_key';
    
    try {
        // Step 1: Upload file
        const uploadResponse = await fetch('https://api.assemblyai.com/v2/upload', {
            method: 'POST',
            headers: {
                'authorization': ASSEMBLYAI_API_KEY,
            },
            body: file
        });
        
        const { upload_url } = await uploadResponse.json();
        
        // Step 2: Request transcription
        const transcriptResponse = await fetch('https://api.assemblyai.com/v2/transcript', {
            method: 'POST',
            headers: {
                'authorization': ASSEMBLYAI_API_KEY,
                'content-type': 'application/json'
            },
            body: JSON.stringify({
                audio_url: upload_url,
                language_code: languageSelect.value.split('-')[0]
            })
        });
        
        const { id } = await transcriptResponse.json();
        
        // Step 3: Poll for completion
        let transcript = null;
        while (transcript === null || transcript.status !== 'completed') {
            await new Promise(resolve => setTimeout(resolve, 3000));
            
            const pollingResponse = await fetch(`https://api.assemblyai.com/v2/transcript/${id}`, {
                headers: {
                    'authorization': ASSEMBLYAI_API_KEY
                }
            });
            
            transcript = await pollingResponse.json();
            
            if (transcript.status === 'error') {
                throw new Error(transcript.error);
            }
            
            uploadStatus.textContent = `Processing... ${transcript.status}`;
        }
        
        transcribedText.value = transcript.text;
        uploadStatus.textContent = 'Transcription complete!';
        uploadStatus.className = 'status success';
        
        await structureText(transcript.text);
        
    } catch (error) {
        console.error('AssemblyAI error:', error);
        uploadStatus.textContent = 'Error: ' + error.message;
        uploadStatus.className = 'status error';
    }
}
```

### AssemblyAI Benefits:
- ✅ Very accurate
- ✅ Better pricing than Google
- ✅ Easy to use
- ✅ Good documentation
- **Free Tier**: 5 hours per month

---

## 📊 Comparison

| Feature | Current (Free) | Google Cloud | AssemblyAI |
|---------|---------------|--------------|------------|
| Cost | Free | $1.44/hour | $0.65/hour |
| Accuracy | Good | Excellent | Excellent |
| Setup | None | API Key | API Key |
| Audio Playback | Required | Not required | Not required |
| Max File Size | Browser limit | 10 MB | 2 GB |
| Languages | Many | 125+ | 50+ |
| Free Tier | Unlimited | 60 min/month | 5 hours/month |

---

## 🎯 Recommendation

### For Personal Use:
✅ **Use the current free implementation** - It works well for most cases

### For Production/Business:
✅ **Use AssemblyAI** - Better pricing and accuracy

### For Enterprise:
✅ **Use Google Cloud** - Most reliable and scalable

---

## 🐛 Troubleshooting

### "No speech detected in audio file"
- Make sure audio has clear speech
- Check audio volume is not too low
- Try a different audio file

### "Error decoding audio"
- File format might not be supported
- Try converting to MP3 or WAV
- Check if file is corrupted

### "Speech recognition not supported"
- Use Chrome, Edge, or Safari
- Update browser to latest version

### API Errors
- Check API key is correct
- Verify API is enabled in console
- Check billing is set up (for paid APIs)

---

## 💡 Tips

1. **Best Audio Quality**: Use WAV or high-quality MP3
2. **Clear Speech**: Reduce background noise
3. **File Size**: Keep under 10 MB for best performance
4. **Language**: Select correct language before uploading
5. **Testing**: Test with short clips first

---

## 🎉 You're All Set!

Your audio upload feature is now working! Choose the option that best fits your needs:
- **Free**: Current implementation (already working)
- **Paid**: Google Cloud or AssemblyAI (more accurate)

Happy transcribing! 🎤✨
