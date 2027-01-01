'use strict';
// Bundled only into the Mac settings window. No HTTP server or session URL.
function mementoHost(){
  const profile=window.webkit?.messageHandlers?.profile;
  if(!profile)return null;
  return {
    exchange:value=>profile.postMessage(value||'read'),
    graphics:value=>window.webkit.messageHandlers.graphics?.postMessage(value||'read')??'off',
    get exporter(){return window.webkit?.messageHandlers?.save}
  };
}

window.mementoLanguageHost=window.webkit?.messageHandlers?.language;
