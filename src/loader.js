// Content scripts cannot be ES modules, so this one only loads the real entry point.
import(chrome.runtime.getURL('src/content.js'));
