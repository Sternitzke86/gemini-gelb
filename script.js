/*
  ULTIMATE Gemini-Style Image Generation Script
  Verwendet ein 2-Stufen-System:
  1. Gemini Pro optimiert den Prompt
  2. Optimierter Prompt wird an Imagen 4 gesendet
  
  FEATURES:
  - Automatischer Download der generierten Bilder
  - Verbesserte Gesichtsdarstellung durch optimierte Prompts
  - Bessere Fehlerbehandlung
*/

document.addEventListener('DOMContentLoaded', () => {
  // Referenzen auf Modal und dessen Eingabefelder für den API‑Schlüssel
  const modal = document.getElementById('apiKeyModal');
  const apiKeyInput = document.getElementById('apiKeyInput');
  const saveApiKeyBtn = document.getElementById('saveApiKey');

  // Lade einen eventuell zuvor gespeicherten API‑Schlüssel aus dem lokalen Speicher.
  let apiKey = localStorage.getItem('gemini_api_key');

  // Zeige bzw. verberge den API‑Key‑Dialog
  function showApiKeyModal() {
    if (modal) modal.style.display = 'block';
  }
  function hideApiKeyModal() {
    if (modal) modal.style.display = 'none';
  }

  // Speichere den API‑Key aus dem Modalfenster im lokalen Speicher
  if (saveApiKeyBtn) {
    saveApiKeyBtn.addEventListener('click', () => {
      const key = apiKeyInput.value.trim();
      if (key) {
        localStorage.setItem('gemini_api_key', key);
        apiKey = key;
        hideApiKeyModal();
        // Synchronisiere auch das Passwortfeld im unteren Eingabebereich
        const barInput = document.getElementById('apiKeyBarInput');
        if (barInput) barInput.value = key;
      }
    });
  }

  // Elemente für das Prompt‑Eingabefeld, das Ergebnis‑Overlay und die Nachrichtenliste
  const promptInput = document.getElementById('prompt');
  const resultModal = document.getElementById('resultModal');
  const resultContent = document.getElementById('resultContent');
  const messagesContainer = document.getElementById('messages');

  // Ladebalken: Elementreferenz und Hilfsfunktionen
  const loadingBarElem = document.getElementById('loadingBar');
  function showLoadingBar() {
    if (loadingBarElem) loadingBarElem.style.display = 'block';
  }
  function hideLoadingBar() {
    if (loadingBarElem) loadingBarElem.style.display = 'none';
  }

  // Warnung, wenn die Seite über file:// geladen wurde
  function warnIfFileProtocol() {
    if (window.location.protocol === 'file:') {
      showResult(
        'Diese Anwendung funktioniert nicht, wenn sie direkt über eine lokale Datei (file://) geöffnet wird. Bitte starte einen lokalen Webserver (z. B. mit "python -m http.server" im Projektordner) und öffne die Seite über http://localhost:PORT.'
      );
      return true;
    }
    return false;
  }

  // Anzeige eines Ergebnisses im Overlay (Bild oder Fehlermeldung)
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
  function hideResult() {
    resultModal.style.display = 'none';
  }

  // NEUE FUNKTION: Automatischer Download von Bildern (Edge-optimiert)
  async function downloadImage(imageUrl, filename) {
    try {
      console.log('🔄 Starte Download...', filename);
      
      // Edge-spezifische Behandlung
      if (window.navigator && window.navigator.msSaveOrOpenBlob) {
        // Für ältere Edge-Versionen (Legacy Edge)
        const response = await fetch(imageUrl);
        const blob = await response.blob();
        window.navigator.msSaveOrOpenBlob(blob, filename);
        console.log(`✅ Bild automatisch heruntergeladen (Legacy Edge): ${filename}`);
        return;
      }
      
      // Standard-Download für moderne Browser (Chromium Edge)
      const response = await fetch(imageUrl);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const blob = await response.blob();
      
      // Erstelle einen temporären Download-Link
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      
      // Edge-spezifische Eigenschaften
      link.href = downloadUrl;
      link.download = filename;
      link.style.display = 'none';
      link.target = '_blank';
      
      // Trigger Download mit zusätzlichen Edge-Workarounds
      document.body.appendChild(link);
      
      // Verschiedene Trigger-Methoden für Edge
      try {
        link.click();
      } catch (e) {
        // Fallback für Edge: simuliere Mouse-Event
        const event = new MouseEvent('click', {
          bubbles: true,
          cancelable: true,
          view: window
        });
        link.dispatchEvent(event);
      }
      
      // Cleanup mit Verzögerung für Edge
      setTimeout(() => {
        document.body.removeChild(link);
        window.URL.revokeObjectURL(downloadUrl);
      }, 100);
      
      console.log(`✅ Bild automatisch heruntergeladen: ${filename}`);
      
      // Zusätzliche Bestätigung für den Benutzer
      showDownloadConfirmation(filename);
      
    } catch (error) {
      console.error('❌ Download-Fehler:', error);
      
      // Fallback: Öffne Bild in neuem Tab wenn Download fehlschlägt
      try {
        window.open(imageUrl, '_blank');
        console.log('💡 Download fehlgeschlagen - Bild in neuem Tab geöffnet');
      } catch (openError) {
        console.error('❌ Auch das Öffnen in neuem Tab fehlgeschlagen:', openError);
      }
    }
  }

  // Neue Hilfsfunktion: Zeige Download-Bestätigung
  function showDownloadConfirmation(filename) {
    // Erstelle eine temporäre Benachrichtigung
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #4CAF50;
      color: white;
      padding: 12px 20px;
      border-radius: 8px;
      font-size: 14px;
      z-index: 9999;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      transition: opacity 0.3s ease;
    `;
    notification.textContent = `✅ Download: ${filename}`;
    
    document.body.appendChild(notification);
    
    // Entferne die Benachrichtigung nach 3 Sekunden
    setTimeout(() => {
      notification.style.opacity = '0';
      setTimeout(() => {
        if (document.body.contains(notification)) {
          document.body.removeChild(notification);
        }
      }, 300);
    }, 3000);
  }

  // VERBESSERTE FUNKTION: Gemini Pro optimiert den Prompt
  async function optimizePromptWithGemini(userPrompt) {
    const systemPrompt = `You are Gemini's internal Imagen 4 prompt optimizer. Your job is to transform user prompts into detailed, high-quality Imagen 4 prompts.

IMPORTANT RULES FOR BETTER RESULTS:
1. Add professional photography details: lighting, composition, camera settings, style
2. Include specific visual details: textures, colors, atmosphere, mood
3. Specify image quality: "photorealistic", "high resolution", "professional quality"  
4. Add artistic style if not specified: "cinematic", "award-winning photography", etc.
5. Keep the user's core intent but enhance dramatically
6. Use 50-150 words for optimal results
7. Write in English even if user writes in German
8. DO NOT use quotation marks in your response
9. Focus on visual elements that Imagen 4 understands well

SPECIAL RULES FOR HUMAN FACES AND PORTRAITS:
- If the prompt involves people or faces, add: "beautiful detailed facial features, expressive eyes, natural skin texture, professional portrait lighting, sharp focus on face"
- For portraits: "studio lighting, soft shadows, detailed facial structure, natural expressions, high-resolution portrait photography"
- Avoid generic terms like "person" - use more specific descriptors
- Add lighting that flatters human features: "soft diffused lighting, golden hour light, or professional studio setup"

Transform this user prompt into an optimized Imagen 4 prompt:`;

    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: `${systemPrompt}\n\n${userPrompt}`
            }]
          }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 200
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Gemini Pro optimization failed: ${response.status}`);
      }

      const data = await response.json();
      const optimizedPrompt = data.candidates[0].content.parts[0].text.trim();
      
      console.log('🔄 Gemini Pro Optimization:');
      console.log('Original:', userPrompt);
      console.log('Optimized:', optimizedPrompt);
      
      return optimizedPrompt;
    } catch (error) {
      console.error('Gemini Pro optimization error:', error);
      // Fallback mit verbesserter Gesichtsdarstellung
      const hasHumanReference = /person|mensch|gesicht|portrait|face|people|woman|man|frau|mann|kind|child/i.test(userPrompt);
      const faceEnhancement = hasHumanReference ? 
        ", beautiful detailed facial features, expressive eyes, natural skin texture, professional portrait lighting, soft diffused lighting" : "";
      
      return `Create a stunning, highly detailed, photorealistic image with professional lighting, sharp focus, vibrant colors, cinematic composition, award-winning photography quality${faceEnhancement}. Subject: ${userPrompt}`;
    }
  }

  // STUFE 2: Optimierten Prompt an Imagen 4 senden (KORRIGIERT)
  async function generateImageWithOptimizedPrompt(optimizedPrompt, originalPrompt) {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=${apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          instances: [{
            prompt: optimizedPrompt
          }],
          parameters: {
            sampleCount: 1,
            aspectRatio: "16:9",
            personGeneration: "allow_adult"
          }
        })
      });

      if (!response.ok) {
        let errorMsg = `HTTP error ${response.status}`;
        try {
          const errorData = await response.json();
          if (errorData && errorData.error && errorData.error.message) {
            errorMsg = `${errorMsg}: ${errorData.error.message}`;
          }
        } catch (e) {
          /* ignore JSON parse errors */
        }
        throw new Error(errorMsg);
      }

      const data = await response.json();
      console.log('✅ Imagen 4 Response:', data);
      
      return data;
    } catch (error) {
      console.error('Imagen 4 generation error:', error);
      throw error;
    }
  }

  // HAUPTFUNKTION: Kombiniert beide Stufen + Auto-Download
  async function sendPrompt() {
    const originalPrompt = promptInput.value.trim();
    if (!originalPrompt) return;
    if (!apiKey) {
      showResult('Kein API‑Schlüssel gefunden. Bitte gib deinen Schlüssel unten ein.');
      return;
    }

    // Erstelle eine neue Nachricht im Chatverlauf
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message';
    const promptPara = document.createElement('p');
    promptPara.className = 'prompt-text';
    promptPara.textContent = originalPrompt;
    messageDiv.appendChild(promptPara);
    
    // Füge die Nachricht in die Liste ein (ohne Statusanzeige)
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    promptInput.value = '';

    // Bei direktem file:// Zugriff abbrechen
    if (warnIfFileProtocol()) return;

    // Ladebalken einblenden
    showLoadingBar();
    try {
      // STUFE 1: Gemini Pro optimiert den Prompt
      const optimizedPrompt = await optimizePromptWithGemini(originalPrompt);

      // STUFE 2: Imagen 4 generiert das Bild
      const imageData = await generateImageWithOptimizedPrompt(optimizedPrompt, originalPrompt);

      // Imagen gibt base64-kodierte Bilder zurück
      const imageBase64 = imageData.predictions && imageData.predictions[0] && imageData.predictions[0].bytesBase64Encoded;

      if (imageBase64) {
        const imageUrl = `data:image/png;base64,${imageBase64}`;
        const img = document.createElement('img');
        img.src = imageUrl;
        img.alt = originalPrompt;
        img.classList.add('generated-image');
        img.addEventListener('click', () => {
          showResult(img.cloneNode(true));
        });
        messageDiv.appendChild(img);

        // Zeige das generierte Bild sofort groß
        showResult(img.cloneNode(true));

        // NEUE FUNKTION: Automatischer Download
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
        const filename = `prompt-battle-${timestamp}.png`;
        downloadImage(imageUrl, filename);

      } else {
        const errorP = document.createElement('p');
        errorP.textContent = 'Es wurde kein Bild zurückgegeben.';
        messageDiv.appendChild(errorP);
      }
    } catch (error) {
      console.error('Generation error:', error);

      const errorP = document.createElement('p');
      if (error.message && error.message.toLowerCase().includes('failed to fetch')) {
        errorP.textContent = 'Fehler: Die Anfrage konnte nicht gesendet werden. Überprüfe deine Internetverbindung oder starte einen lokalen Webserver.';
      } else {
        errorP.textContent = `Fehler: ${error.message}`;
      }
      errorP.style.color = 'red';
      messageDiv.appendChild(errorP);
    } finally {
      // Ladebalken ausblenden
      hideLoadingBar();
    }

    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  // Enter ohne Shift sendet den Prompt
  function autoGrow(){
    promptInput.style.height='auto';
    const max = Math.floor(window.innerHeight*0.6);
    const h = Math.min(promptInput.scrollHeight, max);
    promptInput.style.height = h + 'px';
  }
  promptInput.addEventListener('input', autoGrow);
  setTimeout(autoGrow, 0);

  promptInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendPrompt();
    }
  });

  // Klick auf das Overlay schließt es wieder (wenn außerhalb des Bildes)
  resultModal.addEventListener('click', (event) => {
    if (event.target === resultModal) {
      hideResult();
    }
  });

  // Escape schließt Modal und gegebenenfalls das API‑Key‑Modal
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      hideResult();
      hideApiKeyModal();
    }
    // Öffne den API‑Key‑Dialog mit Ctrl+K / Cmd+K
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      showApiKeyModal();
    }
  });

  // Direkt nach Laden: Fokus auf das Promptfeld
  promptInput.focus();

});
