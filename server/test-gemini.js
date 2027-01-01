
import 'dotenv/config';

const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

async function testGemini() {
  if (!apiKey) {
    console.error('GEMINI_API_KEY is missing in .env');
    process.exitCode = 1;
    return;
  }

  console.log('Testing Gemini API...');
  console.log('Model:', model);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: 'Reply with a short confirmation that the Gemini API is working for the AgriSeva agricultural management application.'
                }
              ]
            }
          ]
        }),
        signal: AbortSignal.timeout(60000)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error('Gemini API test failed.');
      console.error('HTTP status:', response.status);
      console.error('Error:', data.error?.message || 'Unknown error');
      process.exitCode = 1;
      return;
    }

    const result = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || '')
      .join('\n');

    if (!result?.trim()) {
      console.error('Gemini returned no text response.');
      process.exitCode = 1;
      return;
    }

    console.log('\nGemini API connected successfully!');
    console.log('\nAI Response:');
    console.log(result);

  } catch (error) {
    console.error('Connection failed:', error.message);
    process.exitCode = 1;
  }
}

testGemini();
