class TTSController {
  constructor() {
    this.synthesis = window.speechSynthesis;
    this.utterance = null;
    this.selectedText = '';
    this.isPlaying = false;
    this.isPaused = false;
    
    this.initializeElements();
    this.loadSettings();
    this.setupEventListeners();
    this.loadVoices();
  }

  initializeElements() {
    this.speedSlider = document.getElementById('speed');
    this.speedValue = document.getElementById('speedValue');
    this.voiceSelect = document.getElementById('voice');
    this.playBtn = document.getElementById('playBtn');
    this.pauseBtn = document.getElementById('pauseBtn');
    this.stopBtn = document.getElementById('stopBtn');
    this.statusText = document.getElementById('statusText');
  }

  setupEventListeners() {
    // Speed control
    this.speedSlider.addEventListener('input', (e) => {
      const speed = parseFloat(e.target.value);
      this.speedValue.textContent = speed.toFixed(1);
      this.saveSettings();
    });

    // Voice selection
    this.voiceSelect.addEventListener('change', () => {
      this.saveSettings();
    });

    // Control buttons
    this.playBtn.addEventListener('click', () => this.play());
    this.pauseBtn.addEventListener('click', () => this.pause());
    this.stopBtn.addEventListener('click', () => this.stop());

    // Listen for voices loaded
    this.synthesis.addEventListener('voiceschanged', () => {
      this.loadVoices();
    });
  }

  loadVoices() {
    const voices = this.synthesis.getVoices();
    const japaneseVoices = voices.filter(voice => 
      voice.lang.startsWith('ja') || voice.name.includes('Japanese')
    );

    // Clear existing options except default
    while (this.voiceSelect.children.length > 1) {
      this.voiceSelect.removeChild(this.voiceSelect.lastChild);
    }

    // Add Japanese voices
    japaneseVoices.forEach(voice => {
      const option = document.createElement('option');
      option.value = voice.name;
      option.textContent = `${voice.name} (${voice.lang})`;
      this.voiceSelect.appendChild(option);
    });

    // If no Japanese voices, add all available voices
    if (japaneseVoices.length === 0) {
      voices.forEach(voice => {
        const option = document.createElement('option');
        option.value = voice.name;
        option.textContent = `${voice.name} (${voice.lang})`;
        this.voiceSelect.appendChild(option);
      });
    }
  }

  async getSelectedText() {
    return new Promise((resolve) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'getSelectedText' }, (response) => {
          resolve(response ? response.text : '');
        });
      });
    });
  }

  async play() {
    try {
      // Get selected text from the active tab
      const selectedText = await this.getSelectedText();
      
      if (!selectedText || selectedText.trim() === '') {
        this.updateStatus('テキストが選択されていません。Webページでテキストを選択してください。');
        return;
      }

      this.selectedText = selectedText.trim();
      
      if (this.isPaused && this.utterance) {
        // Resume paused speech
        this.synthesis.resume();
        this.isPaused = false;
        this.isPlaying = true;
        this.updateStatus('読み上げを再開しました');
        this.updateButtonStates();
        return;
      }

      // Stop any current speech
      this.synthesis.cancel();

      // Create new utterance
      this.utterance = new SpeechSynthesisUtterance(this.selectedText);
      this.utterance.lang = 'ja-JP';
      this.utterance.rate = parseFloat(this.speedSlider.value);
      
      // Set voice if selected
      const selectedVoiceName = this.voiceSelect.value;
      if (selectedVoiceName) {
        const voices = this.synthesis.getVoices();
        const selectedVoice = voices.find(voice => voice.name === selectedVoiceName);
        if (selectedVoice) {
          this.utterance.voice = selectedVoice;
        }
      }

      // Set up event handlers
      this.utterance.onstart = () => {
        this.isPlaying = true;
        this.isPaused = false;
        this.updateStatus('読み上げ中...');
        this.updateButtonStates();
        document.body.classList.add('speaking');
      };

      this.utterance.onend = () => {
        this.isPlaying = false;
        this.isPaused = false;
        this.updateStatus('読み上げが完了しました');
        this.updateButtonStates();
        document.body.classList.remove('speaking');
      };

      this.utterance.onerror = (event) => {
        this.isPlaying = false;
        this.isPaused = false;
        this.updateStatus(`エラーが発生しました: ${event.error}`);
        this.updateButtonStates();
        document.body.classList.remove('speaking');
      };

      this.utterance.onpause = () => {
        this.isPaused = true;
        this.updateStatus('読み上げを一時停止中');
        this.updateButtonStates();
      };

      // Start speech
      this.synthesis.speak(this.utterance);
      
    } catch (error) {
      this.updateStatus('読み上げの開始でエラーが発生しました');
      console.error('TTS Error:', error);
    }
  }

  pause() {
    if (this.isPlaying && !this.isPaused) {
      this.synthesis.pause();
    } else if (this.isPaused) {
      this.synthesis.resume();
    }
  }

  stop() {
    this.synthesis.cancel();
    this.isPlaying = false;
    this.isPaused = false;
    this.updateStatus('読み上げを停止しました');
    this.updateButtonStates();
    document.body.classList.remove('speaking');
  }

  updateStatus(message) {
    this.statusText.textContent = message;
  }

  updateButtonStates() {
    this.playBtn.disabled = this.isPlaying && !this.isPaused;
    this.pauseBtn.disabled = !this.isPlaying;
    this.stopBtn.disabled = !this.isPlaying && !this.isPaused;

    // Update button text based on state
    if (this.isPaused) {
      this.pauseBtn.textContent = '▶️ 再開';
    } else {
      this.pauseBtn.textContent = '⏸️ 一時停止';
    }
  }

  saveSettings() {
    const settings = {
      speed: this.speedSlider.value,
      voice: this.voiceSelect.value
    };
    chrome.storage.sync.set({ ttsSettings: settings });
  }

  loadSettings() {
    chrome.storage.sync.get(['ttsSettings'], (result) => {
      if (result.ttsSettings) {
        const settings = result.ttsSettings;
        this.speedSlider.value = settings.speed || 1;
        this.speedValue.textContent = parseFloat(settings.speed || 1).toFixed(1);
        this.voiceSelect.value = settings.voice || '';
      }
    });
  }
}

// Initialize when popup opens
document.addEventListener('DOMContentLoaded', () => {
  new TTSController();
});