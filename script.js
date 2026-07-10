/*
  GEMINI 2.5 FLASH IMAGE (Nano Banana) - GELBE STATION
  KOSTENLOS bis zu 500 Bilder/Tag!
  API Key: https://aistudio.google.com/apikey
*/

document.addEventListener('DOMContentLoaded', () => {
  const modal = document.getElementById('apiKeyModal');
  const apiKeyInput = document.getElementById('apiKeyInput');
  const saveApiKeyBtn = document.getElementById('saveApiKey');
  let apiKey = localStorage.getItem('gemini_api_key_yellow');

  function showApiKeyModal() { if (modal) modal.style.display = 'block'; }
  function hideApiKeyModal() { if (modal) modal.style.display = 'none'; }

  if (saveApiKeyBtn) {
    saveApiKeyBtn.addEventListener('click', () => {
      const key = apiKeyInput.value.trim();
      if (key) {
        localStorage.setItem('gemini_api_key_yellow', key);
        apiKey = key;
        hideApiKeyModal();
      }
    });
  }

  const promptInput = document.getElementById('prompt');
  const resultModal = document.getElementById('resultModal');
  const resultContent = document.getElementById('resultContent');
  const messagesContainer = document.getElementById('messages');
  const loadingBarElem = document.getElementById('loadingBar');

  function showLoadingBar() { if (loadingBarElem) loadingBarElem.style.display = 'block'; }
  function hideLoadingBar() { if (loadingBarElem) loadingBarElem.style.display = 'none'; }
  
  function showResult(content) {
    resultContent.innerHTML = '';
    if (typeof content === 'string') {
      const p = document.createElement('p');
      p.textContent = content;
      resultContent.appendChild(p);
    } else if (content instanceof HTMLElement) {
      resultContent.appendChild(content);
    }
    resultModal.style.display = 'flex';
  }
  
  function hideResult() { resultModal.style.display = 'none'; }

  // STUFE 1: Gemini 2.0 Flash optimiert den Prompt (Text)
  async function optimizePromptWithGemini(userPrompt) {
    const systemPrompt = `You are an expert AI image prompt engineer. Transform this user prompt into a detailed, high-quality prompt for image generation.

RULES:
1. Add professional photography details: lighting, composition, camera settings
2. Include specific visual details: textures, colors, atmosphere, mood
3. Specify quality: "photorealistic", "high resolution", "8K"
4. Add artistic style: "cinematic", "award-winning photography"
5. Use 50-150 words
6. Write in English (even if user writes in German)
7. NO quotation marks in output
8. For faces: add "beautiful detailed facial features, expressive eyes, natural skin texture, professional portrait lighting"

User prompt: ${userPrompt}

OUTPUT ONLY THE OPTIMIZED PROMPT:`;

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: systemPrompt }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 200 }
          })
        }
      );

      if (!response.ok) throw new Error(`Gemini API error: ${response.status}`);
      const data = await response.json();
      const optimizedPrompt = data.candidates[0].content.parts[0].text.trim();
      
      console.log('🔄 Gemini Optimization (Yellow):', userPrompt, '→', optimizedPrompt);
      return optimizedPrompt;
    } catch (error) {
      console.error('Gemini optimization error:', error);
      return `Create a stunning, photorealistic image with professional lighting, sharp focus, vibrant colors, cinematic composition. Subject: ${userPrompt}`;
    }
  }

  // STUFE 2: Gemini 2.5 Flash Image (Nano Banana) generiert das Bild - KOSTENLOS!
  async function generateImageWithNanoBanana(optimizedPrompt) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [{ text: optimizedPrompt }]
            }],
            generationConfig: {
              responseModalities: ["IMAGE"]
            }
          })
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`Nano Banana error: ${response.status} - ${JSON.stringify(errorData)}`);
      }

      const data = await response.json();
      console.log('✅ Nano Banana Response:', data);
      
      // Suche nach dem Bild in der Antwort
      const parts = data.candidates?.[0]?.content?.parts;
      if (parts) {
        for (const part of parts) {
          if (part.inlineData) {
            return {
              base64: part.inlineData.data,
              mimeType: part.inlineData.mimeType || 'image/png'
            };
          }
        }
      }
      
      throw new Error('Keine Bilddaten in der Antwort gefunden');
    } catch (error) {
      console.error('Nano Banana generation error:', error);
      throw error;
    }
  }

  function downloadBase64Image(base64Data, mimeType, filename) {
    try {
      const byteCharacters = atob(base64Data);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: mimeType });
      
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        document.body.removeChild(link);
        window.URL.revokeObjectURL(downloadUrl);
      }, 100);
      
      const notification = document.createElement('div');
      notification.style.cssText = `position: fixed; top: 20px; right: 20px; background: #4CAF50; color: white; padding: 12px 20px; border-radius: 8px; font-size: 14px; z-index: 9999; box-shadow: 0 4px 12px rgba(0,0,0,0.3); transition: opacity 0.3s;`;
      notification.textContent = `✅ Download: ${filename}`;
      document.body.appendChild(notification);
      setTimeout(() => {
        notification.style.opacity = '0';
        setTimeout(() => document.body.contains(notification) && document.body.removeChild(notification), 300);
      }, 3000);
    } catch (error) {
      console.error('Download-Fehler:', error);
    }
  }

  async function sendPrompt() {
    const originalPrompt = promptInput.value.trim();
    if (!originalPrompt) return;
    if (!apiKey) {
      showResult('Kein Gemini API-Schlüssel. Hole dir einen kostenlosen Key: https://aistudio.google.com/apikey');
      return;
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = 'message';
    const promptPara = document.createElement('p');
    promptPara.className = 'prompt-text';
    promptPara.textContent = originalPrompt;
    messageDiv.appendChild(promptPara);
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    promptInput.value = '';
    showLoadingBar();
    
    try {
      console.log('🔄 Optimiere Prompt mit Gemini 2.0 Flash...');
      const optimizedPrompt = await optimizePromptWithGemini(originalPrompt);
      
      console.log('🍌 Generiere Bild mit Nano Banana (Gemini 2.5 Flash Image)...');
      const imageResult = await generateImageWithNanoBanana(optimizedPrompt);

      const img = document.createElement('img');
      img.src = `data:${imageResult.mimeType};base64,${imageResult.base64}`;
      img.alt = originalPrompt;
      img.classList.add('generated-image');
      img.addEventListener('click', () => showResult(img.cloneNode(true)));
      messageDiv.appendChild(img);
      showResult(img.cloneNode(true));

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
      const extension = imageResult.mimeType.includes('png') ? 'png' : 'jpg';
      const filename = `prompt-battle-yellow-${timestamp}.${extension}`;
      downloadBase64Image(imageResult.base64, imageResult.mimeType, filename);
    } catch (error) {
      console.error('Fehler:', error);
      const errorP = document.createElement('p');
      errorP.textContent = `Fehler: ${error.message}`;
      errorP.style.color = 'red';
      messageDiv.appendChild(errorP);
    } finally {
      hideLoadingBar();
    }
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  function autoGrow() {
    promptInput.style.height = 'auto';
    const max = Math.floor(window.innerHeight * 0.6);
    promptInput.style.height = Math.min(promptInput.scrollHeight, max) + 'px';
  }
  
  promptInput.addEventListener('input', autoGrow);
  setTimeout(autoGrow, 0);
  promptInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendPrompt();
    }
  });

  resultModal.addEventListener('click', (event) => {
    if (event.target === resultModal) hideResult();
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      hideResult();
      hideApiKeyModal();
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      showApiKeyModal();
    }
  });

  promptInput.focus();
  window.sendPrompt = sendPrompt;
});