const OPENROUTER_API_KEY = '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';

async function checkModels() {
    try {
        const response = await fetch('https://openrouter.ai/api/v1/models', {
            headers: {
                'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
                'HTTP-Referer': 'https://voicebot.local',
                'X-Title': 'Voicebot'
            }
        });

        if (!response.ok) {
            throw new Error(`API Error: ${response.status}`);
        }

        const data = await response.json();

        // Filter for Gemini models
        const geminiModels = data.data
            .filter(m => m.id.includes('gemini'))
            .map(m => ({ id: m.id, name: m.name, pricing: m.pricing }));

        console.log('Available Gemini Models:', JSON.stringify(geminiModels, null, 2));

        // Check for other free models
        const freeModels = data.data
            .filter(m => m.pricing.prompt === '0' && m.pricing.completion === '0')
            .map(m => m.id);

        console.log('Other Free Models:', JSON.stringify(freeModels.slice(0, 10), null, 2));

    } catch (error) {
        console.error('Error:', error.message);
    }
}

checkModels();
