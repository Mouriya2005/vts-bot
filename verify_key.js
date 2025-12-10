const KEY = 'db4f05c373a84e41bd8778a6250fc382';

async function verify() {
    console.log('Testing key:', KEY);

    // 1. Test OpenAI
    try {
        console.log('Testing OpenAI...');
        const resp = await fetch('https://api.openai.com/v1/models', {
            headers: { 'Authorization': `Bearer ${KEY}` }
        });
        if (resp.ok) {
            console.log('SUCCESS: Key works with OpenAI!');
            return;
        } else {
            console.log(`OpenAI Failed: ${resp.status}`);
        }
    } catch (e) { console.log('OpenAI Error:', e.message); }

    // 2. Test OpenRouter
    try {
        console.log('Testing OpenRouter...');
        const resp = await fetch('https://openrouter.ai/api/v1/auth/key', {
            headers: { 'Authorization': `Bearer ${KEY}` }
        });
        if (resp.ok) {
            console.log('SUCCESS: Key works with OpenRouter!');
            return;
        } else {
            console.log(`OpenRouter Failed: ${resp.status}`);
        }
    } catch (e) { console.log('OpenRouter Error:', e.message); }

    // 3. Test AssemblyAI (Common 32-char key)
    try {
        console.log('Testing AssemblyAI...');
        const resp = await fetch('https://api.assemblyai.com/v2/upload', {
            method: 'POST',
            headers: { 'Authorization': KEY }
        });
        // 400 or 200 means auth worked (401 means failed)
        if (resp.status !== 401) {
            console.log('SUCCESS: Key might be AssemblyAI (Status ' + resp.status + ')');
        } else {
            console.log(`AssemblyAI Failed: ${resp.status}`);
        }
    } catch (e) { console.log('AssemblyAI Error:', e.message); }

    console.log('DONE');
}

verify();
