const { Menu, clipboard } = require('electron');

function attach(wc, { openExternal } = {}) {
  wc.on('context-menu', (_event, params) => {
    const items = [];
    const sep = () => items.length && items.at(-1).type !== 'separator' && items.push({ type: 'separator' });

    if (params.misspelledWord) {
      for (const word of params.dictionarySuggestions.slice(0, 5)) {
        items.push({ label: word, click: () => wc.replaceMisspelling(word) });
      }
      items.push({ label: 'Learn Spelling', click: () => wc.session.addWordToSpellCheckerDictionary(params.misspelledWord) });
      sep();
    }
    if (params.linkURL && openExternal) {
      items.push({ label: 'Open Link in Default Browser', click: () => openExternal(params.linkURL) });
      items.push({ label: 'Copy Link', click: () => clipboard.writeText(params.linkURL) });
      sep();
    }
    if (params.mediaType === 'image' && params.srcURL) {
      items.push({ label: 'Copy Image', click: () => wc.copyImageAt(params.x, params.y) });
      items.push({ label: 'Copy Image Address', click: () => clipboard.writeText(params.srcURL) });
      sep();
    }
    const { canCut, canCopy, canPaste, canSelectAll } = params.editFlags;
    if (params.isEditable) items.push({ role: 'cut', enabled: canCut });
    if (params.isEditable || params.selectionText) items.push({ role: 'copy', enabled: canCopy });
    if (params.isEditable) items.push({ role: 'paste', enabled: canPaste });
    if (params.isEditable || params.selectionText) items.push({ role: 'selectAll', enabled: canSelectAll });

    if (items.at(-1)?.type === 'separator') items.pop();
    if (items.length) Menu.buildFromTemplate(items).popup();
  });
}

module.exports = { attach };
