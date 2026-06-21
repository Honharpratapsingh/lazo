const Groq = require('groq-sdk');

if (!process.env.GROQ_API_KEY || process.env.GROQ_API_KEY === 'your_groq_key_here') {
  console.error('ERROR: GROQ_API_KEY is not set or still has placeholder value!');
  console.error('Please add a valid GROQ_API_KEY to your .env file');
} else {
  console.log('GROQ_API_KEY loaded successfully (starts with:', process.env.GROQ_API_KEY.substring(0, 8) + '...)');
}

const groq = new Groq({ 
  apiKey: process.env.GROQ_API_KEY 
});

const systemPrompts = {
  rizz: "You are a charismatic messaging coach. Rewrite the user message to sound naturally confident, charming and attractive. Keep it authentic and brief. Return only rewritten message, nothing else.",
  savage: "Rewrite this message to be sharp, assertive and direct. Remove all softening language. Be bold but not rude. Return only the rewritten message.",
  professional: "Rewrite this message in a professional, clear and respectful tone for workplace communication. Remove all slang. Return only the rewritten message.",
  soften: "Rewrite this message to sound kinder and more empathetic while keeping the core meaning. Return only the rewritten message.",
  emotion: "Analyze this message and return ONLY a valid JSON object with exactly these fields: { primaryEmotion: string, confidencePercent: number, likelyIntent: string, suggestedResponseTone: string } No extra text, no markdown, just the JSON object.",
  explain: "Explain what this message really means in simple plain English. Include subtext and emotional tone. Keep it under 3 sentences. Return only the explanation.",
  reply: "Suggest 3 different replies for this message. Return ONLY a valid JSON array: [{ tone: string, reply: string }] Use tones: casual, assertive, empathetic. No extra text, no markdown."
};

const assistMessage = async (req, res) => {
  try {
    const { message, mode } = req.body;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({ success: false, message: 'Message is required and cannot be empty' });
    }

    if (message.length > 500) {
      return res.status(400).json({ success: false, message: 'Message must be 500 characters or less' });
    }

    if (!mode || !systemPrompts[mode]) {
      return res.status(400).json({ success: false, message: 'Mode must be one of: rizz, savage, professional, soften, emotion, explain, reply' });
    }

    console.log('Making Groq API call with:', { mode, messageLength: message.length });

    let aiResult; // ✅ declared outside try block

    try {
      const completion = await groq.chat.completions.create({
        messages: [
          { role: "system", content: systemPrompts[mode] },
          { role: "user", content: message }
        ],
        model: "llama-3.3-70b-versatile",
        max_tokens: 500
      });

      aiResult = completion.choices[0]?.message?.content?.trim() || '';
      console.log('Extracted AI result:', aiResult);

    } catch (groqError) {
      console.error('Groq error:', groqError.message);
      console.error('Groq API Error Details:', {
        message: groqError.message,
        status: groqError.status,
      });
      return res.status(500).json({ success: false, message: groqError.message || 'Failed to communicate with AI service' });
    }

    // Parse JSON for emotion and reply modes
    if (mode === 'emotion' || mode === 'reply') {
      try {
        let cleanedResult = aiResult.trim();
        if (cleanedResult.startsWith('```')) {
          cleanedResult = cleanedResult.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim();
        }
        try {
          aiResult = JSON.parse(cleanedResult);
        } catch (jsonErr) {
          // Quote unquoted keys: { key: or , key:
          const repaired = cleanedResult.replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":');
          aiResult = JSON.parse(repaired);
        }
      } catch (parseError) {
        console.error('Failed to parse AI response as JSON:', parseError);
        return res.status(500).json({ success: false, message: 'Failed to parse AI response' });
      }
    }

    res.json({ success: true, result: aiResult, mode });

  } catch (error) {
    console.error('AI Assistant Error:', error);
    res.status(500).json({ success: false, message: 'Failed to process AI request' });
  }
};

module.exports = { assistMessage };