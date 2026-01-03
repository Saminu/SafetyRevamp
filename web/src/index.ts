/**
 * SafetyMap Africa - Entry Point
 */

import './index.css';

import SafetyMap from './safetymap';

const safetymap = new SafetyMap();

if (document.readyState !== 'loading') {
  safetymap.init();
} else {
  document.addEventListener('DOMContentLoaded', () => safetymap.init());
}

export { safetymap };
