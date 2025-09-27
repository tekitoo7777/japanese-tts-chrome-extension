// Content script to handle text selection
(function() {
  let selectedText = '';

  // Track text selection
  document.addEventListener('selectionchange', function() {
    const selection = window.getSelection();
    selectedText = selection.toString().trim();
  });

  // Listen for messages from popup
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'getSelectedText') {
      // Get current selection
      const selection = window.getSelection();
      const currentSelection = selection.toString().trim();
      
      // Return the most recent selection
      sendResponse({ 
        text: currentSelection || selectedText,
        url: window.location.href 
      });
    }
    return true; // Indicates async response
  });

  // Highlight selected text with a subtle animation
  let highlightTimeout;
  
  document.addEventListener('mouseup', function() {
    const selection = window.getSelection();
    if (selection.toString().trim()) {
      // Clear any existing highlight
      clearTimeout(highlightTimeout);
      
      // Add visual feedback for selection
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      
      // Create a temporary highlight indicator
      const indicator = document.createElement('div');
      indicator.style.cssText = `
        position: fixed;
        top: ${rect.top - 5}px;
        left: ${rect.left}px;
        width: ${rect.width}px;
        height: 3px;
        background: linear-gradient(90deg, #667eea, #764ba2);
        border-radius: 2px;
        z-index: 10000;
        pointer-events: none;
        opacity: 0.8;
        animation: fadeInOut 2s ease-in-out;
      `;
      
      // Add CSS animation
      if (!document.getElementById('tts-highlight-style')) {
        const style = document.createElement('style');
        style.id = 'tts-highlight-style';
        style.textContent = `
          @keyframes fadeInOut {
            0% { opacity: 0; transform: scaleX(0); }
            50% { opacity: 0.8; transform: scaleX(1); }
            100% { opacity: 0; transform: scaleX(1); }
          }
        `;
        document.head.appendChild(style);
      }
      
      document.body.appendChild(indicator);
      
      // Remove indicator after animation
      highlightTimeout = setTimeout(() => {
        if (indicator.parentNode) {
          indicator.parentNode.removeChild(indicator);
        }
      }, 2000);
    }
  });
})();