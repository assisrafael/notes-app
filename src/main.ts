import { mount } from 'svelte';
import { registerSW } from 'virtual:pwa-register';
import './app.css';
import App from './App.svelte';

// Registers the Workbox service worker that precaches the app shell (offline support).
registerSW({ immediate: true });

const app = mount(App, { target: document.getElementById('app')! });

export default app;
